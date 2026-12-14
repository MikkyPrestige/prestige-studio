import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { ActionRig } from "../src/studio/actions.js";

// GRAVITY_CONVERGE, HELIX_SPIRAL and SHATTER_SCATTER used to show a handful of
// dark shapes with no outline, so most of the frame looked empty.

function at(id, u, t = u * 4) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 4, params: {} }, u, t, camera, null);
  rig.root.updateMatrixWorld(true);
  return rig;
}

// SHATTER_SCATTER and GRAVITY_CONVERGE squash the burst vertically (0.6) and lift it (0.5) so it clears the caption area.
const radial = (mesh) => Math.hypot(mesh.position.x, (mesh.position.y - 0.5) / 0.6, mesh.position.z);

const outlined = (mesh) => mesh.children.some((c) => c instanceof LineSegments2);

describe("GRAVITY_CONVERGE", () => {
  it("has a crowd of outlined shards", () => {
    const rig = at("GRAVITY_CONVERGE", 0.5);
    expect(rig.shards.length).toBeGreaterThanOrEqual(24);
    for (const s of rig.shards) expect(outlined(s.mesh)).toBe(true);
  });

  it("grows a bright core as the shards arrive", () => {
    const sizes = [0, 0.25, 0.5, 0.75, 1].map((u) => at("GRAVITY_CONVERGE", u).convergeCore.scale.x);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
    expect(sizes[0]).toBeLessThan(0.1);
    expect(sizes[4]).toBeCloseTo(1, 5);
  });
});

describe("SHATTER_SCATTER", () => {
  it("has a crowd of outlined shards", () => {
    const rig = at("SHATTER_SCATTER", 0.5);
    expect(rig.scatterShards.length).toBeGreaterThanOrEqual(28);
    for (const s of rig.scatterShards) expect(outlined(s.mesh)).toBe(true);
  });

  it("sends shards different distances, so the burst has depth", () => {
    const rig = at("SHATTER_SCATTER", 1);
    const dists = new Set(rig.scatterShards.map((s) => radial(s.mesh).toFixed(2)));
    expect(dists.size).toBeGreaterThanOrEqual(4);
    expect(Math.max(...dists)).toBeLessThanOrEqual(3.41);
  });

  it("starts as a tight cluster", () => {
    const rig = at("SHATTER_SCATTER", 0);
    for (const s of rig.scatterShards) expect(radial(s.mesh)).toBeLessThan(0.25);
  });
});

describe("HELIX_SPIRAL", () => {
  it("has two strands of outlined nodes, enough to read as a helix", () => {
    const rig = at("HELIX_SPIRAL", 0.5);
    expect(rig.helixNodes.length).toBeGreaterThanOrEqual(36);
    for (const n of rig.helixNodes) expect(outlined(n.mesh)).toBe(true);
    expect(rig.helixNodes.filter((n) => n.strand === 1).length).toBe(rig.helixNodes.filter((n) => n.strand === -1).length);
  });

  it("keeps every node on the stage vertically and within the helix radius", () => {
    for (const u of [0, 0.3, 0.7, 1]) {
      const rig = at("HELIX_SPIRAL", u);
      for (const { mesh } of rig.helixNodes) {
        expect(mesh.position.y).toBeGreaterThanOrEqual(-1.55 - 1e-9); // nothing in the caption area
        expect(mesh.position.y).toBeLessThanOrEqual(2.35 + 1e-9);
        expect(Math.hypot(mesh.position.x, mesh.position.z)).toBeCloseTo(0.95, 6);
      }
    }
  });

  it("spreads nodes along the whole height (last node reaches the top when risen)", () => {
    const ys = at("HELIX_SPIRAL", 0).helixNodes.map((n) => n.mesh.position.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(3);
  });

  it("spaces the nodes evenly up the height, with no clumps or gaps", () => {
    const ys = at("HELIX_SPIRAL", 0).helixNodes.map((n) => n.mesh.position.y).sort((a, b) => a - b);
    const gaps = ys.slice(1).map((y, k) => y - ys[k]);
    const mean = (ys.at(-1) - ys[0]) / gaps.length;
    for (const g of gaps) expect(g).toBeLessThan(mean * 2.5);
    expect(ys.length - new Set(ys.map((y) => y.toFixed(3))).size).toBe(0); // no two nodes on the same height
  });
});
