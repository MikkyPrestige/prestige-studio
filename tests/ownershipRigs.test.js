import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The "transferring ownership" rigs (LSP14): each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const OWNERSHIP_RIGS = ["ONE_STEP_LOSS", "PENDING_OWNER", "ACCEPT_SWITCH", "NEVER_ACCEPTS", "TRANSFER_NOTICE", "RENOUNCE_TWO_STEP"];
const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);

function mount(id, u, accent = "#FF2975", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}
const us = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
// One rig, stepped through many moments: building a fresh rig per sample is too slow for a hundred samples.
function sweep(id) {
  const { rig } = mount(id, 0.5);
  return (u) => {
    rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, u * 5, camera, null);
    return rig;
  };
}

describe("ONE_STEP_LOSS", () => {
  it("the crown makes one move, owner to lost address, and never goes back or stops half-way", () => {
    let last = -9;
    const at = sweep("ONE_STEP_LOSS");
    for (const u of us(100)) {
      const x = at(u).oslCrown.position.x;
      expect(x, `u ${u}`).toBeGreaterThanOrEqual(last - 1e-9);
      last = x;
    }
    const start = mount("ONE_STEP_LOSS", 0.3).rig;
    expect(start.oslCrown.position.x).toBeCloseTo(start.oslOwner.position.x, 6);
    const end = mount("ONE_STEP_LOSS", 0.7).rig;
    expect(end.oslCrown.position.x).toBeCloseTo(end.oslLost.position.x, 6);
  });
  it("the owner is on the left and the lost address on the right", () => {
    const rig = mount("ONE_STEP_LOSS", 0.9).rig;
    expect(rig.oslOwner.position.x).toBeLessThan(rig.oslLost.position.x);
  });
  it("the address looks alive until the crown lands, then goes dim and cracks", () => {
    const before = mount("ONE_STEP_LOSS", 0.55).rig;
    expect(before.oslLost.children[1].visible).toBe(true);
    expect(before.oslLostDim.visible).toBe(false);
    expect(before.oslCrack.scale.x).toBeLessThan(0.01);
    const after = mount("ONE_STEP_LOSS", 0.95).rig;
    expect(after.oslLost.children[1].visible).toBe(false);
    expect(after.oslLostDim.visible).toBe(true);
    expect(after.oslCrack.scale.x).toBeGreaterThan(0.9);
  });
  it("the crack comes only after the crown has landed", () => {
    expect(mount("ONE_STEP_LOSS", 0.64).rig.oslCrack.scale.x).toBeLessThan(0.01);
  });
});

describe("PENDING_OWNER", () => {
  it("the crown stays on the owner the whole time", () => {
    const x0 = mount("PENDING_OWNER", 0.3).rig.pndCrown.position.x;
    for (const u of [0.3, 0.5, 0.7, 0.95]) {
      const rig = mount("PENDING_OWNER", u).rig;
      expect(rig.pndCrown.position.x, `u ${u}`).toBeCloseTo(x0, 6);
      expect(rig.pndCrown.scale.x, `u ${u}`).toBeGreaterThan(0.9);
    }
    expect(x0).toBeCloseTo(mount("PENDING_OWNER", 0.3).rig.pndOwner.position.x, 6);
  });
  it("the new address gets only an outline crown, and only after the packet has arrived", () => {
    const flight = mount("PENDING_OWNER", 0.4).rig;
    expect(flight.pndPacket.visible).toBe(true);
    expect(flight.pndGhost.scale.x).toBeLessThan(0.01);
    const done = mount("PENDING_OWNER", 0.62).rig;
    expect(done.pndPacket.visible).toBe(false);
    expect(done.pndGhost.scale.x).toBeGreaterThan(0.9);
    expect(done.pndGhost.position.x).toBeCloseTo(done.pndNew.position.x, 6);
    // An outline: its parts are not the solid shapes the real crown is made of.
    expect(done.pndGhost.children[1].geometry.type).not.toBe(done.pndCrown.children[1].geometry.type);
  });
  it("the pending ring comes last", () => {
    expect(mount("PENDING_OWNER", 0.6).rig.pndRing.scale.x).toBeLessThan(0.01);
    expect(mount("PENDING_OWNER", 0.95).rig.pndRing.scale.x).toBeGreaterThan(0.9);
  });
});

