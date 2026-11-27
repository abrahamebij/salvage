import type {
  CapturedPhoto,
  ReconstructionHandoff,
  ReconstructionJobState,
} from "../types";

export interface JobStatus {
  state: ReconstructionJobState;
  progress: number | null;
  error?: string;
}

/** The only thing the app knows about reconstruction. A live provider implements this behind a serverless function. */
export interface ReconstructionProvider {
  id: string;
  label: string;
  /** True when the output is a bundled sample and not a reconstruction of the user's photos. */
  isSample: boolean;
  submit(
    handoff: ReconstructionHandoff,
    photos: CapturedPhoto[],
  ): Promise<string>;
  poll(jobId: string): Promise<JobStatus>;
  fetchResult(jobId: string): Promise<ArrayBuffer>;
  cancel(jobId: string): Promise<void>;
}
