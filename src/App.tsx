import { useState } from "react";
import type { AppStep, CapturedPhoto, ProcessedModel } from "./types";
import type { VerificationSummary } from "./verifier";
import { previousStep, nextStep } from "./domain";
import { Header } from "./components/Header";
import { CaptureScreen } from "./components/screens/CaptureScreen";
import { ValidateScreen } from "./components/screens/ValidateScreen";
import { MeasureScreen } from "./components/screens/MeasureScreen";
import { ReconstructScreen } from "./components/screens/ReconstructScreen";
import { PreviewScreen } from "./components/screens/PreviewScreen";
import { ExportScreen } from "./components/screens/ExportScreen";
import { DiagnosticsModal } from "./components/DiagnosticsModal";

export function App() {
  const [currentStep, setCurrentStep] = useState<AppStep>("capture");
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);

  // Filled in by later phases: the reconstructed, scaled model and its check results.
  const [model] = useState<ProcessedModel | null>(null);
  const [verification] = useState<VerificationSummary | null>(null);

  const goBack = (from: AppStep) => () => setCurrentStep(previousStep(from));
  const goNext = (from: AppStep) => () => setCurrentStep(nextStep(from));

  return (
    <div className="min-h-screen bg-[#121316] text-[#f4f4f6] flex flex-col font-sans selection:bg-amber-500/20 selection:text-amber-200">
      <Header
        currentStep={currentStep}
        onSelectStep={setCurrentStep}
        onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
      />

      <main className="flex-1 flex flex-col">
        {currentStep === "capture" && (
          <CaptureScreen
            photos={photos}
            onPhotosChange={setPhotos}
            onContinue={goNext("capture")}
          />
        )}
        {currentStep === "validate" && (
          <ValidateScreen
            photos={photos}
            onBack={goBack("validate")}
            onContinue={goNext("validate")}
          />
        )}
        {currentStep === "measure" && (
          <MeasureScreen
            onBack={goBack("measure")}
            onContinue={goNext("measure")}
          />
        )}
        {currentStep === "reconstruct" && (
          <ReconstructScreen
            onBack={goBack("reconstruct")}
            onContinue={goNext("reconstruct")}
          />
        )}
        {currentStep === "preview" && (
          <PreviewScreen
            model={model}
            verification={verification}
            onBack={goBack("preview")}
            onContinue={goNext("preview")}
          />
        )}
        {currentStep === "export" && (
          <ExportScreen
            model={model}
            verification={verification}
            onBack={goBack("export")}
          />
        )}
      </main>

      <DiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
      />
    </div>
  );
}

export default App;
