import type { MeshData } from "../geometry/types";
import { checkManifoldTopology } from "../verifier/verifierRules";

export interface RawMesh {
  positions: Float32Array;
  indices: Uint32Array;
}

/** Merges vertices closer than `tol` (by quantised position) and drops degenerate triangles. */
export function weldVertices(
  mesh: RawMesh,
  tol = 1e-5,
): RawMesh & { merged: number; degenerate: number } {
  const map = new Map<string, number>();
  const remap = new Uint32Array(mesh.positions.length / 3);
  const out: number[] = [];
  for (let i = 0; i < remap.length; i++) {
    const k = [0, 1, 2]
      .map((a) => Math.round(mesh.positions[i * 3 + a] / tol))
      .join(",");
    let id = map.get(k);
    if (id === undefined) {
      id = out.length / 3;
      map.set(k, id);
      out.push(
        mesh.positions[i * 3],
        mesh.positions[i * 3 + 1],
        mesh.positions[i * 3 + 2],
      );
    }
    remap[i] = id;
  }
  const idx: number[] = [];
  let degenerate = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = remap[mesh.indices[t]];
    const b = remap[mesh.indices[t + 1]];
    const c = remap[mesh.indices[t + 2]];
    if (a === b || b === c || a === c) {
      degenerate++;
      continue;
    }
    idx.push(a, b, c);
  }
  return {
    positions: new Float32Array(out),
    indices: new Uint32Array(idx),
    merged: remap.length - out.length / 3,
    degenerate,
  };
}

/** Connected components by shared vertices. Returns the component id of each triangle. */
export function triangleComponents(
  indices: Uint32Array,
  vertexCount: number,
): { ids: Int32Array; count: number } {
  const parent = new Int32Array(vertexCount).map((_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (let t = 0; t < indices.length; t += 3) {
    const a = find(indices[t]);
    for (let k = 1; k < 3; k++) {
      const b = find(indices[t + k]);
      if (a !== b) parent[b] = a;
    }
  }
  const rootToId = new Map<number, number>();
  const ids = new Int32Array(indices.length / 3);
  for (let t = 0; t < ids.length; t++) {
    const r = find(indices[t * 3]);
    let id = rootToId.get(r);
    if (id === undefined) {
      id = rootToId.size;
      rootToId.set(r, id);
    }
    ids[t] = id;
  }
  return { ids, count: rootToId.size };
}

/** Keeps the component with the most triangles and drops the rest. Reports what was removed. */
export function keepMainBody(
  mesh: RawMesh,
): RawMesh & { removedPieces: number; removedTriangles: number } {
  const vc = mesh.positions.length / 3;
  const { ids, count } = triangleComponents(mesh.indices, vc);
  if (count <= 1) return { ...mesh, removedPieces: 0, removedTriangles: 0 };
  const sizes = new Array<number>(count).fill(0);
  for (const id of ids) sizes[id]++;
  const main = sizes.indexOf(Math.max(...sizes));
  const keep: number[] = [];
  for (let t = 0; t < ids.length; t++) {
    if (ids[t] === main)
      keep.push(
        mesh.indices[t * 3],
        mesh.indices[t * 3 + 1],
        mesh.indices[t * 3 + 2],
      );
  }
  // Compact vertices
  const used = new Map<number, number>();
  const pos: number[] = [];
  const idx = keep.map((v) => {
    let id = used.get(v);
    if (id === undefined) {
      id = used.size;
      used.set(v, id);
      pos.push(
        mesh.positions[v * 3],
        mesh.positions[v * 3 + 1],
        mesh.positions[v * 3 + 2],
      );
    }
    return id;
  });
  return {
    positions: new Float32Array(pos),
    indices: new Uint32Array(idx),
    removedPieces: count - 1,
    removedTriangles: ids.length - keep.length / 3,
  };
}

/** glTF is Y up. The app works in Z up. (x, y, z) -> (x, -z, y). */
export function yUpToZUp(mesh: RawMesh): RawMesh {
  const p = new Float32Array(mesh.positions.length);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = mesh.positions[i];
    p[i + 1] = -mesh.positions[i + 2];
    p[i + 2] = mesh.positions[i + 1];
  }
  // The rotation is proper (det +1), so winding is preserved.
  return { positions: p, indices: mesh.indices };
}

export function bounds(positions: Float32Array) {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], positions[i + a]);
      max[a] = Math.max(max[a], positions[i + a]);
    }
  }
  return {
    min,
    max,
    dimensions: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as [
      number,
      number,
      number,
    ],
  };
}

