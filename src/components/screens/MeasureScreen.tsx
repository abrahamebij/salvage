import React from "react";
import type {
  AssessmentState,
  ExtentRank,
  LengthUnit,
  Measurement,
  MeasurementMethod,
  ReferenceObject,
  ReferenceObjectKind,
} from "../../types";
import { ScreenFrame } from "./ScreenFrame";
import { btnGhost, inputCls, Notice, Panel, SourceBadge } from "../ui";
import { Loader2, Plus, Sparkles, Trash2 } from "lucide-react";

interface Props {
  measurements: Measurement[];
  onMeasurementsChange: (m: Measurement[]) => void;
  referenceObject: ReferenceObject | null;
  onReferenceChange: (r: ReferenceObject | null) => void;
  assessment: AssessmentState;
  onAssess: () => void;
  proceedAnyway: boolean;
  onProceedAnywayChange: (v: boolean) => void;
  canAssess: boolean;
  onBack: () => void;
  onContinue: () => void;
}

const RANKS: { v: ExtentRank; label: string }[] = [
  { v: "longest", label: "Longest side" },
  { v: "middle", label: "Middle side" },
  { v: "shortest", label: "Shortest side" },
];

export const MeasureScreen: React.FC<Props> = (p) => {
  const update = (id: string, patch: Partial<Measurement>) =>
    p.onMeasurementsChange(
      p.measurements.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    );
  const add = () =>
    p.onMeasurementsChange([
      ...p.measurements,
      {
        id: `m-${Date.now()}-${p.measurements.length}`,
        label: "",
        appliesTo: null,
        value: NaN,
        unit: "mm",
        method: "caliper",
      },
    ]);
  const a = p.assessment.assessment;
  const ready = a?.verdict === "ready";
  const ref = p.referenceObject;

  return (
    <ScreenFrame
      title="Enter Real Measurements"
      description="Photographs cannot give exact sizes. Type the dimensions you measured. Every dimension comes from you, never from the AI. The first measurement scales the model. Any others are used to test its shape."
      backLabel="Back to Validate"
      onBack={p.onBack}
      continueLabel="Continue to Reconstruct"
      onContinue={p.onContinue}
      continueDisabled={
        !(ready || (p.proceedAnyway && p.assessment.status !== "running"))
      }
    >
      <div className="space-y-4">
        <Panel title="Dimensions">
          <div className="space-y-2">
            {p.measurements.length === 0 && (
              <p className="text-xs text-[#6b7280]">
                No measurements yet. Add at least one.
              </p>
            )}
            {p.measurements.map((m, i) => (
              <div key={m.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  aria-label="What was measured"
                  className={`${inputCls} col-span-12 sm:col-span-3`}
                  placeholder="e.g. knob diameter"
                  value={m.label}
                  onChange={(e) => update(m.id, { label: e.target.value })}
                />
                <select
                  aria-label="Which side"
                  className={`${inputCls} col-span-6 sm:col-span-3`}
                  value={m.appliesTo ?? ""}
                  onChange={(e) =>
                    update(m.id, {
                      appliesTo: (e.target.value || null) as ExtentRank | null,
                    })
                  }
                >
                  <option value="">Which side?</option>
                  {RANKS.map((r) => (
                    <option key={r.v} value={r.v}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Value"
                  type="number"
                  min="0"
                  step="any"
                  className={`${inputCls} col-span-3 sm:col-span-2 font-mono`}
                  placeholder="0.0"
                  value={Number.isFinite(m.value) ? m.value : ""}
                  onChange={(e) =>
                    update(m.id, {
                      value:
                        e.target.value === ""
                          ? NaN
                          : parseFloat(e.target.value),
                    })
                  }
                />
                <select
                  aria-label="Unit"
                  className={`${inputCls} col-span-3 sm:col-span-1`}
                  value={m.unit}
                  onChange={(e) =>
                    update(m.id, { unit: e.target.value as LengthUnit })
                  }
                >
                  <option value="mm">mm</option>
                  <option value="cm">cm</option>
                  <option value="in">in</option>
                </select>
                <select
                  aria-label="How measured"
                  className={`${inputCls} col-span-8 sm:col-span-2`}
                  value={m.method}
                  onChange={(e) =>
                    update(m.id, {
                      method: e.target.value as MeasurementMethod,
                    })
                  }
                >
                  <option value="caliper">Caliper</option>
                  <option value="ruler">Ruler</option>
                  <option value="tape">Tape</option>
                  <option value="other">Other</option>
                </select>
                <button
                  type="button"
                  aria-label={`Remove measurement ${i + 1}`}
                  onClick={() =>
                    p.onMeasurementsChange(
                      p.measurements.filter((x) => x.id !== m.id),
                    )
                  }
                  className="col-span-4 sm:col-span-1 justify-self-end p-1.5 text-[#9ea3b0] hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <button type="button" onClick={add} className={btnGhost}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add a dimension</span>
            </button>
            <p className="text-[11px] text-[#6b7280]">
              The side is the part's bounding box, whichever way it sits: its
              longest, middle or shortest side. A round knob's diameter is its
              longest side.
            </p>
          </div>
        </Panel>

        <Panel title="Reference object (optional)">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              aria-label="Reference object type"
              className={inputCls}
              value={ref?.kind ?? ""}
              onChange={(e) =>
                p.onReferenceChange(
                  e.target.value
                    ? {
                        kind: e.target.value as ReferenceObjectKind,
                        description: ref?.description ?? "",
                        sizeMm: ref?.sizeMm ?? null,
                      }
                    : null,
                )
              }
            >
              <option value="">None in my photos</option>
              <option value="ruler">Ruler</option>
              <option value="coin">Coin</option>
              <option value="card">Card</option>
              <option value="paper">Paper</option>
              <option value="other">Other</option>
            </select>
            <input
              aria-label="Reference description"
              className={inputCls}
              placeholder="e.g. 20 mm coin"
              disabled={!ref}
              value={ref?.description ?? ""}
              onChange={(e) =>
                ref &&
                p.onReferenceChange({ ...ref, description: e.target.value })
              }
            />
            <input
              aria-label="Reference real size in mm"
              type="number"
              min="0"
              step="any"
              className={`${inputCls} font-mono`}
              placeholder="Real size (mm)"
              disabled={!ref}
              value={ref?.sizeMm ?? ""}
              onChange={(e) =>
                ref &&
                p.onReferenceChange({
                  ...ref,
                  sizeMm:
                    e.target.value === "" ? null : parseFloat(e.target.value),
                })
              }
            />
          </div>
        </Panel>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={p.onAssess}
            disabled={!p.canAssess || p.assessment.status === "running"}
            className={btnGhost}
          >
            {p.assessment.status === "running" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Assess my submission</span>
          </button>
          {!p.canAssess && (
            <span className="text-[11px] text-[#6b7280]">
              Run Validate first.
            </span>
          )}
        </div>

        {a && (
          <Panel title="Assessment">
            <div className="flex items-center gap-2 mb-2 text-xs">
              <span
                className={`px-2 py-0.5 rounded border font-mono ${ready ? "border-emerald-500/40 text-emerald-300" : "border-amber-500/40 text-amber-300"}`}
              >
                {a.verdict.replace("_", " ")}
              </span>
              <SourceBadge source={p.assessment.source} />
            </div>
            {a.componentSummary && (
              <p className="text-xs text-[#9ea3b0] mb-2">
                {a.componentSummary}
              </p>
            )}
            {a.userInstructions.length > 0 && (
              <ul className="list-disc ml-4 text-xs text-[#f4f4f6] space-y-0.5">
                {a.userInstructions.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {a.measurementsNeeded.length > 0 && (
              <p className="mt-2 text-xs text-[#9ea3b0]">
                Still to measure: {a.measurementsNeeded.join("; ")}
              </p>
            )}
            {p.assessment.note && (
              <p className="mt-2 text-[11px] text-[#6b7280]">
                {p.assessment.note}
              </p>
            )}
          </Panel>
        )}
        {p.assessment.status === "not_enough_information" && (
          <Notice tone="warn">
            The AI could not give a trustworthy answer, so this verdict was
            decided by plain code checks (views covered, measurements entered).
          </Notice>
        )}

        {a && !ready && (
          <label className="flex items-start gap-2 text-xs text-[#f4f4f6] cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 accent-amber-500"
              checked={p.proceedAnyway}
              onChange={(e) => p.onProceedAnywayChange(e.target.checked)}
            />
            <span>
              I understand the submission is not ready. Continue anyway. Results
              may be poor.
            </span>
          </label>
        )}
      </div>
    </ScreenFrame>
  );
};
