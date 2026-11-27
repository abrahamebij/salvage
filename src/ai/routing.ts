import type {
  CapturedPhoto,
  ImageMetrics,
  Measurement,
  PhotoTriageResult,
  PhotoValidation,
  PhotoView,
  ReconstructionHandoff,
  ReferenceObject,
  SubmissionAssessment,
} from "../types";
import { MIN_SHORT_SIDE_PX } from "../lib/imageMetrics";
import type { ValidationResult } from "../domain";

/**
 * Pure routing policy for the hybrid AI calls. No SDK imports, so every rule is unit tested.
 *
 * 1. Call with PREFER_ON_DEVICE.
 * 2. Accept the answer only if it passes schema validation, confidence >= CONFIDENCE_THRESHOLD,
 *    and the deterministic cross-checks agree.
 * 3. Otherwise repeat the same call with ONLY_IN_CLOUD and record why.
 * 4. If that also fails, say "not enough information". Never guess.
 */
export const CONFIDENCE_THRESHOLD = 0.7;

/** Views a submission must contain. Mounting and damage close-ups are recommended, not required. */
export const REQUIRED_VIEWS: Exclude<PhotoView, "unclear">[] = [
  "overall",
  "opposite",
  "underside",
];
export const RECOMMENDED_VIEWS: Exclude<PhotoView, "unclear">[] = [
  "mounting",
  "damage",
];

export type Decision = { accept: true } | { accept: false; reason: string };

export function decideAnswer(args: {
  parsed: ValidationResult<unknown> & { result?: { confidence: number } };
  crossCheckProblems: string[];
}): Decision {
  const { parsed, crossCheckProblems } = args;
  if (!parsed.success)
    return {
      accept: false,
      reason: `Invalid structured answer: ${parsed.error}`,
    };
  const confidence = (parsed.result as { confidence: number }).confidence;
  if (confidence < CONFIDENCE_THRESHOLD) {
    return {
      accept: false,
      reason: `Low confidence (${confidence.toFixed(2)} below ${CONFIDENCE_THRESHOLD})`,
    };
  }
  if (crossCheckProblems.length > 0) {
    return {
      accept: false,
      reason: `Disagrees with code check: ${crossCheckProblems.join("; ")}`,
    };
  }
  return { accept: true };
}

/** Compares the model's photo answer with the metrics computed in the browser. */
export function crossCheckTriage(
  result: PhotoTriageResult,
  metrics: ImageMetrics | null,
): string[] {
  const problems: string[] = [];
  if (!metrics) return problems;
  if (metrics.level === "blurry" && result.blurScore < 0.3) {
    problems.push(
      "model says the photo is sharp but the sharpness metric says it is blurry",
    );
  }
  if (metrics.level === "sharp" && result.blurScore > 0.7) {
    problems.push(
      "model says the photo is very blurry but the sharpness metric says it is sharp",
    );
  }
  return problems;
}

/** Facts the code knows about a photo regardless of what any model says. */
export function photoCodeProblems(metrics: ImageMetrics | null): string[] {
  if (!metrics) return [];
  const problems: string[] = [];
  if (Math.min(metrics.width, metrics.height) < MIN_SHORT_SIDE_PX) {
    problems.push(
      `Resolution is low (${metrics.width} x ${metrics.height} px). Retake closer or with a better camera.`,
    );
  }
  if (metrics.level === "blurry")
    problems.push("The photo is blurry. Hold the camera steady and refocus.");
  return problems;
}

export interface Coverage {
  covered: PhotoView[];
  missingRequired: PhotoView[];
  missingRecommended: PhotoView[];
  scaleReferenceSeen: boolean;
}

/** Counts which views the accepted photos cover. Only usable photos count. */
export function computeCoverage(validations: PhotoValidation[]): Coverage {
  const usable = validations.filter(
    (v) =>
      v.status === "accepted" &&
      v.result &&
      v.result.componentVisible &&
      !v.result.obstructed,
  );
  const covered: PhotoView[] = [
    ...new Set(
      usable.map((v) => v.result!.view).filter((x) => x !== "unclear"),
    ),
  ];
  return {
    covered,
    missingRequired: REQUIRED_VIEWS.filter((r) => !covered.includes(r)),
    missingRecommended: RECOMMENDED_VIEWS.filter((r) => !covered.includes(r)),
    scaleReferenceSeen: usable.some((v) => v.result!.scaleReferenceVisible),
  };
}

