import type { RoutingLedgerEntry } from "../types";

export interface LedgerSummary {
  totalCalls: number;
  onDevice: number;
  inCloud: number;
  unknown: number;
  escalated: number;
  failed: number;
  /** Share of calls answered on-device and accepted, 0 to 1. */
  onDeviceAcceptedShare: number;
}

export function summariseLedger(entries: RoutingLedgerEntry[]): LedgerSummary {
  const s: LedgerSummary = {
    totalCalls: entries.length,
    onDevice: 0,
    inCloud: 0,
    unknown: 0,
    escalated: 0,
    failed: 0,
    onDeviceAcceptedShare: 0,
  };
  let accepted = 0;
  for (const e of entries) {
    if (e.actualSource === "ON_DEVICE") s.onDevice++;
    else if (e.actualSource === "IN_CLOUD") s.inCloud++;
    else s.unknown++;
    if (e.status === "escalated") s.escalated++;
    if (e.status === "failed") s.failed++;
    if (e.status === "accepted" && e.actualSource === "ON_DEVICE") accepted++;
  }
  s.onDeviceAcceptedShare = entries.length ? accepted / entries.length : 0;
  return s;
}
