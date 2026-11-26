import type {
  PhotoTriageResult,
  PhotoView,
  SubmissionAssessment,
  SubmissionVerdict,
} from "../types";

/**
 * Runtime validators for the structured responses of the two hybrid AI tasks.
 * Model output is untrusted input: every field is checked, and a response that does not
 * validate is treated as a failed call (and escalated by the routing policy), never repaired
 * by guessing. In particular `confidence` is required: it feeds the routing decision.
 */

export type ValidationResult<T> =
  | { success: true; result: T }
  | { success: false; error: string };

export const PHOTO_VIEWS: PhotoView[] = [
  "overall",
  "opposite",
  "underside",
  "damage",
  "mounting",
  "unclear",
];
const VERDICTS: SubmissionVerdict[] = ["ready", "needs_recapture", "rejected"];

function isObject(data: unknown): data is Record<string, unknown> {
  return !!data && typeof data === "object" && !Array.isArray(data);
}

function unitInterval(value: unknown): number | null {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return Math.max(0, Math.min(1, value));
}

function stringList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (!value.every((v) => typeof v === "string")) return null;
  return value.map((v) => v.trim()).filter((v) => v.length > 0);
}

// ---------------------------------------------------------------------------
// Task A: photo triage (one photo per call)
// ---------------------------------------------------------------------------

export function validatePhotoTriageResult(
  data: unknown,
): ValidationResult<PhotoTriageResult> {
  if (!isObject(data))
    return { success: false, error: "Response is not a JSON object" };

  if (typeof data.componentVisible !== "boolean") {
    return {
      success: false,
      error: "Missing or invalid 'componentVisible' boolean",
    };
  }
  if (typeof data.obstructed !== "boolean") {
    return { success: false, error: "Missing or invalid 'obstructed' boolean" };
  }
  if (typeof data.scaleReferenceVisible !== "boolean") {
    return {
      success: false,
      error: "Missing or invalid 'scaleReferenceVisible' boolean",
    };
  }

  const blurScore = unitInterval(data.blurScore);
  if (blurScore === null)
    return { success: false, error: "Missing or invalid 'blurScore' number" };
  const framingScore = unitInterval(data.framingScore);
  if (framingScore === null)
    return {
      success: false,
      error: "Missing or invalid 'framingScore' number",
    };
  const confidence = unitInterval(data.confidence);
  if (confidence === null)
    return { success: false, error: "Missing or invalid 'confidence' number" };

  if (
    typeof data.view !== "string" ||
    !PHOTO_VIEWS.includes(data.view as PhotoView)
  ) {
    return {
      success: false,
      error: `'view' must be one of: ${PHOTO_VIEWS.join(", ")}`,
    };
  }

  return {
    success: true,
    result: {
      componentVisible: data.componentVisible,
      obstructed: data.obstructed,
      blurScore,
      framingScore,
      view: data.view as PhotoView,
      scaleReferenceVisible: data.scaleReferenceVisible,
      damageNotes: typeof data.damageNotes === "string" ? data.damageNotes : "",
      confidence,
    },
  };
}

// ---------------------------------------------------------------------------
// Task B: submission assessment (text only, over the Task A results)
// ---------------------------------------------------------------------------

export function validateSubmissionAssessment(
  data: unknown,
): ValidationResult<SubmissionAssessment> {
  if (!isObject(data))
    return { success: false, error: "Response is not a JSON object" };

  if (
    typeof data.verdict !== "string" ||
    !VERDICTS.includes(data.verdict as SubmissionVerdict)
  ) {
    return {
      success: false,
      error: `'verdict' must be one of: ${VERDICTS.join(", ")}`,
    };
  }
  const verdict = data.verdict as SubmissionVerdict;

  const confidence = unitInterval(data.confidence);
  if (confidence === null)
    return { success: false, error: "Missing or invalid 'confidence' number" };

  if (typeof data.measurementsSufficient !== "boolean") {
    return {
      success: false,
      error: "Missing or invalid 'measurementsSufficient' boolean",
    };
  }

  const missingRaw = stringList(data.missingViews);
  if (missingRaw === null)
    return {
      success: false,
      error: "'missingViews' must be an array of strings",
    };
  if (!missingRaw.every((v) => PHOTO_VIEWS.includes(v as PhotoView))) {
    return {
      success: false,
      error: `'missingViews' entries must be one of: ${PHOTO_VIEWS.join(", ")}`,
    };
  }
  const missingViews = missingRaw as PhotoView[];

  const measurementsNeeded = stringList(data.measurementsNeeded);
  if (measurementsNeeded === null) {
    return {
      success: false,
      error: "'measurementsNeeded' must be an array of strings",
    };
  }
  const userInstructions = stringList(data.userInstructions);
  if (userInstructions === null) {
    return {
      success: false,
      error: "'userInstructions' must be an array of strings",
    };
  }

  // A verdict that sends the user away must say what to do. No vague rejections.
  if (verdict !== "ready" && userInstructions.length === 0) {
    return {
      success: false,
      error: `Verdict '${verdict}' requires at least one user instruction`,
    };
  }
  // "ready" must agree with its own details.
  if (
    verdict === "ready" &&
    (missingViews.length > 0 || !data.measurementsSufficient)
  ) {
    return {
      success: false,
      error:
        "Verdict 'ready' contradicts missing views or insufficient measurements",
    };
  }

  return {
    success: true,
    result: {
      verdict,
      confidence,
      missingViews,
      measurementsSufficient: data.measurementsSufficient,
      measurementsNeeded,
      damageNotes: typeof data.damageNotes === "string" ? data.damageNotes : "",
      componentSummary:
        typeof data.componentSummary === "string" ? data.componentSummary : "",
      userInstructions,
    },
  };
}
