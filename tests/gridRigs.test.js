import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The rigs made for "The Grid": each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const GRID_RIGS = ["PROFILE_PAGE", "TILE_TYPES", "MINI_APP_FRAME", "GRID_KEY_POINTER", "SETDATA_GATE", "PRIVATE_TAB"];

function mount(id, u, accent = "#FF2975", end = 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end, params: {} }, u, u * end, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

describe("PROFILE_PAGE", () => {
  it("starts as a narrow card, widens into a header, then four tiles fill in under it", () => {
    const card = mount("PROFILE_PAGE", 0.05).rig;
    const page = mount("PROFILE_PAGE", 1).rig;
    expect(card.ppHead.scale.x).toBeLessThan(0.4);
    expect(card.ppHead.scale.y).toBeGreaterThan(3);
    expect(page.ppHead.scale.x).toBeCloseTo(1, 5);
    expect(page.ppHead.position.y).toBeGreaterThan(card.ppHead.position.y + 0.5);
    card.ppTiles.forEach((t) => expect(t.scale.x).toBeLessThan(0.01));
    page.ppTiles.forEach((t) => {
      expect(t.scale.x).toBeCloseTo(1, 5);
      expect(t.position.y).toBeLessThan(page.ppHead.position.y - 0.4); // under the header
    });
  });
});

describe("TILE_TYPES", () => {
  it("five tiles slide in from outside the frame to their places, one after another", () => {
    const early = mount("TILE_TYPES", 0).rig;
    const done = mount("TILE_TYPES", 1).rig;
    expect(early.ttTiles).toHaveLength(5);
    early.ttTiles.forEach((t) => expect(Math.abs(t.position.x)).toBeGreaterThan(3));
    done.ttTiles.forEach((t) => {
      expect(t.position.x).toBeCloseTo(t.userData.slot.x, 5);
      expect(t.position.y).toBeCloseTo(t.userData.slot.y, 5);
    });
    // No tile passes through the caption area on its way in: they all travel sideways.
    for (const u of [0.1, 0.3, 0.5, 0.7]) mount("TILE_TYPES", u).rig.ttTiles.forEach((t) => expect(t.position.y, `u=${u}`).toBeGreaterThanOrEqual(-0.01));
    const mid = mount("TILE_TYPES", 0.3).rig;
    expect(mid.ttTiles[0].position.x).toBeGreaterThan(early.ttTiles[0].position.x);
    expect(mid.ttTiles[4].position.x).toBeGreaterThan(done.ttTiles[4].position.x + 1); // the last one is still on its way
  });
  it("the five tiles are drawn differently from each other", () => {
    const { rig } = mount("TILE_TYPES", 1);
    const signature = (tile) => tile.children.map((c) => c.geometry.type).join(",");
    expect(new Set(rig.ttTiles.map(signature)).size).toBe(5);
  });
});

describe("MINI_APP_FRAME", () => {
  it("the app window settles inside the tile border, and its content only moves after that", () => {
    const early = mount("MINI_APP_FRAME", 0.02).rig;
    const set = mount("MINI_APP_FRAME", 0.5).rig;
    expect(early.maWindow.scale.x).toBeLessThan(0.4);
    expect(set.maWindow.scale.x).toBeCloseTo(1, 5);
    early.maBars.forEach((b) => expect(b.scale.y).toBeLessThan(0.01));
    expect(set.maBars.some((b) => b.scale.y > 0.1)).toBe(true);
    // bars stay inside the window: the window is 1.25 tall, so local y within +-0.625
    for (const u of [0.4, 0.6, 0.9]) {
      for (const t of [0, 0.7, 1.9, 3.3]) {
        const scene = new THREE.Scene();
        const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
        const cam = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
        rig.applyCue({ action: "MINI_APP_FRAME", start: 0, end: 5, params: {} }, u, t, cam, null);
        for (const b of rig.maBars) {
          expect(b.position.y - b.scale.y / 2).toBeGreaterThanOrEqual(-0.625 - 1e-6);
          expect(b.position.y + b.scale.y / 2).toBeLessThanOrEqual(0.5 + 1e-6); // below the title bar
        }
      }
    }
  });
});

