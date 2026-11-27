import { getGenerativeModel, Schema } from "firebase/ai";
import {
  ai,
  getCloudModelName,
  setupAppCheck,
  InferenceMode,
  InferenceSource,
} from "../lib/firebase";
import type {
  CapturedPhoto,
  ImageMetrics,
  Measurement,
  PhotoTriageResult,
  PhotoValidation,
  ReferenceObject,
  RequestedMode,
  RoutingLedgerEntry,
  SubmissionAssessment,
} from "../types";
import {
  validatePhotoTriageResult,
  validateSubmissionAssessment,
  type ValidationResult,
} from "../domain";
import { encodePhotoForModel } from "../lib/imageMetrics";
import {
  codeAssessment,
  computeCoverage,
  crossCheckAssessment,
  crossCheckTriage,
  decideAnswer,
  extractJson,
} from "./routing";
import { assessmentPrompt, TRIAGE_PROMPT } from "./prompts";

type Source = "ON_DEVICE" | "IN_CLOUD" | "UNKNOWN";

const MODE_NAME: Record<string, RequestedMode> = {
  [InferenceMode.PREFER_ON_DEVICE]: "PREFER_ON_DEVICE",
  [InferenceMode.PREFER_IN_CLOUD]: "PREFER_IN_CLOUD",
  [InferenceMode.ONLY_ON_DEVICE]: "ONLY_ON_DEVICE",
  [InferenceMode.ONLY_IN_CLOUD]: "ONLY_IN_CLOUD",
};

const triageSchema = Schema.object({
  properties: {
    componentVisible: Schema.boolean(),
    obstructed: Schema.boolean(),
    blurScore: Schema.number(),
    framingScore: Schema.number(),
    view: Schema.enumString({
      enum: [
        "overall",
        "opposite",
        "underside",
        "damage",
        "mounting",
        "unclear",
      ],
    }),
    scaleReferenceVisible: Schema.boolean(),
    damageNotes: Schema.string(),
    confidence: Schema.number(),
  },
});

const assessmentSchema = Schema.object({
  properties: {
    verdict: Schema.enumString({
      enum: ["ready", "needs_recapture", "rejected"],
    }),
    confidence: Schema.number(),
    missingViews: Schema.array({ items: Schema.string() }),
    measurementsSufficient: Schema.boolean(),
    measurementsNeeded: Schema.array({ items: Schema.string() }),
    damageNotes: Schema.string(),
    componentSummary: Schema.string(),
    userInstructions: Schema.array({ items: Schema.string() }),
  },
});

interface RawCall {
  text: string;
  source: Source;
  latencyMs: number;
}

type Part =
  | string
  | { type: "inlineData"; inlineData: { mimeType: string; data: string } };

/** One call to Firebase AI Logic. The source the SDK reports is what the ledger records. */
async function callModel(
  mode: (typeof InferenceMode)[keyof typeof InferenceMode],
  parts: Part[],
  schema: ReturnType<typeof Schema.object>,
): Promise<RawCall> {
  setupAppCheck();
  const started = performance.now();
  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: getCloudModelName(),
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.1,
      },
    },
  });
  const result = await model.generateContent(parts);
  const src = result.response.inferenceSource;
  const source: Source =
    src === InferenceSource.ON_DEVICE
      ? "ON_DEVICE"
      : src === InferenceSource.IN_CLOUD
        ? "IN_CLOUD"
        : "UNKNOWN";
  return {
    text: result.response.text(),
    source,
    latencyMs: Math.round(performance.now() - started),
  };
}

export interface RoutedOutcome<T> {
  result: T | null;
  source: Source | null;
  ledger: RoutingLedgerEntry[];
  /** Set when neither route produced an acceptable answer. */
  note: string | null;
}

let ledgerCounter = 0;
function entry(
  task: RoutingLedgerEntry["task"],
  mode: (typeof InferenceMode)[keyof typeof InferenceMode],
  partial: Partial<RoutingLedgerEntry>,
): RoutingLedgerEntry {
  return {
    id: `call-${Date.now()}-${++ledgerCounter}`,
    task,
    requestedMode: MODE_NAME[mode],
    latencyMs: 0,
    status: "failed",
    timestamp: new Date().toLocaleTimeString(),
    ...partial,
  };
}

/**
 * The routing policy. Try on-device first. Accept only a valid, confident answer that agrees with
 * the code checks. Otherwise repeat the same call in the cloud. If that fails too, say so.
 */
