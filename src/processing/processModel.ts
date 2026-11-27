import type { Measurement, ProcessedModel } from "../types";
import {
  bounds,
  ensureOutwardWinding,
  keepMainBody,
  rankedExtents,
  restOnBed,
  scaleUniform,
  toMeshData,
  weldVertices,
  yUpToZUp,
  type RawMesh,
} from "./meshOps";
import { toMm } from "./units";

/**
 * Turns a provider mesh into a model in millimetres: weld, keep the main body, orient Z up and
 * resting on the bed, then scale uniformly from ONE user measurement. Everything done is logged.
 * The provider mesh is assumed to follow the glTF convention (Y up). That assumption is logged.
 */
export function processModel(
  raw: RawMesh,
  measurements: Measurement[],
  source: ProcessedModel["source"],
  scaleMeasurementId?: string | null,
): ProcessedModel {
  const log: string[] = [];
  const rawTriangleCount = raw.indices.length / 3;
  log.push(
    `Loaded ${rawTriangleCount.toLocaleString()} triangles from the ${source === "mock" ? "bundled sample" : "provider"} model.`,
  );

  const welded = weldVertices(raw);
  if (welded.merged > 0)
    log.push(`Merged ${welded.merged.toLocaleString()} duplicate vertices.`);
  if (welded.degenerate > 0)
    log.push(`Removed ${welded.degenerate} degenerate triangles.`);

  const main = keepMainBody(welded);
  if (main.removedPieces > 0) {
    log.push(
      `Removed ${main.removedPieces} floating piece${main.removedPieces === 1 ? "" : "s"} (${main.removedTriangles} triangles), keeping the largest body.`,
    );
  } else {
    log.push("No floating pieces found.");
  }

  let mesh: RawMesh = yUpToZUp(main);
  log.push(
    "Assumed the model is Y up (glTF convention) and rotated it to Z up.",
  );

  const winding = ensureOutwardWinding(mesh);
  mesh = winding.mesh;
  if (winding.flipped)
    log.push("The surface was inside out, so every face was flipped.");

  mesh = restOnBed(mesh);
  log.push("Centred the model and placed its lowest point on the print bed.");

  const usable = measurements.filter(
    (m) => m.appliesTo !== null && m.value > 0,
  );
  const chosen =
    usable.find((m) => m.id === scaleMeasurementId) ?? usable[0] ?? null;
  let scaledFrom: string | null = null;
  if (chosen) {
    const ext = rankedExtents(bounds(mesh.positions).dimensions);
    const current = ext[chosen.appliesTo!];
    if (current > 1e-9) {
      const target = toMm(chosen.value, chosen.unit);
      const factor = target / current;
      mesh = restOnBed(scaleUniform(mesh, factor));
      scaledFrom = chosen.id;
      log.push(
        `Scaled uniformly by ${factor.toFixed(4)} so the ${chosen.appliesTo} side is ${target.toFixed(2)} mm, from your measurement "${chosen.label || chosen.appliesTo}".`,
      );
    } else {
      log.push("Could not scale: the model has zero size on the chosen side.");
    }
  } else {
    log.push(
      "Not scaled: no measurement says which side of the part it describes. Sizes below are in model units, not real millimetres.",
    );
  }

  return {
    mesh: toMeshData(mesh),
    source,
    rawTriangleCount,
    processingLog: log,
    scaledFromMeasurementId: scaledFrom,
  };
}
