export interface BoundingBox {
  min: [number, number, number];
  max: [number, number, number];
  dimensions: [number, number, number];
}

/** An indexed triangle mesh in millimetres, Z up. */
export interface MeshData {
  positions: Float32Array;
  indices: Uint32Array;
  normals: Float32Array;
  triangleCount: number;
  vertexCount: number;
  boundingBox: BoundingBox;
  volumeMm3: number;
  surfaceAreaMm2: number;
}
