import React, { useEffect, useState } from "react";
import type { ProcessedModel } from "../../types";
import {
  geometryToBinaryStl,
  downloadStl,
  generateStlFilename,
} from "../../geometry";
import { downloadBytes, meshToExportGlb } from "../../processing/glb";
import type { ExportRecord } from "../../types";
import type { VerificationSummary, VerifierRuleResult } from "../../verifier";
import {
  Download,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Box,
  FileCode,
  XCircle,
} from "lucide-react";

interface ExportScreenProps {
  /** The scaled, cleaned model. Null until a reconstruction has been processed. */
  model: ProcessedModel | null;
  /** Results of the deterministic model checks. Null if the checks have not run. */
  verification: VerificationSummary | null;
  onBack: () => void;
  /** Called after each download so the "How it was processed" screen can list it. */
  onExported?: (record: ExportRecord) => void;
  isSample?: boolean;
}

export const ExportScreen: React.FC<ExportScreenProps> = ({
  model,
  verification,
  onBack,
  onExported,
  isSample = false,
}) => {
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [overrideAccepted, setOverrideAccepted] = useState(false);

  // What this screen may claim comes only from the checks. Nothing is assumed.
  const checksPassed = verification?.passed ?? false;
  const blockingCount = verification?.blockingFailures ?? 0;
  const failedChecks: VerifierRuleResult[] =
    verification?.results.filter(
      (r) => r.category === "blocking" && r.status === "fail",
    ) ?? [];
  const isOverride = !checksPassed;
  const canDownload = !!model && (checksPassed || overrideAccepted);

  // Any change to the model or its checks resets the override acknowledgement
  useEffect(() => {
    setOverrideAccepted(false);
  }, [model, verification]);

  const mesh = model?.mesh ?? null;
  const filename = mesh
    ? generateStlFilename("part", mesh.boundingBox.dimensions, isOverride)
    : "salvage_part.stl";
  const fileSizeKb = mesh
    ? ((84 + mesh.triangleCount * 50) / 1024).toFixed(1)
    : "0";

  const handleDownload = () => {
    if (!mesh || !canDownload) return;
    try {
      const stlBytes = geometryToBinaryStl(
        mesh,
        `Salvage STL - ${mesh.triangleCount} tris`,
      );
      downloadStl(stlBytes, filename);
      onExported?.({
        format: "stl",
        filename,
        overrideUsed: isOverride,
        timestamp: new Date().toLocaleTimeString(),
      });
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const glbName = filename.replace(/\.stl$/, ".glb");
  const handleGlb = () => {
    if (!mesh || !canDownload) return;
    try {
      downloadBytes(meshToExportGlb(mesh), glbName, "model/gltf-binary");
      onExported?.({
        format: "glb",
        filename: glbName,
        overrideUsed: isOverride,
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const checkSentence = !model
    ? "There is no model to check yet."
    : !verification
      ? "Model checks have not run."
      : checksPassed
        ? "Geometry checks passed."
        : `Geometry checks have not passed (${blockingCount} blocking).`;

  return (
    <div className="max-w-4xl mx-auto py-10 px-4 sm:px-6 w-full">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-[#f4f4f6]">
          Export
        </h1>
        <p className="mt-2 text-sm text-[#9ea3b0] max-w-2xl">
          Download your model. The binary STL is in millimetres for slicers such
          as Cura, PrusaSlicer or Bambu Studio. The GLB is for sharing and
          viewing.
        </p>
      </div>

      {/* Mandatory limitations notice */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 mb-6 flex items-start space-x-3">
        <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="text-xs text-[#f4f4f6] space-y-1">
          <p className="font-semibold text-amber-400">
            Honest Limitations Notice
          </p>
          <p className="text-[#9ea3b0] leading-relaxed">
            {checkSentence} This is not a load-tested or mechanically verified
            part. The model was reconstructed from photographs, so check every
            fit-critical size yourself before printing, and check material
            suitability before putting it in service.
          </p>
        </div>
      </div>

      {/* Failed checks and explicit override */}
      {model && !checksPassed && (
        <div className="mb-6 p-4 rounded-lg bg-red-950/30 border border-red-500/30 text-xs space-y-3">
          <p className="font-semibold text-red-400">
            {failedChecks.length > 0
              ? `Export is blocked by ${failedChecks.length} failed check${failedChecks.length === 1 ? "" : "s"}:`
              : "Export is blocked because the model checks have not run."}
          </p>
          {failedChecks.length > 0 && (
            <ul className="space-y-2">
              {failedChecks.map((c) => (
                <li
                  key={c.id}
                  className="flex items-start space-x-2 text-red-200"
                >
                  <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                  <span>
                    <span className="font-semibold">{c.title}.</span>{" "}
                    {c.message}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <label className="flex items-start space-x-2 text-[#f4f4f6] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={overrideAccepted}
              onChange={(e) => setOverrideAccepted(e.target.checked)}
              className="mt-0.5 accent-amber-500"
            />
            <span>
              I understand the checks did not pass. Export anyway. The file name
              will say OVERRIDE.
            </span>
          </label>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-200">
          <p className="font-semibold text-red-400">Export Error:</p>
          <p className="mt-1 font-mono">{error}</p>
        </div>
      )}

      <div className="rounded-lg border border-[#2b2e37] bg-[#18191e] p-8 text-center space-y-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
          <FileCode className="w-7 h-7" />
        </div>

        {!model ? (
          <div>
            <h2 className="text-lg font-bold text-[#f4f4f6]">
              Nothing to export yet
            </h2>
            <p className="text-xs text-[#9ea3b0] mt-1 max-w-sm mx-auto leading-relaxed">
              Export becomes available after a model has been reconstructed,
              scaled from your measurements and checked.
            </p>
          </div>
        ) : (
          <>
            <div>
              <h2 className="text-lg font-bold text-[#f4f4f6]">
                Replacement part model
              </h2>
              <p className="text-xs text-[#9ea3b0] font-mono mt-1">
                {filename}
              </p>
            </div>

            {mesh && (
              <div className="max-w-md mx-auto grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded bg-[#121316] border border-[#2b2e37] text-left">
                  <span className="text-[10px] text-[#6b7280] block">
                    DIMENSIONS
                  </span>
                  <span className="text-amber-400 font-medium">
                    {mesh.boundingBox.dimensions[0].toFixed(1)} ×{" "}
                    {mesh.boundingBox.dimensions[1].toFixed(1)} ×{" "}
                    {mesh.boundingBox.dimensions[2].toFixed(1)} mm
                  </span>
                </div>
                <div className="p-2.5 rounded bg-[#121316] border border-[#2b2e37] text-left">
                  <span className="text-[10px] text-[#6b7280] block">
                    TRIANGLES
                  </span>
                  <span className="text-[#f4f4f6] font-medium">
                    {mesh.triangleCount.toLocaleString()}
                  </span>
                </div>
                <div className="p-2.5 rounded bg-[#121316] border border-[#2b2e37] text-left">
                  <span className="text-[10px] text-[#6b7280] block">
                    FILE SIZE
                  </span>
                  <span className="text-[#f4f4f6] font-medium">
                    {fileSizeKb} KB
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        <div className="pt-2 flex flex-col items-center space-y-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!canDownload}
            className="inline-flex items-center space-x-2 px-6 py-3 text-xs font-semibold rounded-md bg-[#f59e0b] text-[#121316] hover:bg-[#d97706] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            {downloadSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-[#121316]" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {downloadSuccess
                ? "Downloaded"
                : isOverride && model
                  ? "Download Binary STL (override)"
                  : "Download Binary STL (.stl)"}
            </span>
          </button>
          <button
            type="button"
            onClick={handleGlb}
            disabled={!canDownload}
            className="inline-flex items-center space-x-2 px-4 py-2 text-xs font-medium rounded-md bg-[#212329] text-[#f4f4f6] border border-[#2b2e37] hover:bg-[#2b2e37] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <Download className="w-4 h-4" />
            <span>Download GLB for sharing (.glb)</span>
          </button>
          <span className="text-[11px] font-mono text-[#6b7280]">
            STL: binary, mm • GLB: metres, Y up
          </span>
          {isSample && (
            <span className="text-[11px] text-amber-300">
              This is the bundled sample model, not a reconstruction of your
              photos.
            </span>
          )}
        </div>
      </div>

      <div className="mt-8 flex justify-between items-center">
        <button
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-medium rounded text-[#9ea3b0] hover:text-[#f4f4f6] bg-[#212329] border border-[#2b2e37] hover:bg-[#2b2e37] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Preview</span>
        </button>

        <span
          className={`text-xs font-mono flex items-center space-x-1 ${
            !model || !verification
              ? "text-[#6b7280]"
              : checksPassed
                ? "text-emerald-400"
                : "text-red-400"
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          <span>
            {!model
              ? "No model"
              : !verification
                ? "Checks not run"
                : checksPassed
                  ? "Geometry checks passed"
                  : `${blockingCount} check${blockingCount === 1 ? "" : "s"} failed`}
          </span>
        </span>
      </div>
    </div>
  );
};
