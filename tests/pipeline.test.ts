import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSampleKnob,
  buildSampleGlb,
} from "../src/reconstruction/sampleModel";
import { processModel } from "../src/processing/processModel";
import { parseGlb } from "../src/processing/glb";
import {
  isClosed,
  triangleComponents,
  weldVertices,
} from "../src/processing/meshOps";
import { runModelChecks } from "../src/verifier/modelChecks";
import type {
  Measurement,
  PhotoValidation,
  PhotoTriageResult,
} from "../src/types";
import {
  chooseHeroPhotos,
  codeAssessment,
  computeCoverage,
  crossCheckAssessment,
  crossCheckTriage,
  decideAnswer,
  extractJson,
} from "../src/ai/routing";
import { summariseLedger } from "../src/ai/ledger";
import { laplacianVariance } from "../src/lib/imageMetrics";

const meas = (
  id: string,
  v: number,
  rank: Measurement["appliesTo"],
): Measurement => ({
  id,
  label: id,
  value: v,
  unit: "mm",
  method: "caliper",
  appliesTo: rank,
});

const tri = (
  view: PhotoTriageResult["view"],
  over: Partial<PhotoTriageResult> = {},
): PhotoTriageResult => ({
  componentVisible: true,
  obstructed: false,
  blurScore: 0.1,
  framingScore: 0.8,
  view,
  scaleReferenceVisible: true,
  damageNotes: "",
  confidence: 0.9,
  ...over,
});
const val = (
  id: string,
  r: PhotoTriageResult | null,
  level: "blurry" | "ok" | "sharp" = "ok",
): PhotoValidation => ({
  photoId: id,
  status: r ? "accepted" : "not_enough_information",
  result: r,
  source: "ON_DEVICE",
  note: null,
  metrics: { width: 1000, height: 800, sharpness: 80, level },
});

test("sample knob is a closed mesh with one extra floating piece", () => {
  const m = weldVertices(buildSampleKnob());
  assert.equal(isClosed(m), true);
  assert.equal(triangleComponents(m.indices, m.positions.length / 3).count, 2);
});

test("GLB round trip loads through GLTFLoader", async () => {
  const raw = await parseGlb(buildSampleGlb());
  assert.ok(raw.indices.length > 100);
});

test("processing removes the fragment, scales from the measurement, and the checks pass", () => {
  const ms = [meas("d", 40, "longest"), meas("h", 18, "shortest")];
  const model = processModel(buildSampleKnob(), ms, "mock", "d");
  const dims = model.mesh.boundingBox.dimensions;
  assert.ok(Math.abs(Math.max(...dims) - 40) < 0.01, `longest ${dims}`);
  assert.equal(model.mesh.boundingBox.min[2], 0);
  assert.ok(model.processingLog.some((l) => l.includes("floating piece")));
  const v = runModelChecks({
    mesh: model.mesh,
    measurements: ms,
    scaledFromMeasurementId: model.scaledFromMeasurementId,
  });
  assert.equal(v.passed, true, JSON.stringify(v.results));
  assert.equal(v.results.find((r) => r.id === "proportions")!.status, "pass");
});

test("a wrong second measurement fails the proportions check", () => {
  const ms = [meas("d", 40, "longest"), meas("h", 40, "shortest")];
  const model = processModel(buildSampleKnob(), ms, "mock", "d");
  const v = runModelChecks({
    mesh: model.mesh,
    measurements: ms,
    scaledFromMeasurementId: model.scaledFromMeasurementId,
  });
  assert.equal(v.passed, false);
  assert.equal(v.results.find((r) => r.id === "proportions")!.status, "fail");
});

test("no measurement: model is not scaled and size is not applicable, never a silent pass", () => {
  const model = processModel(buildSampleKnob(), [], "mock");
  assert.equal(model.scaledFromMeasurementId, null);
  const v = runModelChecks({
    mesh: model.mesh,
    measurements: [],
    scaledFromMeasurementId: null,
  });
  assert.equal(v.results.find((r) => r.id === "overall-size")!.status, "na");
});

