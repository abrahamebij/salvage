import type { Measurement, PhotoValidation, ReferenceObject } from "../types";

export const TRIAGE_PROMPT = `You inspect one photo for a repair app that rebuilds broken small mechanical or plastic parts.
Judge only what you can see. Do not guess sizes. Reply with JSON only, no other text, with exactly these keys:
- "componentVisible": true if one physical component is clearly visible.
- "obstructed": true if hands, packaging, glare or other objects hide part of the component.
- "blurScore": number from 0 (sharp) to 1 (very blurry).
- "framingScore": number from 0 (cut off or tiny in frame) to 1 (whole part centred and filling much of the frame).
- "view": one of "overall", "opposite", "underside", "damage", "mounting", "unclear". Use "overall" for a general view of the whole part, "opposite" for the reverse side from a typical first photo, "underside" for the bottom or back, "damage" for a close-up of a break or missing area, "mounting" for a close-up of where it attaches, "unclear" if you cannot tell.
- "scaleReferenceVisible": true if a ruler, coin, card or other object of known size is visible next to the part.
- "damageNotes": short plain text about visible damage or missing sections, or an empty string.
- "confidence": number from 0 to 1 for how sure you are about all of the above.`;

export function assessmentPrompt(args: {
  validations: PhotoValidation[];
  description: string;
  referenceObject: ReferenceObject | null;
  measurements: Measurement[];
  coveredViews: string[];
}): string {
  const photos = args.validations
    .filter((v) => v.result)
    .map((v, i) => ({ photo: i + 1, ...v.result }));
  const data = {
    photoResults: photos,
    viewsCovered: args.coveredViews,
    userDescription: args.description || "(none given)",
    referenceObject: args.referenceObject,
    userMeasurements: args.measurements.map((m) => ({
      label: m.label,
      value: m.value,
      unit: m.unit,
      side: m.appliesTo,
      method: m.method,
    })),
  };
  return `You review a submission for a repair app that rebuilds broken small mechanical or plastic parts from photos.
You are given the structured results of per-photo checks and the user's typed measurements. You never invent or estimate dimensions.
Required views: overall, opposite, underside. Recommended: mounting, damage.
Reply with JSON only, no other text, with exactly these keys:
- "verdict": "ready", "needs_recapture", or "rejected" (rejected only if no physical component is visible in any photo).
- "confidence": number from 0 to 1.
- "missingViews": array of missing required views, using only "overall", "opposite", "underside", "damage", "mounting".
- "measurementsSufficient": true only if at least one real dimension is given and it is enough to scale the part.
- "measurementsNeeded": array of plain-language strings saying what else to measure (empty if nothing).
- "damageNotes": short text summarising visible damage.
- "componentSummary": one sentence describing what the part appears to be.
- "userInstructions": array of specific actions for the user. Must be non-empty unless verdict is "ready".
"ready" is only allowed when no required view is missing and measurementsSufficient is true.

Submission data:
${JSON.stringify(data, null, 2)}`;
}
