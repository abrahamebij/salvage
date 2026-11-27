import { useMemo, useRef, useState } from "react";
import type {
  AppStep,
  AssessmentState,
  CapturedPhoto,
  ExportRecord,
  Measurement,
  PhotoValidation,
  ProcessedModel,
  ReconstructionJob,
  ReferenceObject,
  RoutingLedgerEntry,
} from "./types";
import { runModelChecks, type VerificationSummary } from "./verifier";
import { previousStep, nextStep } from "./domain";
import { Header } from "./components/Header";
import { CaptureScreen } from "./components/screens/CaptureScreen";
import { ValidateScreen } from "./components/screens/ValidateScreen";
import { MeasureScreen } from "./components/screens/MeasureScreen";
import { ReconstructScreen } from "./components/screens/ReconstructScreen";
import { PreviewScreen } from "./components/screens/PreviewScreen";
import { ExportScreen } from "./components/screens/ExportScreen";
import { DiagnosticsModal } from "./components/DiagnosticsModal";
import { ProcessingModal } from "./components/ProcessingModal";
import { assessSubmission, triagePhoto } from "./ai/hybrid";
import {
  buildHandoff,
  chooseHeroPhotos,
  codeAssessment,
  computeCoverage,
  measurementsUsable,
} from "./ai/routing";
import { computeImageMetrics } from "./lib/imageMetrics";
import { MockProvider } from "./reconstruction/mockProvider";
import { parseGlb } from "./processing/glb";
import { processModel } from "./processing/processModel";

const IDLE_JOB: ReconstructionJob = {
  id: "",
  providerId: "mock",
  state: "idle",
  progress: null,
};
const IDLE_ASSESSMENT: AssessmentState = {
  status: "idle",
  assessment: null,
  source: null,
  note: null,
};

