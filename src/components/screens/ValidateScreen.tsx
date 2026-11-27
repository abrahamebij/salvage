import React from "react";
import type { CapturedPhoto, PhotoValidation } from "../../types";
import {
  computeCoverage,
  RECOMMENDED_VIEWS,
  REQUIRED_VIEWS,
  photoCodeProblems,
  viewInstruction,
} from "../../ai/routing";
import { ScreenFrame } from "./ScreenFrame";
import { btnGhost, Notice, Panel, SourceBadge } from "../ui";
import { Loader2, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";

interface Props {
  photos: CapturedPhoto[];
  validations: PhotoValidation[];
  running: boolean;
  onRun: () => void;
  onBack: () => void;
  onContinue: () => void;
}

export const ValidateScreen: React.FC<Props> = ({
  photos,
  validations,
  running,
  onRun,
  onBack,
  onContinue,
}) => {
  const done =
    validations.length === photos.length &&
    validations.every(
      (v) => v.status === "accepted" || v.status === "not_enough_information",
    );
  const coverage = computeCoverage(validations);
  return (
    <ScreenFrame
      title="Validate Your Photos"
      description="Each photo is checked by Firebase AI Logic. The small on-device model answers first. The cloud model only steps in when the on-device answer is invalid, unsure, or disagrees with a code check."
      backLabel="Back to Capture"
      onBack={onBack}
      continueLabel="Continue to Measure"
      onContinue={onContinue}
      continueDisabled={!done || running}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRun}
            disabled={running || photos.length === 0}
            className={btnGhost}
          >
            {running ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {running
                ? "Checking photos..."
                : done
                  ? "Run again"
                  : "Check my photos"}
            </span>
          </button>
          <span className="text-[11px] text-[#6b7280]">
            One AI call per photo. Nothing is sent until you press the button.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {photos.map((p, i) => {
            const v = validations.find((x) => x.photoId === p.id);
            const r = v?.result ?? null;
            const code = photoCodeProblems(v?.metrics ?? null);
            return (
              <Panel key={p.id}>
                <div className="flex gap-3">
                  <img
                    src={p.previewUrl}
                    alt={`Photo ${i + 1}`}
                    className="w-24 h-20 object-cover rounded border border-[#2b2e37]"
                  />
                  <div className="min-w-0 flex-1 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[#f59e0b]">#{i + 1}</span>
                      <SourceBadge source={v?.source ?? null} />
                    </div>
                    {!v || v.status === "pending" ? (
                      <p className="text-[#6b7280]">Not checked yet.</p>
                    ) : v.status === "running" ? (
                      <p className="text-[#9ea3b0]">Checking...</p>
                    ) : r ? (
                      <ul className="text-[#9ea3b0] space-y-0.5">
                        <li>
                          View: <span className="text-[#f4f4f6]">{r.view}</span>
                        </li>
                        <li>
                          Component visible:{" "}
                          <span className="text-[#f4f4f6]">
                            {r.componentVisible ? "yes" : "no"}
                          </span>
                          {r.obstructed ? ", partly hidden" : ""}
                        </li>
                        <li>
                          Scale reference:{" "}
                          <span className="text-[#f4f4f6]">
                            {r.scaleReferenceVisible ? "seen" : "not seen"}
                          </span>
                        </li>
                        {r.damageNotes && (
                          <li className="truncate" title={r.damageNotes}>
                            AI note: {r.damageNotes}
                          </li>
                        )}
                      </ul>
                    ) : (
                      <p className="text-red-300">
                        {v.note ?? "Not enough information."}
                      </p>
                    )}
                    {v?.note && r && (
                      <p className="text-[10px] text-[#6b7280]">{v.note}</p>
                    )}
                    {code.map((c) => (
                      <p key={c} className="text-[10px] text-amber-300">
                        {c}
                      </p>
                    ))}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>

        {done && (
          <Panel title="Views covered (counted by code, not by AI)">
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {[...REQUIRED_VIEWS, ...RECOMMENDED_VIEWS].map((v) => {
                const has = coverage.covered.includes(v);
                const required = REQUIRED_VIEWS.includes(v as never);
                return (
                  <li
                    key={v}
                    className="flex items-center gap-1.5 text-[#9ea3b0]"
                  >
                    {has ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <AlertCircle
                        className={`w-3.5 h-3.5 ${required ? "text-amber-400" : "text-[#6b7280]"}`}
                      />
                    )}
                    <span>
                      {v}
                      {required ? " (required)" : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
            {coverage.missingRequired.length > 0 && (
              <div className="mt-3 space-y-1">
                <Notice tone="warn">
                  <p className="font-semibold mb-1">
                    Before you continue, consider retaking:
                  </p>
                  <ul className="list-disc ml-4">
                    {coverage.missingRequired.map((v) => (
                      <li key={v}>{viewInstruction(v)}</li>
                    ))}
                  </ul>
                </Notice>
              </div>
            )}
            {!coverage.scaleReferenceSeen && (
              <p className="mt-2 text-[11px] text-amber-300">
                No photo shows a ruler, coin or card for scale. Your typed
                measurements still scale the model.
              </p>
            )}
          </Panel>
        )}
      </div>
    </ScreenFrame>
  );
};