export function measurementsUsable(measurements: Measurement[]): Measurement[] {
  return measurements.filter(
    (m) => Number.isFinite(m.value) && m.value > 0 && m.appliesTo !== null,
  );
}

/** Compares the model's submission assessment with facts computed in code. */
export function crossCheckAssessment(
  a: SubmissionAssessment,
  coverage: Coverage,
  measurements: Measurement[],
): string[] {
  const problems: string[] = [];
  if (a.verdict === "ready" && coverage.missingRequired.length > 0) {
    problems.push(
      `says ready but required views are missing (${coverage.missingRequired.join(", ")})`,
    );
  }
  if (
    a.measurementsSufficient &&
    measurementsUsable(measurements).length === 0
  ) {
    problems.push(
      "says measurements are sufficient but none usable were entered",
    );
  }
  return problems;
}

/** What the code concludes when the model cannot be trusted. Built only from deterministic facts. */
export function codeAssessment(
  coverage: Coverage,
  measurements: Measurement[],
): SubmissionAssessment {
  const instructions: string[] = [];
  for (const v of coverage.missingRequired)
    instructions.push(viewInstruction(v));
  const usable = measurementsUsable(measurements);
  const needs: string[] = [];
  if (usable.length === 0) {
    needs.push(
      "At least one real dimension with the side of the part it describes",
    );
    instructions.push(
      "Measure the longest side of the part with a ruler or caliper and enter it.",
    );
  }
  const ready = instructions.length === 0;
  return {
    verdict: ready ? "ready" : "needs_recapture",
    confidence: 1,
    missingViews: coverage.missingRequired,
    measurementsSufficient: usable.length > 0,
    measurementsNeeded: needs,
    damageNotes: "",
    componentSummary: "",
    userInstructions: instructions,
  };
}

export function viewInstruction(v: PhotoView): string {
  switch (v) {
    case "overall":
      return "Add an overall photo of the whole part on a plain background.";
    case "opposite":
      return "Add a photo of the opposite side of the part.";
    case "underside":
      return "Add a photo of the underside or back of the part.";
    case "mounting":
      return "Add a close-up of the area where the part mounts or mates with another part.";
    case "damage":
      return "Add a close-up of the damaged or missing area.";
    default:
      return "Add another clear photo of the part.";
  }
}

/** Score used to pick the photos sent to reconstruction. Higher is better. */
export function heroScore(v: PhotoValidation): number {
  const r = v.result;
  if (v.status !== "accepted" || !r || !r.componentVisible || r.obstructed)
    return -1;
  let score =
    (1 - r.blurScore) * 0.4 + r.framingScore * 0.4 + r.confidence * 0.1;
  if (r.view === "overall") score += 0.3;
  if (v.metrics?.level === "sharp") score += 0.1;
  if (v.metrics?.level === "blurry") score -= 0.4;
  return score;
}

export function chooseHeroPhotos(
  validations: PhotoValidation[],
  count = 2,
): string[] {
  return validations
    .map((v) => ({ id: v.photoId, score: heroScore(v) }))
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((x) => x.id);
}

/** Built by code, never by the model. */
export function buildHandoff(args: {
  assessment: SubmissionAssessment;
  validations: PhotoValidation[];
  photos: CapturedPhoto[];
  measurements: Measurement[];
  referenceObject: ReferenceObject | null;
}): ReconstructionHandoff {
  const ids = new Set(args.photos.map((p) => p.id));
  return {
    componentSummary: args.assessment.componentSummary,
    damageNotes: args.assessment.damageNotes,
    heroPhotoIds: chooseHeroPhotos(args.validations).filter((id) =>
      ids.has(id),
    ),
    measurements: measurementsUsable(args.measurements),
    referenceObject: args.referenceObject,
  };
}

/** Models sometimes wrap JSON in markdown fences or prose. Pull the first JSON object out, or fail. */
export function extractJson(text: string): unknown {
  const t = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "");
  try {
    return JSON.parse(t);
  } catch {
    const start = t.indexOf("{");
    const end = t.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(t.slice(start, end + 1));
      } catch {
        return undefined;
      }
    }
    return undefined;
  }
}
