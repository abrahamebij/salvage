import React from "react";
import type { ExportRecord, RoutingLedgerEntry } from "../types";
import { summariseLedger } from "../ai/ledger";
import { X } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  ledger: RoutingLedgerEntry[];
  exports: ExportRecord[];
}

export const ProcessingModal: React.FC<Props> = ({
  isOpen,
  onClose,
  ledger,
  exports,
}) => {
  if (!isOpen) return null;
  const s = summariseLedger(ledger);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How it was processed"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-lg border border-[#2b2e37] bg-[#18191e] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-[#f4f4f6]">
              How it was processed
            </h2>
            <p className="text-xs text-[#9ea3b0] mt-1">
              Every AI call this session, where it actually ran, and why
              anything was escalated.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-[#9ea3b0] hover:text-[#f4f4f6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4 text-xs font-mono">
          {[
            ["Calls", s.totalCalls],
            ["On-device", s.onDevice],
            ["Cloud", s.inCloud],
            ["Escalated", s.escalated],
            ["Failed", s.failed],
          ].map(([k, v]) => (
            <div
              key={k as string}
              className="p-2 rounded bg-[#121316] border border-[#2b2e37]"
            >
              <span className="block text-[10px] text-[#6b7280] uppercase">
                {k}
              </span>
              <span className="text-[#f59e0b]">{v}</span>
            </div>
          ))}
        </div>
        {ledger.length === 0 ? (
          <p className="text-xs text-[#6b7280]">
            No AI calls yet. Run Validate to see them here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] text-left">
              <thead className="text-[#6b7280] uppercase text-[10px]">
                <tr>
                  <th className="py-1 pr-2">Time</th>
                  <th className="pr-2">Task</th>
                  <th className="pr-2">Requested</th>
                  <th className="pr-2">Ran on</th>
                  <th className="pr-2">ms</th>
                  <th className="pr-2">Result</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody className="text-[#9ea3b0]">
                {ledger.map((e) => (
                  <tr
                    key={e.id}
                    className="border-t border-[#2b2e37] align-top"
                  >
                    <td className="py-1 pr-2 font-mono">{e.timestamp}</td>
                    <td className="pr-2">
                      {e.task === "photo_triage"
                        ? "Photo triage"
                        : "Submission assessment"}
                    </td>
                    <td className="pr-2 font-mono">{e.requestedMode}</td>
                    <td className="pr-2 font-mono text-[#f59e0b]">
                      {e.actualSource ?? "-"}
                    </td>
                    <td className="pr-2 font-mono">{e.latencyMs || "-"}</td>
                    <td className="pr-2">{e.status}</td>
                    <td>{e.escalationReason ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {exports.length > 0 && (
          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9ea3b0] mb-1">
              Exports
            </h3>
            <ul className="text-[11px] text-[#9ea3b0] font-mono space-y-0.5">
              {exports.map((x, i) => (
                <li key={i}>
                  {x.timestamp} {x.filename}
                  {x.overrideUsed ? " (override)" : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-4 text-[11px] text-[#6b7280]">
          AI never supplies dimensions, builds the reconstruction hand-off, or
          decides model checks. Those are plain code.
        </p>
      </div>
    </div>
  );
};
