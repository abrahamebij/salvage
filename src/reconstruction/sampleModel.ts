import { writeGlb } from "../processing/glb";

/**
 * A bundled sample "provider output": an appliance-style knob with a blind shaft bore, plus one small
 * stray fragment, like a real generated mesh often has. Built in code, in arbitrary model units
 * (Y up, about 2 units across), so the app must clean it up and scale it from a user measurement.
 * It is NOT a reconstruction of the user's photos. The app labels it as a sample everywhere.
 */
export function buildSampleKnob(segments = 48): {
  positions: Float32Array;
  indices: Uint32Array;
} {
  // (radius, height) profile from the pole inside the bore up and around to the top pole.
  const profile: [number, number][] = [
    [0, 0.45],
    [0.2, 0.45],
    [0.2, 0],
    [1.0, 0],
    [1.0, 0.22],
    [0.84, 0.3],
    [0.84, 0.82],
    [0.76, 0.9],
    [0, 0.9],
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  const ring: number[][] = [];
  for (const [r, y] of profile) {
    if (r === 0) {
      ring.push([pos.length / 3]);
      pos.push(0, y, 0);
    } else {
      const ids: number[] = [];
      for (let j = 0; j < segments; j++) {
        const a = (j / segments) * Math.PI * 2;
        ids.push(pos.length / 3);
        pos.push(r * Math.cos(a), y, r * Math.sin(a));
      }
      ring.push(ids);
    }
  }
  for (let i = 0; i + 1 < profile.length; i++) {
    const A = ring[i],
      B = ring[i + 1];
    for (let j = 0; j < segments; j++) {
      const j2 = (j + 1) % segments;
      if (A.length === 1) idx.push(A[0], B[j2], B[j]);
      else if (B.length === 1) idx.push(A[j], A[j2], B[0]);
      else idx.push(A[j], A[j2], B[j2], A[j], B[j2], B[j]);
    }
  }
  // Stray fragment: a small octahedron floating beside the knob.
  const cx = 1.6,
    cy = 0.5,
    cz = 0.2,
    s = 0.06;
  const base = pos.length / 3;
  pos.push(
    cx + s,
    cy,
    cz,
    cx - s,
    cy,
    cz,
    cx,
    cy + s,
    cz,
    cx,
    cy - s,
    cz,
    cx,
    cy,
    cz + s,
    cx,
    cy,
    cz - s,
  );
  const o = (a: number, b: number, c: number) =>
    idx.push(base + a, base + b, base + c);
  o(0, 2, 4);
  o(2, 1, 4);
  o(1, 3, 4);
  o(3, 0, 4);
  o(2, 0, 5);
  o(1, 2, 5);
  o(3, 1, 5);
  o(0, 3, 5);
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

export function buildSampleGlb(): ArrayBuffer {
  const m = buildSampleKnob();
  return writeGlb(m.positions, m.indices);
}