describe("ACCEPT_SWITCH", () => {
  const LEVER = 0.55;
  it("until the pending owner's call reaches the lever nothing changes", () => {
    for (const u of [0.3, 0.4, 0.47]) {
      const rig = mount("ACCEPT_SWITCH", u).rig;
      expect(rig.acsCrown.position.x, `u ${u}`).toBeCloseTo(rig.acsOld.position.x, 6);
      expect(rig.acsArm.rotation.z, `u ${u}`).toBeCloseTo(LEVER, 6);
    }
    expect(mount("ACCEPT_SWITCH", 0.4).rig.acsCall.visible).toBe(true);
    expect(mount("ACCEPT_SWITCH", 0.3).rig.acsCall.visible).toBe(false);
    expect(mount("ACCEPT_SWITCH", 0.55).rig.acsCall.visible).toBe(false);
  });
  it("the lever flips before the crown moves", () => {
    const mid = mount("ACCEPT_SWITCH", 0.55).rig;
    expect(Math.abs(mid.acsArm.rotation.z)).toBeLessThan(LEVER);
    expect(mid.acsCrown.position.x).toBeCloseTo(mid.acsOld.position.x, 6);
    const flipped = mount("ACCEPT_SWITCH", 0.61).rig;
    expect(flipped.acsArm.rotation.z).toBeCloseTo(-LEVER, 6);
    expect(flipped.acsCrown.position.x).toBeCloseTo(flipped.acsOld.position.x, 3);
  });
  it("the crown only leaves the old owner once the lever has fully flipped, and moves one way", () => {
    let last = -9;
    const at = sweep("ACCEPT_SWITCH");
    for (const u of us(100)) {
      const rig = at(u);
      expect(rig.acsCrown.position.x, `u ${u}`).toBeGreaterThanOrEqual(last - 1e-9);
      last = rig.acsCrown.position.x;
      if (rig.acsCrown.position.x > rig.acsOld.position.x + 0.02) expect(rig.acsArm.rotation.z, `u ${u}`).toBeCloseTo(-LEVER, 6);
    }
    const end = mount("ACCEPT_SWITCH", 0.95).rig;
    expect(end.acsCrown.position.x).toBeCloseTo(end.acsPending.position.x, 6);
    expect(end.acsGhost.scale.x).toBeLessThan(0.01);
  });
  it("the old owner is on the left and the pending owner on the right", () => {
    const rig = mount("ACCEPT_SWITCH", 0.9).rig;
    expect(rig.acsOld.position.x).toBeLessThan(rig.acsPending.position.x);
  });
});

describe("NEVER_ACCEPTS", () => {
  it("the crown never leaves the owner, however long the clock runs", () => {
    const at = sweep("NEVER_ACCEPTS");
    const x0 = at(0.5).nacOwner.position.x;
    for (const u of [0.3, 0.6, 0.9, 1]) {
      for (const t of [0, 1.3, 2.9, 6]) {
        const rig = mount("NEVER_ACCEPTS", u, "#FF2975", t).rig;
        expect(rig.nacCrown.position.x, `u ${u} t ${t}`).toBeCloseTo(x0, 6);
        expect(rig.nacGhost.position.x, `u ${u} t ${t}`).toBeCloseTo(rig.nacPending.position.x, 6);
      }
    }
  });
  it("the pending block stays dark next to the owner's lit core", () => {
    const rig = mount("NEVER_ACCEPTS", 0.9).rig;
    expect(lum(rig.nacPending.children[1].material.color)).toBeLessThan(0.6 * lum(rig.nacOwner.children[1].material.color));
  });
  it("time passes: the clock hand goes round, and only once the clock is in", () => {
    const a = mount("NEVER_ACCEPTS", 0.9, "#FF2975", 1).rig.nacHand.rotation.z;
    const b = mount("NEVER_ACCEPTS", 0.9, "#FF2975", 2).rig.nacHand.rotation.z;
    expect(Math.abs(a - b)).toBeGreaterThan(0.5);
    expect(mount("NEVER_ACCEPTS", 0.3).rig.nacClock.scale.x).toBeLessThan(0.01);
    expect(mount("NEVER_ACCEPTS", 0.6).rig.nacClock.scale.x).toBeGreaterThan(0.9);
  });
  it("the owner is on the left and the pending address on the right", () => {
    const rig = mount("NEVER_ACCEPTS", 0.9).rig;
    expect(rig.nacOwner.position.x).toBeLessThan(rig.nacPending.position.x);
  });
});

describe("TRANSFER_NOTICE", () => {
  it("the packet runs from the owner to the contract, one way, and only between its start and arrival", () => {
    let last = -9;
    const at = sweep("TRANSFER_NOTICE");
    let seen = 0;
    for (const u of us(100)) {
      const rig = at(u);
      if (!rig.tnoPacket.visible) continue;
      seen++;
      expect(rig.tnoPacket.position.x).toBeGreaterThanOrEqual(last - 1e-9);
      last = rig.tnoPacket.position.x;
    }
    expect(seen).toBeGreaterThan(10);
    expect(last).toBeGreaterThan(0);
    expect(mount("TRANSFER_NOTICE", 0.25).rig.tnoPacket.visible).toBe(false);
    expect(mount("TRANSFER_NOTICE", 0.55).rig.tnoPacket.visible).toBe(false);
  });
  it("the contract's socket swells after the packet arrives, and the mark lights last", () => {
    const before = mount("TRANSFER_NOTICE", 0.4).rig.tnoSocket.scale.x;
    const arrive = mount("TRANSFER_NOTICE", 0.56).rig.tnoSocket.scale.x;
    expect(arrive).toBeGreaterThan(before * 1.15);
    expect(mount("TRANSFER_NOTICE", 0.5).rig.tnoMark.scale.x).toBeLessThan(0.01);
    expect(mount("TRANSFER_NOTICE", 0.95).rig.tnoMark.scale.x).toBeGreaterThan(0.9);
  });
  it("the contract looks different from the owner and sits on the right", () => {
    const rig = mount("TRANSFER_NOTICE", 0.9).rig;
    expect(rig.tnoOwner.position.x).toBeLessThan(rig.tnoContract.position.x);
    expect(rig.tnoOwner.children[1].geometry.type).not.toBe(rig.tnoContract.children[1].geometry.type);
  });
});

