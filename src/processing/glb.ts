import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { RawMesh } from "./meshOps";

/** Reads a GLB, applies every node transform and merges all meshes into one raw triangle soup. */
export async function parseGlb(buffer: ArrayBuffer): Promise<RawMesh> {
  const loader = new GLTFLoader();
  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) =>
    loader.parse(
      buffer,
      "",
      (g) => resolve(g as unknown as { scene: THREE.Group }),
      reject,
    ),
  );
  gltf.scene.updateMatrixWorld(true);
  const pos: number[] = [];
  const idx: number[] = [];
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry as THREE.BufferGeometry;
    const attr = g.getAttribute("position");
    if (!attr) return;
    const base = pos.length / 3;
    const v = new THREE.Vector3();
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i).applyMatrix4(mesh.matrixWorld);
      pos.push(v.x, v.y, v.z);
    }
    const index = g.getIndex();
    if (index)
      for (let i = 0; i < index.count; i++) idx.push(base + index.getX(i));
    else for (let i = 0; i < attr.count; i++) idx.push(base + i);
  });
  if (idx.length === 0)
    throw new Error("The reconstruction file contains no mesh.");
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

/** Writes a minimal binary glTF 2.0 file (one mesh, positions and indices). Positions are in glTF units (metres, Y up). */
export function writeGlb(
  positions: Float32Array,
  indices: Uint32Array,
): ArrayBuffer {
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], positions[i + a]);
      max[a] = Math.max(max[a], positions[i + a]);
    }
  }
  const posBytes = positions.byteLength;
  const idxBytes = indices.byteLength;
  const json = {
    asset: { version: "2.0", generator: "Salvage" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0 }, indices: 1, mode: 4 }] },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: positions.length / 3,
        type: "VEC3",
        min,
        max,
      },
      {
        bufferView: 1,
        componentType: 5125,
        count: indices.length,
        type: "SCALAR",
      },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes, byteLength: idxBytes, target: 34963 },
    ],
    buffers: [{ byteLength: posBytes + idxBytes }],
  };
  let jsonText = JSON.stringify(json);
  while (jsonText.length % 4 !== 0) jsonText += " ";
  const jsonBytes = new TextEncoder().encode(jsonText);
  const binLen = posBytes + idxBytes;
  const total = 12 + 8 + jsonBytes.length + 8 + binLen;
  const out = new ArrayBuffer(total);
  const dv = new DataView(out);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonBytes.length, true);
  dv.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(out, 20, jsonBytes.length).set(jsonBytes);
  const binHeader = 20 + jsonBytes.length;
  dv.setUint32(binHeader, binLen, true);
  dv.setUint32(binHeader + 4, 0x004e4942, true);
  new Uint8Array(out, binHeader + 8, posBytes).set(
    new Uint8Array(positions.buffer, positions.byteOffset, posBytes),
  );
  new Uint8Array(out, binHeader + 8 + posBytes, idxBytes).set(
    new Uint8Array(indices.buffer, indices.byteOffset, idxBytes),
  );
  return out;
}

/** App mesh (mm, Z up) to a GLB in metres, Y up: (x, y, z) -> (x, z, -y) / 1000. */
export function meshToExportGlb(mesh: {
  positions: Float32Array;
  indices: Uint32Array;
}): ArrayBuffer {
  const p = new Float32Array(mesh.positions.length);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = mesh.positions[i] / 1000;
    p[i + 1] = mesh.positions[i + 2] / 1000;
    p[i + 2] = -mesh.positions[i + 1] / 1000;
  }
  return writeGlb(p, mesh.indices);
}

export function downloadBytes(
  bytes: ArrayBuffer | Uint8Array,
  filename: string,
  mime: string,
): void {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