describe("GRID_KEY_POINTER", () => {
  it("the key, then the pointer, then the tag, then the pointer and the file appear in that order", () => {
    const at = (u) => mount("GRID_KEY_POINTER", u).rig;
    expect(at(0.1).gkArrow1.scale.x).toBeLessThan(0.01);
    expect(at(0.3).gkKey.scale.x).toBeGreaterThan(0.5);
    expect(at(0.3).gkTag.scale.x).toBeLessThan(0.01);
    expect(at(0.45).gkArrow1.scale.x).toBeCloseTo(1, 5);
    expect(at(0.45).gkTag.scale.x).toBeGreaterThan(0.5);
    expect(at(0.45).gkFile.scale.x).toBeLessThan(0.01);
    expect(at(0.6).gkArrow2.scale.x).toBeGreaterThan(0.1);
    expect(at(1).gkFile.scale.x).toBeCloseTo(1, 5);
    expect(at(0.5).gkPacket.visible).toBe(false);
    expect(at(1).gkPacket.visible).toBe(true);
  });
  it("the chain runs left to right and nothing reaches the frame edge", () => {
    const { rig } = mount("GRID_KEY_POINTER", 1);
    expect(rig.gkKey.position.x).toBeLessThan(rig.gkTag.position.x);
    expect(rig.gkTag.position.x).toBeLessThan(rig.gkFile.position.x);
    expect(rig.gkFile.position.x + 0.375).toBeLessThan(1.7);
    expect(rig.gkKey.position.x - 0.4).toBeGreaterThan(-1.7);
  });
});

describe("SETDATA_GATE", () => {
  it("the key with the permission gets through and the tile is rewritten; the key without it is turned back", () => {
    const at = (u) => mount("SETDATA_GATE", u).rig;
    const gateX = at(0).sdFrame.position.x;
    expect(at(0.1).sdKeyA.position.x).toBeLessThan(gateX);
    expect(at(0.7).sdKeyA.position.x).toBeGreaterThan(gateX + 0.2); // A is past the gate
    expect(at(0.3).sdDoorA.position.y).toBeGreaterThan(at(0).sdDoorA.position.y); // its door lifts
    expect(at(0.6).sdTiles[0].userData.mark.scale.x).toBeGreaterThan(1.2); // the tile is rewritten
    expect(at(0.1).sdTiles[0].userData.mark.scale.x).toBeCloseTo(1, 5);
    for (const u of [0.6, 0.75, 0.82, 0.9, 1]) expect(at(u).sdKeyB.position.x, `u=${u}`).toBeLessThan(gateX); // B never passes
    expect(at(0.8).sdKeyB.position.x).toBeGreaterThan(at(0.99).sdKeyB.position.x); // and goes back
    expect(at(0.9).sdDoorB.position.y).toBe(at(0).sdDoorB.position.y); // its door never opens
  });
  it("the eye keeps looking across the grid", () => {
    const a = mount("SETDATA_GATE", 0.5, "#FF2975", 5).rig.sdPupil.position.x;
    const b = mount("SETDATA_GATE", 0.9, "#FF2975", 5).rig.sdPupil.position.x;
    expect(a).not.toBeCloseTo(b, 3);
  });
});

describe("PRIVATE_TAB", () => {
  it("the lock covers the app view first, then the eye opens over the open data", () => {
    const at = (u) => mount("PRIVATE_TAB", u).rig;
    expect(at(0.05).ptVeil.scale.x).toBeLessThan(0.01);
    expect(at(0.5).ptVeil.scale.x).toBeCloseTo(1, 5);
    expect(at(0.3).ptEye.scale.y).toBeLessThan(0.01);
    expect(at(0.9).ptEye.scale.y).toBeCloseTo(1, 5);
    // the lock is on the left panel only; the data panel on the right is never covered
    const { rig } = mount("PRIVATE_TAB", 1);
    expect(rig.ptVeil.position.x).toBeLessThan(0);
    expect(rig.ptEye.position.x).toBeGreaterThan(0);
  });
});

describe("gold stays gold in the Grid rigs", () => {
  it("every lit material stays at or under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of GRID_RIGS) {
      for (const [name, hex] of Object.entries(ACCENTS)) {
        for (const u of [0.25, 0.5, 0.8]) {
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
