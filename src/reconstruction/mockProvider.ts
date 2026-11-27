import type { CapturedPhoto, ReconstructionHandoff } from "../types";
import type { JobStatus, ReconstructionProvider } from "./provider";
import { buildSampleGlb } from "./sampleModel";

interface MockJob {
  startedAt: number;
  durationMs: number;
  fail: boolean;
  cancelled: boolean;
}

/** Runs the whole flow with no network and no cost. Returns the bundled sample after a realistic wait. */
export class MockProvider implements ReconstructionProvider {
  id = "mock";
  label = "Bundled sample (no live provider connected)";
  isSample = true;
  failNext = false;
  durationMs: number;
  private jobs = new Map<string, MockJob>();

  constructor(durationMs = 6000) {
    this.durationMs = durationMs;
  }

  async submit(
    _handoff?: ReconstructionHandoff,
    _photos?: CapturedPhoto[],
  ): Promise<string> {
    const id = `mock-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.jobs.set(id, {
      startedAt: Date.now(),
      durationMs: this.durationMs,
      fail: this.failNext,
      cancelled: false,
    });
    this.failNext = false;
    return id;
  }

  async poll(jobId: string): Promise<JobStatus> {
    const job = this.jobs.get(jobId);
    if (!job) return { state: "failed", progress: null, error: "Unknown job." };
    if (job.cancelled) return { state: "cancelled", progress: null };
    const t = (Date.now() - job.startedAt) / job.durationMs;
    if (job.fail && t > 0.5) {
      return {
        state: "failed",
        progress: null,
        error: "Simulated provider failure. Try again.",
      };
    }
    if (t >= 1) return { state: "succeeded", progress: 1 };
    return {
      state: t < 0.1 ? "queued" : "running",
      progress: Math.min(0.99, t),
    };
  }

  async fetchResult(jobId: string): Promise<ArrayBuffer> {
    const job = this.jobs.get(jobId);
    if (!job || job.cancelled) throw new Error("No result for this job.");
    return buildSampleGlb();
  }

  async cancel(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (job) job.cancelled = true;
  }
}
