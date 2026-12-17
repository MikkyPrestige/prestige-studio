import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The three rigs made for "Gasless explained": each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function mount(id, u, accent = "#FF2975", end = 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end, params: {} }, u, u * end, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

describe("SINGLE_KEY_VAULT", () => {
  it("the key goes into the vault, snaps in two, and what the vault held falls away", () => {
    const early = mount("SINGLE_KEY_VAULT", 0.05).rig;
    const held = mount("SINGLE_KEY_VAULT", 0.5).rig;
    const late = mount("SINGLE_KEY_VAULT", 1).rig;
    expect(held.skKey.position.x).toBeGreaterThan(early.skKey.position.x); // it moved in
    expect(held.skHalfA.position.distanceTo(held.skHalfB.position)).toBeCloseTo(0, 5); // still one key
    expect(late.skHalfA.position.distanceTo(late.skHalfB.position)).toBeGreaterThan(0.8); // snapped
    for (const { cube } of held.skLoot) expect(cube.scale.x).toBeCloseTo(1, 5);
    for (const { cube } of late.skLoot) {
      expect(cube.scale.x).toBeLessThan(0.5);
      expect(cube.position.y).toBeLessThan(held.skLoot[0].cube.position.y - 0.7);
    }
  });
});

describe("GAS_SPONSOR", () => {
  it("the tank drains while the seal on your side stays the same size and place", () => {
    const a = mount("GAS_SPONSOR", 0).rig;
    const b = mount("GAS_SPONSOR", 1).rig;
    expect(b.gsFill.scale.y).toBeLessThan(a.gsFill.scale.y * 0.4);
    expect(b.gsFill.scale.y).toBeGreaterThan(0.1); // not empty: it is the sponsor's tank, not a failure
    expect(b.gsSeal.position.toArray()).toEqual(a.gsSeal.position.toArray());
    expect(b.gsSeal.scale.x).toBe(a.gsSeal.scale.x);
  });
  it("the fill stays inside the tank outline", () => {
    for (const u of [0, 0.3, 0.6, 1]) {
      const { rig } = mount("GAS_SPONSOR", u);
      const bottom = rig.gsFill.position.y - (rig.gsFill.scale.y * 1.3) / 2;
      expect(bottom, `u=${u}`).toBeGreaterThanOrEqual(-1.2 - 1e-6);
    }
  });
});

describe("GAS_ALLOWANCE", () => {
  const litCells = (rig) => rig.gaCells.filter((c) => c.material !== rig.obsidianMat).length;
  it("the sponsor's cover runs down to nothing, top cells last, and then the send is blocked", () => {
    const counts = [0, 0.3, 0.5, 0.7, 0.9].map((u) => litCells(mount("GAS_ALLOWANCE", u).rig));
    expect(counts[0]).toBe(6);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThanOrEqual(counts[i - 1]);
    expect(counts.at(-1)).toBe(0);
    const mid = mount("GAS_ALLOWANCE", 0.5).rig;
    mid.gaCells.forEach((c, i, all) => {
      if (c.material === mid.obsidianMat) expect(all.slice(i).every((x) => x.material === mid.obsidianMat), "dark cells are the bottom ones").toBe(true);
    });
    expect(mount("GAS_ALLOWANCE", 0.2).rig.gaBlock.visible).toBe(false);
    expect(mount("GAS_ALLOWANCE", 0.95).rig.gaBlock.visible).toBe(true);
  });
});

describe("gold stays gold in the three Gasless rigs", () => {
  it("every lit material stays at or under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of ["SINGLE_KEY_VAULT", "GAS_SPONSOR", "GAS_ALLOWANCE"]) {
      for (const [name, hex] of Object.entries(ACCENTS)) {
        const { scene } = mount(id, 0.4, hex);
        scene.traverse((o) => {
          for (let n = o; n; n = n.parent) if (!n.visible) return; // only what is on screen
          if (o.isMesh && o.material?.isMeshBasicMaterial) expect(lum(o.material.color), `${id} ${name}`).toBeLessThanOrEqual(TINT_CEILING + 1e-6);
        });
      }
    }
  }, 60000);
});
