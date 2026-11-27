export type CheckStatus = "pass" | "fail" | "warning" | "na";

export interface VerifierRuleResult {
  id: string;
  title: string;
  category: "blocking" | "warning";
  status: CheckStatus;
  message: string;
  actualValue?: string;
  expectedValue?: string;
}

export interface VerificationSummary {
  passed: boolean;
  blockingFailures: number;
  warningCount: number;
  results: VerifierRuleResult[];
}

/**
 * Thresholds for the generic model checks. Phase 10 adds the proportion tolerance and the
 * triangle budget; values there must be justified, not guessed.
 */
export interface VerifierConfig {
  /** Allowed difference between the mesh envelope and a measured overall size, mm. */
  toleranceMm: number;
  minWallThicknessMm: number;
  warnWallThicknessMm: number;
  maxUnsupportedBridgeMm: number;
  /** Allowed relative difference between a measured side and the model's side. Initial default. */
  proportionTolerance: number;
  /** Differences below this many mm always pass, so tiny parts are not failed on rounding. */
  proportionMinMm: number;
  minTriangles: number;
  maxTriangles: number;
}

export const DEFAULT_VERIFIER_CONFIG: VerifierConfig = {
  toleranceMm: 0.5,
  minWallThicknessMm: 1.2,
  warnWallThicknessMm: 1.6,
  maxUnsupportedBridgeMm: 15.0,
  proportionTolerance: 0.1,
  proportionMinMm: 1.0,
  minTriangles: 100,
  maxTriangles: 500_000,
};

/**
 * Validates edge-manifold topology on triangle mesh indices:
 * in a closed 2-manifold surface every directed edge (v0 -> v1) has exactly one twin (v1 -> v0).
 */
export function checkManifoldTopology(
  indices: Uint32Array,
  vertexCount: number,
): { isManifold: boolean; boundaryEdges: number; nonManifoldEdges: number } {
  if (indices.length === 0 || vertexCount === 0) {
    return { isManifold: false, boundaryEdges: 0, nonManifoldEdges: 0 };
  }

  const edgeCount = new Map<string, number>();

  for (let i = 0; i < indices.length; i += 3) {
    const v0 = indices[i];
    const v1 = indices[i + 1];
    const v2 = indices[i + 2];

    const e1 = `${v0}_${v1}`;
    const e2 = `${v1}_${v2}`;
    const e3 = `${v2}_${v0}`;

    edgeCount.set(e1, (edgeCount.get(e1) || 0) + 1);
    edgeCount.set(e2, (edgeCount.get(e2) || 0) + 1);
    edgeCount.set(e3, (edgeCount.get(e3) || 0) + 1);
  }

  let boundaryEdges = 0;
  let nonManifoldEdges = 0;

  for (const [edge, count] of edgeCount.entries()) {
    if (count > 1) {
      nonManifoldEdges++;
      continue;
    }
    const [a, b] = edge.split("_");
    const reverseEdge = `${b}_${a}`;
    const reverseCount = edgeCount.get(reverseEdge) || 0;

    if (reverseCount === 0) {
      boundaryEdges++;
    } else if (reverseCount > 1) {
      nonManifoldEdges++;
    }
  }

  return {
    isManifold: boundaryEdges === 0 && nonManifoldEdges === 0,
    boundaryEdges,
    nonManifoldEdges,
  };
}