export function App() {
  const [currentStep, setCurrentStep] = useState<AppStep>("capture");
  const [photos, setPhotosRaw] = useState<CapturedPhoto[]>([]);
  const [description, setDescription] = useState("");
  const [referenceObject, setReferenceObject] =
    useState<ReferenceObject | null>(null);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);

  const [validations, setValidations] = useState<PhotoValidation[]>([]);
  const [validating, setValidating] = useState(false);
  const [assessment, setAssessment] =
    useState<AssessmentState>(IDLE_ASSESSMENT);
  const [proceedAnyway, setProceedAnyway] = useState(false);
  const [ledger, setLedger] = useState<RoutingLedgerEntry[]>([]);

  const providerRef = useRef(new MockProvider());
  const cancelRef = useRef(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [job, setJob] = useState<ReconstructionJob>(IDLE_JOB);
  const [model, setModel] = useState<ProcessedModel | null>(null);
  const [verification, setVerification] = useState<VerificationSummary | null>(
    null,
  );
  const [exportsDone, setExportsDone] = useState<ExportRecord[]>([]);

  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [isProcessingOpen, setIsProcessingOpen] = useState(false);

  /** New photos invalidate every result built from the old ones. */
  const setPhotos = (next: CapturedPhoto[]) => {
    setPhotosRaw(next);
    setValidations([]);
    setAssessment(IDLE_ASSESSMENT);
    setProceedAnyway(false);
    setModel(null);
    setVerification(null);
    setJob(IDLE_JOB);
  };

  const goBack = (from: AppStep) => () => setCurrentStep(previousStep(from));
  const goNext = (from: AppStep) => () => setCurrentStep(nextStep(from));
  const addLedger = (e: RoutingLedgerEntry[]) => setLedger((l) => [...l, ...e]);

  const runValidation = async () => {
    setValidating(true);
    setAssessment(IDLE_ASSESSMENT);
    const base: PhotoValidation[] = photos.map((p) => ({
      photoId: p.id,
      metrics: null,
      status: "pending",
      result: null,
      source: null,
      note: null,
    }));
    setValidations(base);
    const patch = (id: string, p: Partial<PhotoValidation>) =>
      setValidations((vs) =>
        vs.map((v) => (v.photoId === id ? { ...v, ...p } : v)),
      );
    for (const photo of photos) {
      patch(photo.id, { status: "running" });
      let metrics = null;
      try {
        metrics = await computeImageMetrics(photo.file);
      } catch {
        metrics = null;
      }
      const out = await triagePhoto(photo, metrics);
      addLedger(out.ledger);
      patch(photo.id, {
        metrics,
        status: out.result ? "accepted" : "not_enough_information",
        result: out.result,
        source: out.source,
        note: out.note,
      });
    }
    setValidating(false);
  };

  const runAssessment = async () => {
    setAssessment({ ...IDLE_ASSESSMENT, status: "running" });
    const out = await assessSubmission({
      validations,
      description,
      referenceObject,
      measurements,
    });
    addLedger(out.ledger);
    setAssessment({
      status: out.decidedByCode ? "not_enough_information" : "done",
      assessment: out.result,
      source: out.decidedByCode ? "CODE" : out.source,
      note: out.note,
    });
  };

  const startReconstruction = async () => {
    const provider = providerRef.current;
    provider.failNext = simulateFailure;
    cancelRef.current = false;
    setModel(null);
    setVerification(null);
    setJob({
      id: "",
      providerId: provider.id,
      state: "submitting",
      progress: 0,
      startedAt: new Date().toISOString(),
    });
    try {
      const coverage = computeCoverage(validations);
      const a = assessment.assessment ?? codeAssessment(coverage, measurements);
      const handoff = buildHandoff({
        assessment: a,
        validations,
        photos,
        measurements,
        referenceObject,
      });
      const id = await provider.submit(handoff, photos);
      for (;;) {
        await new Promise((r) => setTimeout(r, 400));
        if (cancelRef.current) {
          await provider.cancel(id);
          setJob((j) => ({ ...j, state: "cancelled", progress: null }));
          return;
        }
        const st = await provider.poll(id);
        setJob({
          id,
          providerId: provider.id,
          state: st.state,
          progress: st.progress,
          error: st.error,
        });
        if (st.state === "failed" || st.state === "cancelled") return;
        if (st.state === "succeeded") break;
      }
      const glb = await provider.fetchResult(id);
      const raw = await parseGlb(glb);
      const usable = measurementsUsable(measurements);
      const processed = processModel(
        raw,
        usable,
        provider.isSample ? "mock" : "provider",
        usable[0]?.id ?? null,
      );
      setModel(processed);
      setVerification(
        runModelChecks({
          mesh: processed.mesh,
          measurements: usable,
          scaledFromMeasurementId: processed.scaledFromMeasurementId,
        }),
      );
    } catch (e) {
      setJob((j) => ({
        ...j,
        state: "failed",
        error: e instanceof Error ? e.message : String(e),
      }));
    }
  };

  const heroCount = useMemo(
    () => chooseHeroPhotos(validations).length,
    [validations],
  );
  const isSample = providerRef.current.isSample;

  return (
    <div className="min-h-screen bg-[#121316] text-[#f4f4f6] flex flex-col font-sans selection:bg-amber-500/20 selection:text-amber-200">
      <Header
        currentStep={currentStep}
        onSelectStep={setCurrentStep}
        onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
        onOpenProcessing={() => setIsProcessingOpen(true)}
        aiCallCount={ledger.length}
      />

      <main className="flex-1 flex flex-col">
        {currentStep === "capture" && (
          <CaptureScreen
            description={description}
            onDescriptionChange={setDescription}
            photos={photos}
            onPhotosChange={setPhotos}
            onContinue={goNext("capture")}
          />
        )}
        {currentStep === "validate" && (
          <ValidateScreen
            photos={photos}
            validations={validations}
            running={validating}
            onRun={runValidation}
            onBack={goBack("validate")}
            onContinue={goNext("validate")}
          />
        )}
        {currentStep === "measure" && (
          <MeasureScreen
            measurements={measurements}
            onMeasurementsChange={setMeasurements}
            referenceObject={referenceObject}
            onReferenceChange={setReferenceObject}
            assessment={assessment}
            onAssess={runAssessment}
            proceedAnyway={proceedAnyway}
            onProceedAnywayChange={setProceedAnyway}
            canAssess={validations.length > 0 && !validating}
            onBack={goBack("measure")}
            onContinue={goNext("measure")}
          />
        )}
        {currentStep === "reconstruct" && (
          <ReconstructScreen
            providerLabel={providerRef.current.label}
            isSample={isSample}
            job={job}
            heroCount={heroCount}
            simulateFailure={simulateFailure}
            onSimulateFailureChange={setSimulateFailure}
            onStart={startReconstruction}
            onCancel={() => {
              cancelRef.current = true;
            }}
            hasModel={!!model}
            onBack={goBack("reconstruct")}
            onContinue={goNext("reconstruct")}
          />
        )}
        {currentStep === "preview" && (
          <PreviewScreen
            model={model}
            verification={verification}
            photos={photos}
            isSample={isSample}
            onBack={goBack("preview")}
            onContinue={goNext("preview")}
          />
        )}
        {currentStep === "export" && (
          <ExportScreen
            model={model}
            verification={verification}
            isSample={isSample}
            onExported={(r) => setExportsDone((x) => [...x, r])}
            onBack={goBack("export")}
          />
        )}
      </main>

      <DiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
      />
      <ProcessingModal
        isOpen={isProcessingOpen}
        onClose={() => setIsProcessingOpen(false)}
        ledger={ledger}
        exports={exportsDone}
      />
    </div>
  );
}

export default App;
