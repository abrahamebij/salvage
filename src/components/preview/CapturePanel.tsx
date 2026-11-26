import React from "react";
import type { VerificationSummary, VerifierRuleResult } from "../../verifier";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
} from "lucide-react";

interface CheckPanelProps {
  /** Null until a model has been processed and checked. */
  verification: VerificationSummary | null;
}

function statusIcon(status: VerifierRuleResult["status"]) {
  switch (status) {
    case "pass":
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case "fail":
      return <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />;
    case "warning":
      return <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    default:
      return (
        <span className="w-3.5 h-3.5 rounded-full bg-[#3e424f] inline-block shrink-0" />
      );
  }
}

function statusBadge(status: VerifierRuleResult["status"]) {
  const base = "text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border";
  switch (status) {
    case "pass":
      return (
        <span
          className={`${base} bg-emerald-500/10 text-emerald-400 border-emerald-500/30`}
        >
          PASS
        </span>
      );
    case "fail":
      return (
        <span
          className={`${base} bg-red-500/10 text-red-400 border-red-500/30`}
        >
          FAIL
        </span>
      );
    case "warning":
      return (
        <span
          className={`${base} bg-amber-500/10 text-amber-400 border-amber-500/30`}
        >
          WARN
        </span>
      );
    default:
      return (
        <span
          className={`${base} bg-[#212329] text-[#6b7280] border-[#2b2e37]`}
        >
          N/A
        </span>
      );
  }
}

/** Lists the deterministic model checks. Colors other than the primary appear only on check results. */
export const CheckPanel: React.FC<CheckPanelProps> = ({ verification }) => {
  const passed = verification?.passed ?? false;

  return (
    <div className="flex flex-col h-full bg-[#18191e] border-l border-[#2b2e37] min-h-0 select-none">
      <div className="p-3.5 border-b border-[#2b2e37] flex items-center justify-between">
        <div className="flex items-center space-x-2">
          {!verification ? (
            <ShieldQuestion className="w-4 h-4 text-[#9ea3b0]" />
          ) : passed ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-red-400" />
          )}
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#f4f4f6]">
            Model checks
          </h2>
        </div>
        {verification && (
          <span className="text-[10px] font-mono text-[#9ea3b0]">
            {passed
              ? "Checks passed"
              : `${verification.blockingFailures} failed`}
          </span>
        )}
      </div>

      <div className="flex-1 p-3.5 overflow-y-auto space-y-2.5">
        {!verification && (
          <p className="text-[11px] text-[#9ea3b0] leading-relaxed">
            No model has been processed yet. Checks appear here once a
            reconstructed model is loaded, scaled from your measurements and
            inspected.
          </p>
        )}

        {verification?.results.map((rule) => (
          <div
            key={rule.id}
            className={`p-3 rounded-lg border text-xs space-y-1.5 ${
              rule.status === "fail"
                ? "bg-red-950/20 border-red-500/40"
                : rule.status === "warning"
                  ? "bg-amber-950/15 border-amber-500/30"
                  : "bg-[#141519] border-[#23252c]"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center space-x-1.5">
                {statusIcon(rule.status)}
                <span className="font-semibold text-[#f4f4f6] text-[11px]">
                  {rule.title}
                </span>
              </div>
              {statusBadge(rule.status)}
            </div>
            <p className="text-[11px] text-[#9ea3b0] leading-relaxed">
              {rule.message}
            </p>
            {(rule.actualValue || rule.expectedValue) && (
              <div className="pt-1 flex flex-wrap gap-2 text-[10px] font-mono">
                {rule.actualValue && (
                  <span className="text-[#6b7280]">
                    Actual:{" "}
                    <span className="text-[#f4f4f6]">{rule.actualValue}</span>
                  </span>
                )}
                {rule.expectedValue && (
                  <span className="text-[#6b7280]">
                    Req:{" "}
                    <span className="text-amber-400">{rule.expectedValue}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
