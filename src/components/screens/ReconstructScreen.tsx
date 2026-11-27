import React from "react";
import type { ReconstructionJob } from "../../types";
import { ScreenFrame } from "./ScreenFrame";
import { btnGhost, btnPrimary, Notice, Panel } from "../ui";
import { Layers, Loader2 } from "lucide-react";

interface Props {
  providerLabel: string;
  isSample: boolean;
  job: ReconstructionJob;
  heroCount: number;
  simulateFailure: boolean;
  onSimulateFailureChange: (v: boolean) => void;
  onStart: () => void;
  onCancel: () => void;
  hasModel: boolean;
  onBack: () => void;
  onContinue: () => void;
}

export const ReconstructScreen: React.FC<Props> = (p) => {
  const busy =
    p.job.state === "submitting" ||
    p.job.state === "queued" ||
    p.job.state === "running";
  const pct = Math.round((p.job.progress ?? 0) * 100);
  return (
    <ScreenFrame
      title="Reconstruct the Model"
      description="The best photos are sent to the reconstruction provider as a background job. Reconstruction can take minutes, so progress, failure and retry are shown here."
      backLabel="Back to Measure"
      onBack={p.onBack}
      continueLabel="Continue to Preview"
      onContinue={p.onContinue}
      continueDisabled={!p.hasModel}
    >
      <div className="space-y-4">
        {p.isSample && (
          <Notice tone="warn">
            <p className="font-semibold text-amber-400 mb-1">
              Sample reconstruction
            </p>
            No live reconstruction provider is connected in this build. This
            step returns a bundled sample knob so the whole pipeline (cleanup,
            scaling from your measurement, checks, preview, export) can be
            tried. It is not a reconstruction of your photos.
          </Notice>
        )}
        <Panel>
          <div className="flex items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <p className="text-[#9ea3b0]">
                Provider:{" "}
                <span className="text-[#f4f4f6]">{p.providerLabel}</span>
              </p>
              <p className="text-[#9ea3b0]">
                Photos selected by code from the validation scores:{" "}
                <span className="text-[#f4f4f6] font-mono">{p.heroCount}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {busy ? (
                <button type="button" onClick={p.onCancel} className={btnGhost}>
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={p.onStart}
                  className={btnPrimary}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {p.job.state === "failed" || p.job.state === "cancelled"
                      ? "Try again"
                      : p.hasModel
                        ? "Run again"
                        : "Start reconstruction"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {(busy || p.job.state === "succeeded") && (
            <div className="mt-4" role="status" aria-live="polite">
              <div className="flex items-center justify-between text-[11px] text-[#9ea3b0] mb-1">
                <span className="flex items-center gap-1.5">
                  {busy && <Loader2 className="w-3 h-3 animate-spin" />}
                  {p.job.state === "succeeded"
                    ? "Model ready"
                    : p.job.state === "submitting"
                      ? "Submitting"
                      : p.job.state === "queued"
                        ? "Queued"
                        : "Reconstructing"}
                </span>
                <span className="font-mono">{pct}%</span>
              </div>
              <div className="h-1.5 rounded bg-[#212329] overflow-hidden">
                <div
                  className="h-full bg-[#f59e0b] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              {busy && (
                <p className="mt-2 text-[11px] text-[#6b7280]">
                  A live provider can take several minutes. You can cancel at
                  any time.
                </p>
              )}
            </div>
          )}
          {p.job.state === "failed" && (
            <div className="mt-4">
              <Notice tone="error">
                Reconstruction failed: {p.job.error ?? "unknown error"}. Nothing
                was charged to you. Try again.
              </Notice>
            </div>
          )}
          {p.job.state === "cancelled" && (
            <div className="mt-4">
              <Notice>Cancelled.</Notice>
            </div>
          )}
        </Panel>

        {p.isSample && (
          <label className="flex items-center gap-2 text-[11px] text-[#9ea3b0] cursor-pointer">
            <input
              type="checkbox"
              className="accent-amber-500"
              checked={p.simulateFailure}
              onChange={(e) => p.onSimulateFailureChange(e.target.checked)}
            />
            Simulate a provider failure on the next run (to see the retry state)
          </label>
        )}
      </div>
    </ScreenFrame>
  );
};
