import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { ActionRig } from "../src/studio/actions.js";
import { SOLID_LIT, tintScale } from "../src/studio/stage-constants.js";

// The eleven motion rigs that no built-in template uses. They were made calmer for the Closing Bell lyric video:
// gold must stay gold (not cream-white), and nothing may fall into the caption area at the bottom of the frame.
const FREE = [
  "WAVEFORM_PULSE", "GRID_RIPPLE", "NODE_IGNITE", "SIGNAL_ARC", "HELIX_SPIRAL", "GRAVITY_CONVERGE",
  "PRISM_SPLIT", "SHATTER_SCATTER", "PENDULUM_SWING", "ORBITAL_ATOM", "VAULT_LOCK",
];
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function mount(id, t, end, accent = "#D4AF37") {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end, params: {} }, t / end, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

// One rig, many moments: building a rig is the slow part, so tests that sweep a cue reuse it.
function sweep(id, end, steps, accent = "#D4AF37") {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  const boxes = [];
  for (let k = 0; k <= steps; k++) {
    const t = (end * k) / steps;
    rig.applyCue({ action: id, start: 0, end, params: {} }, t / end, t, camera, null);
    scene.updateMatrixWorld(true);
    boxes.push(extent(scene));
  }
  return boxes;
}

function extent(scene) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  scene.traverseVisible((o) => {
    if (!o.isMesh || o instanceof LineSegments2) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
  });
  return box;
}

// Bloom starts at a brightness of about 0.82; a filled shape above it burns out to cream-white.
const BLOOM = 0.85;

describe("free motion rigs: caption area and frame", () => {
  it("none of them reaches the caption area (below y = -1.95), whatever the cue length", () => {
    for (const id of FREE) {
      for (const end of [2.24, 4.48, 18]) {
        sweep(id, end, 10).forEach((box, k) => expect(box.min.y, `${id} at ${k}/10 of ${end}s`).toBeGreaterThan(-1.95));
      }
    }
  }, 60000);
  it("the grid and the pendulums stay inside the frame sideways (the frame is about 1.9 each side)", () => {
    for (const id of ["GRID_RIPPLE", "PENDULUM_SWING"]) {
      for (const end of [2.24, 4.48, 18]) {
        sweep(id, end, 20).forEach((box, k) => expect(Math.max(-box.min.x, box.max.x), `${id} at ${k}/20 of ${end}s`).toBeLessThan(1.72));
      }
    }
  });
});

describe("free motion rigs: gold stays gold", () => {
  const filled = (scene) => {
    const mats = new Set();
    scene.traverseVisible((o) => {
      if (o.isMesh && !(o instanceof LineSegments2) && o.material?.isMeshBasicMaterial) mats.add(o.material);
    });
    return [...mats];
  };
  it("big lit shapes in HELIX_SPIRAL, GRAVITY_CONVERGE, SHATTER_SCATTER, PENDULUM_SWING and the GRID_RIPPLE caps stay under the bloom threshold", () => {
    for (const id of ["HELIX_SPIRAL", "GRAVITY_CONVERGE", "SHATTER_SCATTER", "PENDULUM_SWING", "GRID_RIPPLE"]) {
      for (const [name, hex] of Object.entries(ACCENTS)) {
        const { scene } = mount(id, 1.1, 2.24, hex);
        const mats = filled(scene);
        expect(mats.length, `${id} has a lit material`).toBeGreaterThan(0);
        for (const m of mats) expect(lum(m.color), `${id} ${name}`).toBeLessThan(BLOOM);
      }
    }
  });
  it("the ORBITAL_ATOM core is calm and follows a new accent", () => {
    for (const [name, hex] of Object.entries(ACCENTS)) {
      const { rig } = mount("ORBITAL_ATOM", 1, 4, hex);
      expect(lum(rig.atomCoreMat.color), name).toBeLessThan(BLOOM);
    }
    const { rig } = mount("ORBITAL_ATOM", 1, 4, "#FF2975");
    rig.setAccentColor(new THREE.Color("#3DD6F5"));
    const want = new THREE.Color("#3DD6F5").multiplyScalar(SOLID_LIT * tintScale(new THREE.Color("#3DD6F5")));
    expect(rig.atomCoreMat.color.r).toBeCloseTo(want.r, 5);
    expect(rig.atomCoreMat.color.b).toBeCloseTo(want.b, 5);
  });
  it("NODE_IGNITE at its brightest stays under the bloom threshold", () => {
    for (const [name, hex] of Object.entries(ACCENTS)) {
      const { rig } = mount("NODE_IGNITE", 4, 4, hex);
      const mat = rig.nodeItems[0].mat;
      expect(lum(mat.emissive) * mat.emissiveIntensity, name).toBeLessThan(BLOOM);
      expect(mat.emissiveIntensity).toBeGreaterThan(0.5); // still clearly lit
    }
  });
  it("the VAULT_LOCK ring is a thin glow: bright, but not the full 2.4x", () => {
    const { rig } = mount("VAULT_LOCK", 1, 4);
    const full = new THREE.Color("#D4AF37").multiplyScalar(2.4);
    expect(rig.vaultRingOuter.material.color.r).toBeLessThan(full.r);
    expect(rig.vaultRingOuter.material).not.toBe(rig.glowMat);
  });
});
