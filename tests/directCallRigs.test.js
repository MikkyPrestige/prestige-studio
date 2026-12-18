import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The "calling a profile directly" rigs (LSP20): each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const LSP20_RIGS = ["OWNER_DETOUR", "DIRECT_CALL", "FORWARD_TO_OWNER", "CALL_CHECKLIST", "MAGIC_VALUE_GO", "POST_CALL_CHECK"];
const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);

function mount(id, u, accent = "#FF2975", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}
const step = (rig, id, u, t) => rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
const distToSegment = (p, a, b) => {
  const ab = [b[0] - a[0], b[1] - a[1]];
  const k = Math.max(0, Math.min(1, ((p.x - a[0]) * ab[0] + (p.y - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)));
  return Math.hypot(p.x - (a[0] + k * ab[0]), p.y - (a[1] + k * ab[1]));
};

describe("OWNER_DETOUR", () => {
  const CALLER = [-1.15, 1.4];
  const MANAGER = [0, 2.1];
  const PROFILE = [1.0, 1.4];
  it("the call always follows the detour through the Key Manager and never the straight line", () => {
    const { rig } = mount("OWNER_DETOUR", 0.6);
    let atManager = false;
    for (let i = 0; i < 60; i++) {
      step(rig, "OWNER_DETOUR", 0.9, i * 0.11);
      const p = rig.odPacket.position;
      const d = Math.min(distToSegment(p, CALLER, MANAGER), distToSegment(p, MANAGER, PROFILE));
      expect(d, `t ${i * 0.11}`).toBeLessThan(0.03);
      if (Math.hypot(p.x - MANAGER[0], p.y - MANAGER[1]) < 0.12) atManager = true;
    }
    expect(atManager).toBe(true);
  });
  it("the wire shell is on the call only until it reaches the Key Manager", () => {
    const { rig } = mount("OWNER_DETOUR", 0.6);
    let sawOn = false;
    let sawOff = false;
    for (let i = 0; i < 60; i++) {
      step(rig, "OWNER_DETOUR", 0.9, i * 0.11);
      const x = rig.odPacket.position.x;
      if (Math.abs(x) < 0.03) continue; // at the Key Manager itself the shell is coming off
      expect(rig.odShell.visible, `t ${i * 0.11}`).toBe(x < 0);
      if (rig.odShell.visible) sawOn = true; else sawOff = true;
    }
    expect(sawOn && sawOff).toBe(true);
  });
  it("the straight line is dim and crossed out, the detour rails are lit", () => {
    const rig = mount("OWNER_DETOUR", 0.9).rig;
    expect(rig.odCross.scale.x).toBeGreaterThan(0.9);
    expect(rig.odDirect.material).not.toBe(rig.odRails[0].material);
    expect(lum(rig.odDirect.material.color)).toBeLessThan(lum(rig.odRails[0].material.color));
    expect(mount("OWNER_DETOUR", 0.2).rig.odCross.scale.x).toBeLessThan(0.01);
  });
  it("the call only starts once the detour rails are in", () => {
    expect(mount("OWNER_DETOUR", 0.45).rig.odPacket.visible).toBe(false);
    expect(mount("OWNER_DETOUR", 0.6).rig.odRails.every((r) => r.scale.x > 0.9)).toBe(true);
    expect(mount("OWNER_DETOUR", 0.6).rig.odPacket.visible).toBe(true);
  });
});

describe("DIRECT_CALL", () => {
  it("two different calls, each staying on its own rail from the caller to the profile", () => {
    const { rig } = mount("DIRECT_CALL", 0.6);
    expect(rig.dcPackets[0].geometry.type).not.toBe(rig.dcPackets[1].geometry.type);
    let reached = false;
    for (let i = 0; i < 50; i++) {
      step(rig, "DIRECT_CALL", 0.9, i * 0.13);
      rig.dcPackets.forEach((p) => {
        expect(p.position.y).toBeCloseTo(p.userData.y, 6);
        expect(p.position.x).toBeGreaterThanOrEqual(p.userData.x0 - 1e-6);
        expect(p.position.x).toBeLessThanOrEqual(p.userData.x1 + 1e-6);
        if (p.position.x > p.userData.x1 - 0.05) reached = true;
      });
    }
    expect(reached).toBe(true);
  });
  it("the Key Manager sits to the side, idle: nothing near it and its core is dim", () => {
    const { rig } = mount("DIRECT_CALL", 0.6);
    for (let i = 0; i < 50; i++) {
      step(rig, "DIRECT_CALL", 0.9, i * 0.13);
      rig.dcPackets.forEach((p) => expect(p.position.y).toBeLessThan(1.7));
    }
    expect(lum(rig.dcManager.children[1].material.color)).toBeLessThan(0.6 * lum(rig.dcProfile.children[1].material.color));
    expect(rig.dcManager.position.y).toBeGreaterThan(rig.dcProfile.position.y + 0.5);
  });
  it("the calls only start once both rails are in", () => {
    expect(mount("DIRECT_CALL", 0.45).rig.dcPackets.every((p) => !p.visible)).toBe(true);
    const late = mount("DIRECT_CALL", 0.6).rig;
    expect(late.dcRails.every((r) => r.scale.x > 0.9)).toBe(true);
    expect(late.dcPackets.every((p) => p.visible)).toBe(true);
  });
});

describe("FORWARD_TO_OWNER", () => {
  it("first the call runs to the profile; nothing is held and nothing is forwarded yet", () => {
    const rig = mount("FORWARD_TO_OWNER", 0.47).rig;
    expect(rig.foPacket.visible).toBe(true);
    expect(rig.foHeld.visible).toBe(false);
    expect(rig.foCopy.visible).toBe(false);
  });
  it("then it is held at the profile as an outline, and the copy only starts after that", () => {
    const held = mount("FORWARD_TO_OWNER", 0.58).rig;
    expect(held.foPacket.visible).toBe(false);
    expect(held.foHeld.visible).toBe(true);
    expect(held.foCopy.visible).toBe(false);
    const late = mount("FORWARD_TO_OWNER", 0.85).rig;
    expect(late.foHeld.visible).toBe(true);
    expect(late.foCopy.visible).toBe(true);
  });
  it("the copy only runs between the profile and the Key Manager", () => {
    const { rig } = mount("FORWARD_TO_OWNER", 0.85);
    let min = 9;
    let max = -9;
    for (let i = 0; i < 50; i++) {
      step(rig, "FORWARD_TO_OWNER", 0.9, i * 0.13);
      min = Math.min(min, rig.foCopy.position.x);
      max = Math.max(max, rig.foCopy.position.x);
      expect(rig.foCopy.position.y).toBeCloseTo(rig.foProfile.position.y, 6);
    }
    expect(min).toBeGreaterThanOrEqual(rig.foProfile.position.x + 0.3);
    expect(max).toBeLessThanOrEqual(rig.foManager.position.x - 0.25);
    expect(max - min).toBeGreaterThan(0.3);
  });
  it("the caller is on the left, the profile in the middle, the Key Manager on the right", () => {
    const rig = mount("FORWARD_TO_OWNER", 0.9).rig;
    expect(rig.foCaller.position.x).toBeLessThan(rig.foProfile.position.x);
    expect(rig.foProfile.position.x).toBeLessThan(rig.foManager.position.x);
    expect(rig.foHeld.position.x).toBeLessThan(rig.foProfile.position.x);
  });
});

describe("CALL_CHECKLIST", () => {
  it("four rows, each with a different symbol", () => {
    const rig = mount("CALL_CHECKLIST", 0.9).rig;
    expect(rig.ccSymbols).toHaveLength(4);
    // The shape of each symbol: every part's geometry and size, so the list (three equal lines) differs from the data bars.
    const sig = rig.ccSymbols.map((s) => {
      const parts = [];
      s.traverse((o) => { if (o.isMesh) parts.push(`${o.geometry.type}:${JSON.stringify(Object.values(o.geometry.parameters).map((v) => Number(v).toFixed(3)))}`); });
      return parts.join("|");
    });
    expect(new Set(sig).size).toBe(4);
    expect(rig.ccTicks).toHaveLength(4);
  });
  it("the ticks light one after another, top row first, never together", () => {
    const lit = (u) => mount("CALL_CHECKLIST", u).rig.ccTicks.map((t) => t.scale.x > 0.5);
    expect(lit(0.25)).toEqual([false, false, false, false]);
    expect(lit(0.4)).toEqual([true, false, false, false]);
    expect(lit(0.52)).toEqual([true, true, false, false]);
    expect(lit(0.66)).toEqual([true, true, true, false]);
    expect(lit(0.95)).toEqual([true, true, true, true]);
  });
  it("the rows are stacked in order from top to bottom", () => {
    const rig = mount("CALL_CHECKLIST", 0.95).rig;
    const ys = rig.ccTicks.map((t) => t.position.y);
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeLessThan(ys[i - 1]);
  });
});

describe("MAGIC_VALUE_GO", () => {
  it("until the token arrives the call is only an outline and nothing runs", () => {
    for (const u of [0.3, 0.5, 0.6]) {
      const rig = mount("MAGIC_VALUE_GO", u).rig;
      expect(rig.mvHeld.visible, `u ${u}`).toBe(true);
      expect(rig.mvSolid.visible, `u ${u}`).toBe(false);
      expect(rig.mvRing.scale.x, `u ${u}`).toBeLessThan(0.01);
    }
  });
  it("the token travels from the Key Manager to the profile, never the other way", () => {
    let last = 9;
    for (let i = 0; i <= 20; i++) {
      const u = 0.4 + (0.64 - 0.4) * (i / 20) * 0.999;
      const rig = mount("MAGIC_VALUE_GO", u).rig;
      if (!rig.mvToken.visible) continue;
      expect(rig.mvToken.position.x).toBeLessThanOrEqual(last + 1e-9);
      last = rig.mvToken.position.x;
    }
    expect(last).toBeLessThan(0);
    expect(mount("MAGIC_VALUE_GO", 0.3).rig.mvToken.visible).toBe(false);
    expect(mount("MAGIC_VALUE_GO", 0.7).rig.mvToken.visible).toBe(false);
  });
  it("only after the token has arrived does the call turn solid, and the ring comes last", () => {
    const after = mount("MAGIC_VALUE_GO", 0.72).rig;
    expect(after.mvHeld.visible).toBe(false);
    expect(after.mvSolid.visible).toBe(true);
    expect(after.mvRing.scale.x).toBeLessThan(0.01);
    expect(mount("MAGIC_VALUE_GO", 0.97).rig.mvRing.scale.x).toBeGreaterThan(0.9);
  });
  it("the profile is on the left and the Key Manager on the right", () => {
    const rig = mount("MAGIC_VALUE_GO", 0.9).rig;
    expect(rig.mvProfile.position.x).toBeLessThan(rig.mvManager.position.x);
  });
});

describe("POST_CALL_CHECK", () => {
  it("the first tick is lit before the call runs, the second is not", () => {
    const rig = mount("POST_CALL_CHECK", 0.3).rig;
    expect(rig.pcTicks[0].scale.x).toBeGreaterThan(0.9);
    expect(rig.pcTicks[1].scale.x).toBeLessThan(0.01);
    expect(rig.pcCall.visible).toBe(true);
  });
  it("the result goes back to the Key Manager only after the call has run", () => {
    expect(mount("POST_CALL_CHECK", 0.44).rig.pcCall.visible).toBe(false);
    expect(mount("POST_CALL_CHECK", 0.3).rig.pcResult.visible).toBe(false);
    let last = -9;
    for (let i = 1; i < 20; i++) {
      const rig = mount("POST_CALL_CHECK", 0.46 + (0.7 - 0.46) * (i / 20)).rig;
      expect(rig.pcResult.visible).toBe(true);
      expect(rig.pcResult.position.x).toBeGreaterThanOrEqual(last - 1e-9);
      last = rig.pcResult.position.x;
    }
  });
  it("the second tick lights only once the result has arrived, and both slots are always shown", () => {
    const during = mount("POST_CALL_CHECK", 0.6).rig;
    expect(during.pcTicks[1].scale.x).toBeLessThan(0.01);
    const done = mount("POST_CALL_CHECK", 0.95).rig;
    expect(done.pcTicks[1].scale.x).toBeGreaterThan(0.9);
    expect(done.pcSlots.every((s) => s.scale.x > 0.9)).toBe(true);
    expect(mount("POST_CALL_CHECK", 0.3).rig.pcSlots.every((s) => s.scale.x > 0.9)).toBe(true);
  });
  it("the profile is on the left and the Key Manager on the right", () => {
    const rig = mount("POST_CALL_CHECK", 0.9).rig;
    expect(rig.pcProfile.position.x).toBeLessThan(rig.pcManager.position.x);
  });
});

describe("LSP20 rigs: frame and tint", () => {
  it("nothing sits in the caption area (below y = 0.4) except the label sprites", () => {
    for (const id of LSP20_RIGS) {
      for (const u of [0.3, 0.6, 0.9, 1]) {
        const { scene } = mount(id, u);
        scene.traverse((o) => {
          for (let n = o; n; n = n.parent) if (!n.visible) return;
          if (!o.isMesh) return;
          const box = new THREE.Box3().setFromObject(o);
          if (box.isEmpty()) return;
          expect(box.min.y, `${id} @${u}`).toBeGreaterThan(0.4);
        });
      }
    }
  });
  it("nothing runs past the frame edge", () => {
    for (const id of LSP20_RIGS) {
      for (const u of [0.3, 0.6, 0.9, 1]) {
        const { scene } = mount(id, u);
        scene.traverse((o) => {
          for (let n = o; n; n = n.parent) if (!n.visible) return;
          if (!o.isMesh) return;
          const box = new THREE.Box3().setFromObject(o);
          if (box.isEmpty()) return;
          expect(box.min.x, `${id} @${u}`).toBeGreaterThan(-1.46);
          expect(box.max.x, `${id} @${u}`).toBeLessThan(1.46);
        });
      }
    }
  });
  it("gold stays under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of LSP20_RIGS) {
      for (const hex of Object.values(ACCENTS)) {
        for (const u of [0.4, 0.7, 0.9, 1]) {
          const { scene } = mount(id, u, hex);
          scene.traverse((o) => {
            for (let n = o; n; n = n.parent) if (!n.visible) return;
            if (o.isMesh && o.material?.isMeshBasicMaterial) expect(lum(o.material.color)).toBeLessThanOrEqual(TINT_CEILING + 1e-6);
          });
        }
      }
    }
  }, 60000);
});
