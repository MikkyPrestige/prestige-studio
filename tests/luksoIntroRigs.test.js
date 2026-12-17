import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The three rigs made for "LUKSO in 30 seconds": each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function mount(id, u, accent = "#FF2975", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

describe("BUILDING_BLOCKS", () => {
  it("the coin shows first, then the six blocks fall in one after another and settle", () => {
    const early = mount("BUILDING_BLOCKS", 0.1).rig;
    const mid = mount("BUILDING_BLOCKS", 0.4).rig;
    const done = mount("BUILDING_BLOCKS", 1).rig;
    expect(early.bbCoin.scale.x).toBeGreaterThan(0.5);
    early.bbBlocks.forEach((b) => expect(b.scale.x).toBeLessThan(0.01));
    expect(done.bbBlocks).toHaveLength(6);
    done.bbBlocks.forEach((b) => {
      expect(b.scale.x).toBeCloseTo(1, 5);
      expect(b.position.y).toBeCloseTo(b.userData.home.y, 5);
    });
    // block 0 has landed before block 5 has even started to fall
    expect(mid.bbBlocks[0].position.y).toBeCloseTo(mid.bbBlocks[0].userData.home.y, 1);
    expect(mid.bbBlocks[5].scale.x).toBeLessThan(0.01);
  });
  it("the coin never turns edge-on to the camera", () => {
    for (const t of [0, 0.4, 0.9, 1.7, 2.6, 3.4, 4.8]) {
      const { rig } = mount("BUILDING_BLOCKS", 1, "#FF2975", t);
      const faceNormal = new THREE.Vector3(0, 1, 0).applyEuler(rig.bbCoin.rotation); // a cylinder's face points along its local y
      expect(Math.abs(faceNormal.z), `t=${t}`).toBeGreaterThan(0.75);
    }
  });
  it("the coin stays on the left and the wall on the right", () => {
    const { rig } = mount("BUILDING_BLOCKS", 1);
    expect(rig.bbCoin.position.x).toBeLessThan(-0.7);
    rig.bbBlocks.forEach((b) => expect(b.position.x).toBeGreaterThan(-0.2));
  });
});

describe("CONTRACT_ACCOUNT", () => {
  it("the key comes first, then the contract box, then its lines of code, and the highlight runs last", () => {
    const at = (u) => mount("CONTRACT_ACCOUNT", u).rig;
    expect(at(0.1).caKey.scale.x).toBeGreaterThan(0.2);
    expect(at(0.1).caBox.scale.x).toBeLessThan(0.01);
    expect(at(0.35).caBox.scale.x).toBeGreaterThan(0.3);
    expect(at(0.35).caLines.every((l) => l.scale.x < 0.01)).toBe(true);
    expect(at(0.8).caLines.every((l) => l.scale.x > 0.99)).toBe(true);
    expect(at(0.5).caRun.visible).toBe(false);
    expect(at(1).caRun.visible).toBe(true);
  });
  it("the running highlight steps down the lines of code over time", () => {
    const y = (t) => mount("CONTRACT_ACCOUNT", 1, "#FF2975", t).rig.caRun.position.y;
    expect(new Set([0, 0.5, 1, 1.5, 2].map(y)).size).toBeGreaterThanOrEqual(4);
    for (const t of [0, 0.7, 1.4, 2.1, 2.8, 3.5]) expect(y(t)).toBeLessThanOrEqual(0.55 + 1e-6);
  });
});

describe("PROFILE_TRAVELS", () => {
  it("the profile mark shows in window 1, then window 2, then window 3, and stays in each", () => {
    const at = (u) => mount("PROFILE_TRAVELS", u).rig;
    expect(at(0.1).ptAvatars.every((a) => a.scale.x < 0.01)).toBe(true);
    expect(at(0.35).ptAvatars.map((a) => a.scale.x > 0.5)).toEqual([true, false, false]);
    expect(at(0.65).ptAvatars.map((a) => a.scale.x > 0.5)).toEqual([true, true, false]);
    expect(at(1).ptAvatars.every((a) => a.scale.x > 0.99)).toBe(true);
  });
  it("the mark in flight is only visible while it hops between windows, moving rightwards", () => {
    const hopX = (u) => { const r = mount("PROFILE_TRAVELS", u).rig; return r.ptHop.visible ? r.ptHop.position.x : null; };
    expect(hopX(0.1)).toBeNull();
    expect(hopX(1)).toBeNull();
    const xs = [0.38, 0.42, 0.46, 0.5].map(hopX).filter((x) => x !== null);
    expect(xs.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });
  it("the three windows are laid out differently", () => {
    const { rig } = mount("PROFILE_TRAVELS", 1);
    const sig = (w) => w.children.map((c) => { const g = c.geometry?.parameters; return g ? `${g.width?.toFixed(2)}x${g.height?.toFixed(2)}` : "edges"; }).join(",");
    expect(new Set(rig.ptWindows.map(sig)).size).toBe(3);
  });
});

describe("gold stays gold in the three LUKSO intro rigs", () => {
  it("every lit material stays at or under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of ["BUILDING_BLOCKS", "CONTRACT_ACCOUNT", "PROFILE_TRAVELS"]) {
      for (const [name, hex] of Object.entries(ACCENTS)) {
        for (const u of [0.25, 0.5, 0.8, 1]) {
          const { scene } = mount(id, u, hex);
          scene.traverse((o) => {
            for (let n = o; n; n = n.parent) if (!n.visible) return;
            if (o.isMesh && o.material?.isMeshBasicMaterial) expect(lum(o.material.color), `${id} ${name} u=${u}`).toBeLessThanOrEqual(TINT_CEILING + 1e-6);
          });
        }
      }
    }
  }, 60000);
});
