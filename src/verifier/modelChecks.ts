import type { MeshData } from "../geometry/types";
import type { Measurement } from "../types";
import { rankedExtents, triangleComponents } from "../processing/meshOps";
import { toMm } from "../processing/units";
import { findOverhangClusters, rayHits, type Vec3 } from "./meshProbe";
import {
  checkManifoldTopology,
  DEFAULT_VERIFIER_CONFIG,
  type VerificationSummary,
  type VerifierConfig,
  type VerifierRuleResult,
} from "./verifierRules";

/**
 * Deterministic model checks. No AI. They measure the mesh and compare it with what the user
 * measured. A pass means: scaled, closed and consistent with the measurements. It does NOT mean
 * a bore, hole, hook or fit is correct.
 */
export function runModelChecks(args: {
  mesh: MeshData;
  measurements: Measurement[];
  scaledFromMeasurementId: string | null;
  config?: VerifierConfig;
}): VerificationSummary {
  const cfg = args.config ?? DEFAULT_VERIFIER_CONFIG;
  const { mesh } = args;
  const results: VerifierRuleResult[] = [];

  // 1. Closed, manifold mesh
  const topo = checkManifoldTopology(mesh.indices, mesh.vertexCount);
  results.push({
    id: "closed-manifold",
    title: "Closed surface",
    category: "blocking",
    status: topo.isManifold ? "pass" : "fail",
    message: topo.isManifold
      ? "Every edge is shared by exactly two faces, so the surface is closed."
      : `The surface has ${topo.boundaryEdges} open edges and ${topo.nonManifoldEdges} non-manifold edges. Slicers may fail or print gaps.`,
  });

  // 2. Single connected body
  const comps = triangleComponents(mesh.indices, mesh.vertexCount).count;
  results.push({
    id: "single-body",
    title: "Single body",
    category: "blocking",
    status: comps === 1 ? "pass" : "fail",
    message:
      comps === 1
        ? "The model is one connected piece."
        : `The model has ${comps} separate pieces.`,
    actualValue: String(comps),
    expectedValue: "1",
  });

  // 3 and 4. Size and proportions against measurements
  const ext = rankedExtents(mesh.boundingBox.dimensions);
  const mapped = args.measurements.filter(
    (m) => m.appliesTo !== null && m.value > 0,
  );
  const ref = mapped.find((m) => m.id === args.scaledFromMeasurementId) ?? null;
  const others = mapped.filter((m) => m.id !== args.scaledFromMeasurementId);

  if (!ref) {
    results.push({
      id: "overall-size",
      title: "Overall size",
      category: "blocking",
      status: "na",
      message:
        "Not checked: no measurement was used to scale the model. Enter a measurement with the side it describes.",
    });
  } else {
    const target = toMm(ref.value, ref.unit);
    const actual = ext[ref.appliesTo!];
    const ok = Math.abs(actual - target) <= cfg.toleranceMm;
    results.push({
      id: "overall-size",
      title: "Overall size",
      category: "blocking",
      status: ok ? "pass" : "fail",
      message: ok
        ? `The ${ref.appliesTo} side is ${actual.toFixed(2)} mm, matching your measurement used for scaling.`
        : `The ${ref.appliesTo} side is ${actual.toFixed(2)} mm but you measured ${target.toFixed(2)} mm.`,
      actualValue: `${actual.toFixed(2)} mm`,
      expectedValue: `${target.toFixed(2)} mm`,
    });
  }

  if (others.length === 0) {
    results.push({
      id: "proportions",
      title: "Proportions",
      category: "blocking",
      status: "na",
      message:
        "Not checked: you gave no second measurement to compare against. Add another side to test the shape.",
    });
  } else {
    const bad = others
      .map((m) => {
        const target = toMm(m.value, m.unit);
        const actual = ext[m.appliesTo!];
        const diff = Math.abs(actual - target);
        const allowed = Math.max(
          cfg.proportionMinMm,
          cfg.proportionTolerance * target,
        );
        return { m, target, actual, diff, allowed, ok: diff <= allowed };
      })
      .filter((r) => !r.ok);
    results.push({
      id: "proportions",
      title: "Proportions",
      category: "blocking",
      status: bad.length === 0 ? "pass" : "fail",
      message:
        bad.length === 0
          ? `${others.length} other measurement${others.length === 1 ? "" : "s"} agree with the model within tolerance.`
          : `The generated shape does not match what you measured: ${bad
              .map(
                (r) =>
                  `${r.m.label || r.m.appliesTo} is ${r.actual.toFixed(1)} mm in the model but ${r.target.toFixed(1)} mm measured`,
              )
              .join("; ")}.`,
    });
  }

  // 5. Triangle budget
  const tc = mesh.triangleCount;
  const budgetOk = tc >= cfg.minTriangles && tc <= cfg.maxTriangles;
  results.push({
    id: "triangle-budget",
    title: "Triangle count",
    category: "blocking",
    status: budgetOk ? "pass" : "fail",
    message: budgetOk
      ? `${tc.toLocaleString()} triangles is within the limits for printing and viewing.`
      : `${tc.toLocaleString()} triangles is outside ${cfg.minTriangles.toLocaleString()} to ${cfg.maxTriangles.toLocaleString()}.`,
  });

  // Warnings
  const clusters = findOverhangClusters(mesh, 0);
  const worst = clusters.reduce((m, c) => Math.max(m, c.spanMm), 0);
  results.push({
    id: "overhang",
    title: "Overhangs",
    category: "warning",
    status: worst > cfg.maxUnsupportedBridgeMm ? "warning" : "pass",
    message:
      worst > cfg.maxUnsupportedBridgeMm
        ? `An unsupported area spans about ${worst.toFixed(0)} mm in this orientation. It may need supports or a different print orientation.`
        : "No large unsupported overhangs in this orientation.",
  });

  const thin = sampleThickness(mesh);
  results.push({
    id: "thin-features",
    title: "Thin features",
    category: "warning",
    status:
      thin !== null && thin < cfg.warnWallThicknessMm
        ? "warning"
        : thin === null
          ? "na"
          : "pass",
    message:
      thin === null
        ? "Wall thickness was not sampled for this mesh size."
        : thin < cfg.warnWallThicknessMm
          ? `Some sampled walls are about ${thin.toFixed(2)} mm thick, near the printable limit.`
          : `Sampled walls are at least ${thin.toFixed(2)} mm thick.`,
  });

  const blockingFailures = results.filter(
    (r) => r.category === "blocking" && r.status === "fail",
  ).length;
  const warningCount = results.filter((r) => r.status === "warning").length;
  return {
    passed: blockingFailures === 0,
    blockingFailures,
    warningCount,
    results,
  };
}

