import type { MeshData } from "../src/geometry";

/** A 10 mm cube as a closed, outward-facing indexed triangle mesh (12 triangles, 8 vertices). */
export function cubeMesh(size = 10): MeshData {
  const s = size;
  const positions = new Float32Array([
    0,
    0,
    0,
    s,
    0,
    0,
    s,
    s,
    0,
    0,
    s,
    0,
    0,
    0,
    s,
    s,
    0,
    s,
    s,
    s,
    s,
    0,
    s,
    s,
  ]);
  const indices = new Uint32Array([
    0,
    2,
    1,
    0,
    3,
    2, // bottom
    4,
    5,
    6,
    4,
    6,
    7, // top
    0,
    1,
    5,
    0,
    5,
    4, // front
    1,
    2,
    6,
    1,
    6,
    5, // right
    2,
    3,
    7,
    2,
    7,
    6, // back
    3,
    0,
    4,
    3,
    4,
    7, // left
  ]);
  return {
    positions,
    indices,
    normals: new Float32Array(24),
    triangleCount: 12,
    vertexCount: 8,
    boundingBox: { min: [0, 0, 0], max: [s, s, s], dimensions: [s, s, s] },
    volumeMm3: s * s * s,
    surfaceAreaMm2: 6 * s * s,
  };
}
