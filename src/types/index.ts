// ---------------------------------------------------------------------------
// Workflow
// ---------------------------------------------------------------------------

export type AppStep =
  | "capture"
  | "validate"
  | "measure"
  | "reconstruct"
  | "preview"
  | "export";

// ---------------------------------------------------------------------------
// Submission: what the user provides
// ---------------------------------------------------------------------------

export interface CapturedPhoto {
  id: string;
  file: File;
  previewUrl: string;
  name: string;
  size: number;
  type: string;
}

/** The views Salvage asks for. "unclear" means the photo did not show a recognisable view. */
export type PhotoView =
  | "overall"
  | "opposite"
  | "underside"
  | "damage"
  | "mounting"
  | "unclear";

export type LengthUnit = "mm" | "cm" | "in";
export type MeasurementMethod = "caliper" | "ruler" | "tape" | "other";

/** A dimension typed in by the user. AI never creates these. */
export interface Measurement {
  id: string;
  /** What was measured, in the user's words, for example "overall length". */
  label: string;
  value: number;
  unit: LengthUnit;
  method: MeasurementMethod;
}

export type ReferenceObjectKind = "ruler" | "coin" | "card" | "paper" | "other";

/** The object of known size placed in the photos to show scale. Its size is typed in by the user. */
export interface ReferenceObject {
  kind: ReferenceObjectKind;
  description: string;
  sizeMm: number | null;
}

export interface Submission {
  photos: CapturedPhoto[];
  description: string;
  referenceObject: ReferenceObject | null;
  measurements: Measurement[];
}

// ---------------------------------------------------------------------------
// AI validation results (structured outputs of the two hybrid tasks)
// ---------------------------------------------------------------------------

/** Task A: one photo. */
export interface PhotoTriageResult {
  componentVisible: boolean;
  obstructed: boolean;
  /** 0 = sharp, 1 = very blurry. */
  blurScore: number;
  /** 0 = poorly framed, 1 = well framed. */
  framingScore: number;
  view: PhotoView;
  scaleReferenceVisible: boolean;
  damageNotes: string;
  /** Self-reported, 0 to 1. Used by the routing policy. */
  confidence: number;
}

export type SubmissionVerdict = "ready" | "needs_recapture" | "rejected";

/** Task B: the whole submission, judged from the Task A results as text. */
export interface SubmissionAssessment {
  verdict: SubmissionVerdict;
  confidence: number;
  missingViews: PhotoView[];
  measurementsSufficient: boolean;
  /** What else the user should measure, in plain language. */
  measurementsNeeded: string[];
  damageNotes: string;
  componentSummary: string;
  /** Specific next actions. Required whenever the verdict is not "ready". */
  userInstructions: string[];
}

/** Built by code (never by AI) from the validated submission and sent to reconstruction. */
export interface ReconstructionHandoff {
  componentSummary: string;
  damageNotes: string;
  heroPhotoIds: string[];
  measurements: Measurement[];
  referenceObject: ReferenceObject | null;
}

// ---------------------------------------------------------------------------
// Hybrid routing ledger
// ---------------------------------------------------------------------------

export type RequestedMode =
  | "PREFER_ON_DEVICE"
  | "PREFER_IN_CLOUD"
  | "ONLY_ON_DEVICE"
  | "ONLY_IN_CLOUD";

export interface RoutingLedgerEntry {
  id: string;
  task: "photo_triage" | "submission_assessment";
  requestedMode: RequestedMode;
  actualSource?: "ON_DEVICE" | "IN_CLOUD" | "UNKNOWN";
  latencyMs: number;
  status: "accepted" | "escalated" | "failed";
  escalationReason?: string;
  timestamp: string;
}

// ---------------------------------------------------------------------------
// Reconstruction
// ---------------------------------------------------------------------------

export type ReconstructionJobState =
  | "idle"
  | "submitting"
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface ReconstructionJob {
  id: string;
  /** Which provider produced the job: "mock" until a real provider is approved. */
  providerId: string;
  state: ReconstructionJobState;
  /** 0 to 1 when the provider reports progress, otherwise null. */
  progress: number | null;
  error?: string;
  startedAt?: string;
}

// ---------------------------------------------------------------------------
// Processed model and export
// ---------------------------------------------------------------------------

export interface ProcessedModel {
  mesh: import("../geometry/types").MeshData;
  source: "mock" | "provider";
  /** What was done to the raw mesh, in order, for display to the user. */
  processingLog: string[];
  /** The measurement used to scale the model, if any. */
  scaledFromMeasurementId: string | null;
}

export interface ExportRecord {
  format: "stl" | "glb";
  filename: string;
  overrideUsed: boolean;
  timestamp: string;
}
