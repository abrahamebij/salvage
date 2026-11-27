import React from "react";
import type { VerificationSummary } from "../../verifier";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MinusCircle,
} from "lucide-react";

export const CheckPanel: React.FC<{
  verification: VerificationSummary | null;
}> = ({ verification }) => (
  <aside
    className="h-full overflow-y-auto border-l border-[#2b2e37] bg-[#141519] p-4"
    aria-label="Model checks"
  >
    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9ea3b0] mb-1">
      Model checks
    </h2>
    <p className="text-[11px] text-[#6b7280] mb-3 leading-relaxed">
      Plain code, no AI. A pass means scaled, closed and consistent with your
      measurements. It does not mean a bore, hole or fit is correct.
    </p>
    {!verification ? (
      <p className="text-xs text-[#6b7280]">No checks yet.</p>
    ) : (
      <ul className="space-y-3">
        {verification.results.map((r) => (
          <li key={r.id} className="text-xs">
            <div className="flex items-center gap-1.5 font-medium text-[#f4f4f6]">
              {r.status === "pass" ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : r.status === "fail" ? (
                <XCircle className="w-3.5 h-3.5 text-red-400" />
              ) : r.status === "warning" ? (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <MinusCircle className="w-3.5 h-3.5 text-[#6b7280]" />
              )}
              <span>{r.title}</span>
              <span className="ml-auto font-mono text-[10px] uppercase text-[#6b7280]">
                {r.status === "na" ? "n/a" : r.status}
              </span>
            </div>
            <p className="mt-0.5 text-[#9ea3b0] leading-relaxed">{r.message}</p>
          </li>
        ))}
      </ul>
    )}
  </aside>
);