async function routed<T extends { confidence: number }>(args: {
  task: RoutingLedgerEntry["task"];
  call: (
    mode: (typeof InferenceMode)[keyof typeof InferenceMode],
  ) => Promise<RawCall>;
  validate: (data: unknown) => ValidationResult<T>;
  crossCheck: (r: T) => string[];
}): Promise<RoutedOutcome<T>> {
  const ledger: RoutingLedgerEntry[] = [];
  let lastReason = "";

  const attempt = async (
    mode: (typeof InferenceMode)[keyof typeof InferenceMode],
  ) => {
    try {
      const raw = await args.call(mode);
      const parsedJson = extractJson(raw.text);
      const parsed: ValidationResult<T> =
        parsedJson === undefined
          ? { success: false, error: "Response was not valid JSON" }
          : args.validate(parsedJson);
      const problems = parsed.success ? args.crossCheck(parsed.result) : [];
      const decision = decideAnswer({
        parsed: parsed as never,
        crossCheckProblems: problems,
      });
      return { raw, parsed, decision };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  };

  // Step 1: on-device first.
  const first = await attempt(InferenceMode.PREFER_ON_DEVICE);
  if ("error" in first) {
    lastReason = `Call failed: ${first.error}`;
    ledger.push(
      entry(args.task, InferenceMode.PREFER_ON_DEVICE, {
        status: "escalated",
        escalationReason: lastReason,
      }),
    );
  } else if (first.decision.accept && first.parsed.success) {
    ledger.push(
      entry(args.task, InferenceMode.PREFER_ON_DEVICE, {
        actualSource: first.raw.source,
        latencyMs: first.raw.latencyMs,
        status: "accepted",
      }),
    );
    return {
      result: first.parsed.result,
      source: first.raw.source,
      ledger,
      note: null,
    };
  } else {
    lastReason = first.decision.accept ? "unknown" : first.decision.reason;
    // If the SDK already ran this in the cloud, repeating the same cloud call cannot help.
    const alreadyCloud = first.raw.source === "IN_CLOUD";
    ledger.push(
      entry(args.task, InferenceMode.PREFER_ON_DEVICE, {
        actualSource: first.raw.source,
        latencyMs: first.raw.latencyMs,
        status: alreadyCloud ? "failed" : "escalated",
        escalationReason: lastReason,
      }),
    );
    if (alreadyCloud) {
      return {
        result: null,
        source: null,
        ledger,
        note: `Not enough information: ${lastReason}`,
      };
    }
  }

  // Step 2: escalate the same call to the cloud.
  const second = await attempt(InferenceMode.ONLY_IN_CLOUD);
  if ("error" in second) {
    ledger.push(
      entry(args.task, InferenceMode.ONLY_IN_CLOUD, {
        status: "failed",
        escalationReason: second.error,
      }),
    );
    return {
      result: null,
      source: null,
      ledger,
      note: `Not enough information. Cloud call failed: ${second.error}`,
    };
  }
  if (second.decision.accept && second.parsed.success) {
    ledger.push(
      entry(args.task, InferenceMode.ONLY_IN_CLOUD, {
        actualSource: second.raw.source,
        latencyMs: second.raw.latencyMs,
        status: "accepted",
        escalationReason: lastReason,
      }),
    );
    return {
      result: second.parsed.result,
      source: second.raw.source,
      ledger,
      note: `Escalated to the cloud: ${lastReason}`,
    };
  }
  const reason = second.decision.accept ? "unknown" : second.decision.reason;
  ledger.push(
    entry(args.task, InferenceMode.ONLY_IN_CLOUD, {
      actualSource: second.raw.source,
      latencyMs: second.raw.latencyMs,
      status: "failed",
      escalationReason: reason,
    }),
  );
  return {
    result: null,
    source: null,
    ledger,
    note: `Not enough information: ${reason}`,
  };
}

/** Task A: one photo, one call. */
export async function triagePhoto(
  photo: CapturedPhoto,
  metrics: ImageMetrics | null,
): Promise<RoutedOutcome<PhotoTriageResult>> {
  let encoded: { mimeType: string; data: string };
  try {
    encoded = await encodePhotoForModel(photo.file);
  } catch (e) {
    return {
      result: null,
      source: null,
      ledger: [],
      note: e instanceof Error ? e.message : "Could not read the photo.",
    };
  }
  return routed<PhotoTriageResult>({
    task: "photo_triage",
    call: (mode) =>
      callModel(
        mode,
        [TRIAGE_PROMPT, { type: "inlineData", inlineData: encoded }],
        triageSchema,
      ),
    validate: validatePhotoTriageResult,
    crossCheck: (r) => crossCheckTriage(r, metrics),
  });
}

/** Task B: text only, over the Task A results. If the models cannot be trusted, code decides. */
export async function assessSubmission(args: {
  validations: PhotoValidation[];
  description: string;
  referenceObject: ReferenceObject | null;
  measurements: Measurement[];
}): Promise<RoutedOutcome<SubmissionAssessment> & { decidedByCode: boolean }> {
  const coverage = computeCoverage(args.validations);
  const prompt = assessmentPrompt({ ...args, coveredViews: coverage.covered });
  const out = await routed<SubmissionAssessment>({
    task: "submission_assessment",
    call: (mode) => callModel(mode, [prompt], assessmentSchema),
    validate: validateSubmissionAssessment,
    crossCheck: (a) => crossCheckAssessment(a, coverage, args.measurements),
  });
  if (out.result) return { ...out, decidedByCode: false };
  // Neither route was trustworthy: fall back to what the code can prove. Never a guess.
  return {
    ...out,
    result: codeAssessment(coverage, args.measurements),
    source: null,
    decidedByCode: true,
  };
}