/** Thinnest wall among up to 40 sampled faces (ray inward from the face centre). Null if too large to sample. */
export function sampleThickness(mesh: MeshData): number | null {
  if (mesh.triangleCount > 200_000 || mesh.triangleCount === 0) return null;
  const step = Math.max(1, Math.floor(mesh.triangleCount / 40));
  let min = Infinity;
  const p = mesh.positions;
  for (let t = 0; t < mesh.triangleCount; t += step) {
    const a = mesh.indices[t * 3] * 3,
      b = mesh.indices[t * 3 + 1] * 3,
      c = mesh.indices[t * 3 + 2] * 3;
    const e1: Vec3 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const e2: Vec3 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const n: Vec3 = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ];
    const l = Math.hypot(...n);
    if (l < 1e-12) continue;
    const inward: Vec3 = [-n[0] / l, -n[1] / l, -n[2] / l];
    const centre: Vec3 = [
      (p[a] + p[b] + p[c]) / 3,
      (p[a + 1] + p[b + 1] + p[c + 1]) / 3,
      (p[a + 2] + p[b + 2] + p[c + 2]) / 3,
    ];
    const origin: Vec3 = [
      centre[0] + inward[0] * 1e-3,
      centre[1] + inward[1] * 1e-3,
      centre[2] + inward[2] * 1e-3,
    ];
    const hits = rayHits(mesh, origin, inward);
    if (hits.length > 0) min = Math.min(min, hits[0]);
  }
  return Number.isFinite(min) ? min : null;
}
