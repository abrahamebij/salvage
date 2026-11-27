import React from "react";
import type { CapturedPhoto, ProcessedModel } from "../../types";
import type { VerificationSummary } from "../../verifier";
import { ThreeViewport } from "../preview/ThreeViewport";
import { CheckPanel } from "../preview/CheckPanel";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { btnGhost, btnPrimary } from "../ui";

interface Props {
  model: ProcessedModel | null;
  verification: VerificationSummary | null;
  photos: CapturedPhoto[];
  isSample: boolean;
  onBack: () => void;
  onContinue: () => void;
}

export const PreviewScreen: React.FC<Props> = ({
  model,
  verification,
  photos,
  isSample,
  onBack,
  onContinue,
}) => {
  const d = model?.mesh.boundingBox.dimensions;
  return (
    <div
      className="flex-1 flex flex-col min-h-0"
      style={{ minHeight: "calc(100vh - 3.5rem)" }}
    >
      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="relative flex-1 min-h-[320px]">
            <ThreeViewport geometry={model?.mesh ?? null} isLoading={false} />
            {!model && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="px-4 py-3 rounded-md bg-[#18191e]/90 border border-[#2b2e37] text-xs text-[#9ea3b0] max-w-sm text-center">
                  There is no reconstructed model yet. Run the Reconstruct step
                  first.
                </div>
              </div>
            )}
            {model && d && (
              <div className="absolute left-3 bottom-3 px-2.5 py-1.5 rounded bg-[#18191e]/90 border border-[#2b2e37] text-[11px] font-mono text-[#f59e0b]">
                {model.scaledFromMeasurementId ? "" : "model units: "}
                {d[0].toFixed(1)} × {d[1].toFixed(1)} × {d[2].toFixed(1)}{" "}
                {model.scaledFromMeasurementId ? "mm" : ""}
              </div>
            )}
            {isSample && model && (
              <div className="absolute right-3 top-3 px-2 py-1 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] text-amber-300">
                Sample model, not your photos
              </div>
            )}
          </div>
          {photos.length > 0 && (
            <div className="border-t border-[#2b2e37] bg-[#141519] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#6b7280] mb-1.5">
                Your original photos, for comparison
              </p>
              <div className="flex gap-2 overflow-x-auto">
                {photos.map((p, i) => (
                  <img
                    key={p.id}
                    src={p.previewUrl}
                    alt={`Original photo ${i + 1}`}
                    className="h-16 w-20 object-cover rounded border border-[#2b2e37] shrink-0"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="md:w-80 shrink-0 flex flex-col">
          <div className="flex-1 min-h-0">
            <CheckPanel verification={verification} />
          </div>
          {model && (
            <div className="border-t border-l border-[#2b2e37] bg-[#141519] p-4 max-h-56 overflow-y-auto">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9ea3b0] mb-2">
                How the mesh was cleaned
              </h2>
              <ol className="list-decimal ml-4 space-y-1 text-[11px] text-[#9ea3b0]">
                {model.processingLog.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
      <div className="p-3.5 border-t border-[#2b2e37] bg-[#141519] flex items-center justify-between">
        <button onClick={onBack} className={btnGhost}>
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Reconstruct</span>
        </button>
        <button onClick={onContinue} className={btnPrimary}>
          <span>Continue to Export</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
