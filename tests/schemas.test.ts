import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePhotoTriageResult, validateSubmissionAssessment } from "../src/domain";

const goodTriage = {
  componentVisible: true,
  obstructed: false,
  blurScore: 0.1,
  framingScore: 0.8,
  view: "overall",
  scaleReferenceVisible: true,
  damageNotes: "cracked mounting tab",
  confidence: 0.9,
};

const goodReady = {
  verdict: "ready",
  confidence: 0.85,
  missingViews: [],
  measurementsSufficient: true,
  measurementsNeeded: [],
  damageNotes: "",
  componentSummary: "plastic knob",
  userInstructions: [],
};

test("triage: a complete response validates", () => {
  const r = validatePhotoTriageResult(goodTriage);
  assert.ok(r.success);
  if (r.success) assert.equal(r.result.view, "overall");
});

test("triage: confidence is required because routing depends on it", () => {
  const { confidence: _omit, ...rest } = goodTriage;
  assert.equal(validatePhotoTriageResult(rest).success, false);
});

test("triage: an unknown view is rejected, not guessed", () => {
  assert.equal(validatePhotoTriageResult({ ...goodTriage, view: "isometric" }).success, false);
});

test("triage: scores are clamped into 0..1", () => {
  const r = validatePhotoTriageResult({ ...goodTriage, blurScore: 7, framingScore: -2 });
  assert.ok(r.success);
  if (r.success) {
    assert.equal(r.result.blurScore, 1);
    assert.equal(r.result.framingScore, 0);
  }
});

test("triage: non-objects and arrays are rejected", () => {
  assert.equal(validatePhotoTriageResult(null).success, false);
  assert.equal(validatePhotoTriageResult([]).success, false);
  assert.equal(validatePhotoTriageResult("ready").success, false);
});

test("assessment: a consistent ready verdict validates", () => {
  assert.ok(validateSubmissionAssessment(goodReady).success);
});

test("assessment: a recapture verdict without instructions is rejected (no vague rejections)", () => {
  const r = validateSubmissionAssessment({ ...goodReady, verdict: "needs_recapture", missingViews: ["underside"] });
  assert.equal(r.success, false);
});

test("assessment: a recapture verdict with instructions validates", () => {
  const r = validateSubmissionAssessment({
    ...goodReady,
    verdict: "needs_recapture",
    missingViews: ["underside"],
    userInstructions: ["Photograph the underside next to the ruler."],
  });
  assert.ok(r.success);
});

test("assessment: ready that contradicts its own missing views is rejected", () => {
  assert.equal(validateSubmissionAssessment({ ...goodReady, missingViews: ["damage"] }).success, false);
  assert.equal(validateSubmissionAssessment({ ...goodReady, measurementsSufficient: false }).success, false);
});

test("assessment: unknown view names and bad verdicts are rejected", () => {
  assert.equal(validateSubmissionAssessment({ ...goodReady, missingViews: ["top"] }).success, false);
  assert.equal(validateSubmissionAssessment({ ...goodReady, verdict: "maybe" }).success, false);
});
