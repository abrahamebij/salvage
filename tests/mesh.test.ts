import { test } from "node:test";
import assert from "node:assert/strict";
import { geometryToBinaryStl, generateStlFilename } from "../src/geometry";
import {
  rayHits,
  solidSegments,
  pointInside,
  findOverhangClusters,
  checkManifoldTopology,
} from "../src/verifier";
import { cubeMesh } from "./helpers";

test("topology: a closed cube is manifold", () => {
  const m = cubeMesh();
  assert.equal(
    checkManifoldTopology(m.indices, m.vertexCount).isManifold,
    true,
  );
});

test("topology: a cube with a missing triangle is not manifold", () => {
  const m = cubeMesh();
  const r = checkManifoldTopology(m.indices.slice(3), m.vertexCount);
  assert.equal(r.isManifold, false);
  assert.ok(r.boundaryEdges > 0);
});

test("ray casting measures the cube", () => {
  const m = cubeMesh(10);
  const hits = rayHits(m, [5, 5, -3], [0, 0, 1]);
  assert.equal(hits.length, 2);
  const [seg] = solidSegments(hits);
  assert.ok(Math.abs(seg[1] - seg[0] - 10) < 1e-3);
});

test("point containment", () => {
  const m = cubeMesh(10);
  assert.equal(pointInside(m, [5, 5, 5]), true);
  assert.equal(pointInside(m, [15, 5, 5]), false);
});

test("overhang: a cube resting on the bed has no overhang clusters", () => {
  const m = cubeMesh(10);
  assert.equal(findOverhangClusters(m, 0).length, 0);
});

test("overhang: a raised downward-facing face is found with its span", () => {
  const m = cubeMesh(10);
  // Treat the bed as 5 mm below the cube: its underside is now an unsupported 10 mm face
  const clusters = findOverhangClusters(m, -5);
  assert.equal(clusters.length, 1);
  assert.ok(Math.abs(clusters[0].spanMm - 10) < 1e-6);
  assert.ok(Math.abs(clusters[0].areaMm2 - 100) < 1e-6);
});

test("STL: binary layout is header, count, then 50 bytes per triangle", () => {
  const m = cubeMesh();
  const bytes = geometryToBinaryStl(m, "test");
  assert.equal(bytes.length, 84 + 12 * 50);
  assert.equal(new DataView(bytes.buffer).getUint32(80, true), 12);
});

test("STL: filename states override and never claims 'verified'", () => {
  const ok = generateStlFilename("My Part!", [10.2, 20.4, 30.6], false);
  const forced = generateStlFilename("My Part!", [10.2, 20.4, 30.6], true);
  assert.match(ok, /^salvage_my-part_10x20x31mm_\d{8}_geometry-checked\.stl$/);
  assert.match(forced, /_OVERRIDE\.stl$/);
  assert.ok(!/verified/i.test(ok));
});