test("routing accepts valid confident answers and escalates the rest", () => {
  const ok = { success: true as const, result: { confidence: 0.9 } };
  assert.deepEqual(decideAnswer({ parsed: ok, crossCheckProblems: [] }), {
    accept: true,
  });
  const low = decideAnswer({
    parsed: { success: true, result: { confidence: 0.5 } },
    crossCheckProblems: [],
  });
  assert.equal(low.accept, false);
  const bad = decideAnswer({
    parsed: { success: false, error: "x" },
    crossCheckProblems: [],
  });
  assert.equal(bad.accept, false);
  const dis = decideAnswer({ parsed: ok, crossCheckProblems: ["blurry"] });
  assert.equal(dis.accept, false);
});

test("blur cross-check catches a model that calls a blurry photo sharp", () => {
  const metrics = {
    width: 1000,
    height: 800,
    sharpness: 5,
    level: "blurry" as const,
  };
  assert.equal(
    crossCheckTriage(tri("overall", { blurScore: 0.1 }), metrics).length,
    1,
  );
  assert.equal(
    crossCheckTriage(tri("overall", { blurScore: 0.9 }), metrics).length,
    0,
  );
});

test("coverage, assessment cross-check and code fallback", () => {
  const v = [val("a", tri("overall")), val("b", tri("opposite"))];
  const cov = computeCoverage(v);
  assert.deepEqual(cov.missingRequired, ["underside"]);
  const a = {
    verdict: "ready" as const,
    confidence: 0.9,
    missingViews: [],
    measurementsSufficient: true,
    measurementsNeeded: [],
    damageNotes: "",
    componentSummary: "",
    userInstructions: [],
  };
  assert.equal(crossCheckAssessment(a, cov, []).length, 2);
  const code = codeAssessment(cov, []);
  assert.equal(code.verdict, "needs_recapture");
  assert.ok(code.userInstructions.length >= 2);
  const full = computeCoverage([...v, val("c", tri("underside"))]);
  assert.equal(
    codeAssessment(full, [meas("d", 10, "longest")]).verdict,
    "ready",
  );
});

test("hero photos prefer sharp, well framed, overall views and skip unusable ones", () => {
  const v = [
    val("a", tri("damage", { framingScore: 0.5 })),
    val("b", tri("overall", { framingScore: 0.9 }), "sharp"),
    val("c", null),
    val("d", tri("opposite", { obstructed: true })),
  ];
  assert.deepEqual(chooseHeroPhotos(v, 1), ["b"]);
  assert.ok(!chooseHeroPhotos(v, 3).includes("c"));
  assert.ok(!chooseHeroPhotos(v, 3).includes("d"));
});

test("extractJson handles fences and prose", () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Sure: {"a":2} done'), { a: 2 });
  assert.equal(extractJson("nope"), undefined);
});

test("ledger summary", () => {
  const s = summariseLedger([
    {
      id: "1",
      task: "photo_triage",
      requestedMode: "PREFER_ON_DEVICE",
      actualSource: "ON_DEVICE",
      latencyMs: 1,
      status: "accepted",
      timestamp: "",
    },
    {
      id: "2",
      task: "photo_triage",
      requestedMode: "PREFER_ON_DEVICE",
      actualSource: "ON_DEVICE",
      latencyMs: 1,
      status: "escalated",
      timestamp: "",
    },
    {
      id: "3",
      task: "photo_triage",
      requestedMode: "ONLY_IN_CLOUD",
      actualSource: "IN_CLOUD",
      latencyMs: 1,
      status: "accepted",
      timestamp: "",
    },
  ]);
  assert.equal(s.escalated, 1);
  assert.equal(s.inCloud, 1);
  assert.ok(Math.abs(s.onDeviceAcceptedShare - 1 / 3) < 1e-9);
});

test("sharpness metric is higher for edges than for flat", () => {
  const flat = new Float32Array(100).fill(100);
  const edge = new Float32Array(100).map((_, i) => (i % 10 < 5 ? 0 : 255));
  assert.ok(laplacianVariance(edge, 10, 10) > laplacianVariance(flat, 10, 10));
});