describe("RENOUNCE_TWO_STEP", () => {
  it("call one lights the first pip and then the wait fills, one way", () => {
    const at = sweep("RENOUNCE_TWO_STEP");
    let last = 0;
    for (const u of us(100)) {
      const f = at(u).rncFill.scale.x;
      expect(f, `u ${u}`).toBeGreaterThanOrEqual(last - 1e-9);
      last = f;
    }
    const early = mount("RENOUNCE_TWO_STEP", 0.28).rig;
    expect(early.rncPips[0].scale.x).toBeGreaterThan(0.9);
    expect(early.rncFill.scale.x).toBeLessThan(0.01);
    const mid = mount("RENOUNCE_TWO_STEP", 0.5).rig;
    expect(mid.rncFill.scale.x).toBeGreaterThan(0.2);
    expect(mid.rncFill.scale.x).toBeLessThan(0.9);
  });
  it("call two comes only once the bar is full", () => {
    for (const u of [0.3, 0.5, 0.65]) expect(mount("RENOUNCE_TWO_STEP", u).rig.rncPips[1].scale.x, `u ${u}`).toBeLessThan(0.01);
    const done = mount("RENOUNCE_TWO_STEP", 0.76).rig;
    expect(done.rncFill.scale.x).toBeGreaterThan(0.99);
    expect(done.rncPips[1].scale.x).toBeGreaterThan(0.9);
  });
  it("the crown stays until call two has landed, then lifts off and goes, leaving a dim block", () => {
    const held = mount("RENOUNCE_TWO_STEP", 0.74).rig;
    expect(held.rncCrown.scale.x).toBeGreaterThan(0.9);
    expect(held.rncCrown.position.y).toBeCloseTo(2.0, 6);
    expect(held.rncCore.visible).toBe(true);
    expect(held.rncCoreDim.visible).toBe(false);
    const mid = mount("RENOUNCE_TWO_STEP", 0.85).rig;
    expect(mid.rncCrown.position.y).toBeGreaterThan(2.0);
    const end = mount("RENOUNCE_TWO_STEP", 0.97).rig;
    expect(end.rncCrown.scale.x).toBeLessThan(0.01);
    expect(end.rncCore.visible).toBe(false);
    expect(end.rncCoreDim.visible).toBe(true);
  });
});

describe("ownership rigs: frame and tint", () => {
  const visibleMeshes = (scene, fn) => scene.traverse((o) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return;
    if (o.isMesh) fn(o);
  });
  it("nothing sits in the caption area (below y = 0.4) except the label sprites", () => {
    for (const id of OWNERSHIP_RIGS) for (const u of [0.3, 0.6, 0.9, 1]) {
      const { scene } = mount(id, u);
      visibleMeshes(scene, (o) => {
        const box = new THREE.Box3().setFromObject(o);
        if (!box.isEmpty()) expect(box.min.y, `${id} @${u}`).toBeGreaterThan(0.4);
      });
    }
  });
  it("nothing runs past the frame edge", () => {
    for (const id of OWNERSHIP_RIGS) for (const u of [0.3, 0.6, 0.9, 1]) {
      const { scene } = mount(id, u);
      visibleMeshes(scene, (o) => {
        const box = new THREE.Box3().setFromObject(o);
        if (box.isEmpty()) return;
        expect(box.min.x, `${id} @${u}`).toBeGreaterThan(-1.46);
        expect(box.max.x, `${id} @${u}`).toBeLessThan(1.46);
      });
    }
  });
  it("gold stays under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of OWNERSHIP_RIGS) for (const hex of Object.values(ACCENTS)) for (const u of [0.4, 0.7, 0.9, 1]) {
      const { scene } = mount(id, u, hex);
      visibleMeshes(scene, (o) => {
        if (o.material?.isMeshBasicMaterial) expect(lum(o.material.color)).toBeLessThanOrEqual(TINT_CEILING + 1e-6);
      });
    }
  }, 60000);
});
