import React from "react";
import type { ProcessedModel } from "../../types";
import type { VerificationSummary } from "../../verifier";
import { ThreeViewport } from "../preview/ThreeViewport";
import { CheckPanel } from "../preview/CheckPanel";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface PreviewScreenProps {
  model: ProcessedModel | null;
  verification: VerificationSummary | null;
  onBack: () => void;
  onContinue: () => void;
}

export const PreviewScreen: React.FC<PreviewScreenProps> = ({
  model,
  verification,
  onBack,
  onContinue,
}) => {
  return (
    <div
      className="flex-1 flex flex-col min-h-0"
      style={{ height: "calc(100vh - 3.5rem)" }}
    >
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 min-w-0 relative">
          <ThreeViewport geometry={model?.mesh ?? null} isLoading={false} />
          {!model && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="px-4 py-3 rounded-md bg-[#18191e]/90 border border-[#2b2e37] text-xs text-[#9ea3b0] max-w-sm text-center leading-relaxed">
                There is no reconstructed model yet. Run the Reconstruct step
                first.
              </div>
            </div>
          )}
        </div>
        <div className="w-80 shrink-0 hidden md:block">
          <CheckPanel verification={verification} />
        </div>
      </div>

      <div className="p-3.5 border-t border-[#2b2e37] bg-[#141519] flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-medium rounded text-[#9ea3b0] hover:text-[#f4f4f6] bg-[#212329] border border-[#2b2e37] hover:bg-[#2b2e37] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Reconstruct</span>
        </button>
        <button
          onClick={onContinue}
          className="inline-flex items-center space-x-1.5 px-5 py-2 text-xs font-semibold rounded bg-[#f59e0b] text-[#121316] hover:bg-[#d97706] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <span>Continue to Export</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