/** Centres on XY and rests the lowest point on z = 0. */
export function restOnBed(mesh: RawMesh): RawMesh {
  const b = bounds(mesh.positions);
  const cx = (b.min[0] + b.max[0]) / 2;
  const cy = (b.min[1] + b.max[1]) / 2;
  const p = new Float32Array(mesh.positions.length);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = mesh.positions[i] - cx;
    p[i + 1] = mesh.positions[i + 1] - cy;
    p[i + 2] = mesh.positions[i + 2] - b.min[2];
  }
  return { positions: p, indices: mesh.indices };
}

export function scaleUniform(mesh: RawMesh, factor: number): RawMesh {
  const p = new Float32Array(mesh.positions.length);
  for (let i = 0; i < p.length; i++) p[i] = mesh.positions[i] * factor;
  return { positions: p, indices: mesh.indices };
}

/** Bounding-box side lengths sorted longest, middle, shortest. */
export function rankedExtents(dimensions: [number, number, number]): {
  longest: number;
  middle: number;
  shortest: number;
} {
  const [a, b, c] = [...dimensions].sort((x, y) => y - x);
  return { longest: a, middle: b, shortest: c };
}

/** Flips every triangle if the signed volume is negative (inside-out mesh). */
export function ensureOutwardWinding(mesh: RawMesh): {
  mesh: RawMesh;
  flipped: boolean;
} {
  let vol = 0;
  const p = mesh.positions;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = mesh.indices[t] * 3,
      b = mesh.indices[t + 1] * 3,
      c = mesh.indices[t + 2] * 3;
    vol +=
      (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) -
        p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) +
        p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) /
      6;
  }
  if (vol >= 0) return { mesh, flipped: false };
  const idx = new Uint32Array(mesh.indices);
  for (let t = 0; t < idx.length; t += 3) {
    const tmp = idx[t + 1];
    idx[t + 1] = idx[t + 2];
    idx[t + 2] = tmp;
  }
  return { mesh: { positions: mesh.positions, indices: idx }, flipped: true };
}

/** Builds MeshData: vertex normals, bounding box, volume and surface area. */
export function toMeshData(mesh: RawMesh): MeshData {
  const { positions: p, indices: idx } = mesh;
  const vc = p.length / 3;
  const normals = new Float32Array(vc * 3);
  let volume = 0;
  let area = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3,
      b = idx[t + 1] * 3,
      c = idx[t + 2] * 3;
    const e1x = p[b] - p[a],
      e1y = p[b + 1] - p[a + 1],
      e1z = p[b + 2] - p[a + 2];
    const e2x = p[c] - p[a],
      e2y = p[c + 1] - p[a + 1],
      e2z = p[c + 2] - p[a + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    area += Math.hypot(nx, ny, nz) / 2;
    volume +=
      (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) -
        p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) +
        p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) /
      6;
    for (const v of [a, b, c]) {
      normals[v] += nx;
      normals[v + 1] += ny;
      normals[v + 2] += nz;
    }
  }
  for (let i = 0; i < vc; i++) {
    const l =
      Math.hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) || 1;
    normals[i * 3] /= l;
    normals[i * 3 + 1] /= l;
    normals[i * 3 + 2] /= l;
  }
  return {
    positions: p,
    indices: idx,
    normals,
    triangleCount: idx.length / 3,
    vertexCount: vc,
    boundingBox: bounds(p),
    volumeMm3: Math.abs(volume),
    surfaceAreaMm2: area,
  };
}

export function isClosed(mesh: RawMesh): boolean {
  return checkManifoldTopology(mesh.indices, mesh.positions.length / 3)
    .isManifold;
}
