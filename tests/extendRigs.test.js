import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The "extend a profile" rigs (LSP17): each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const EXTEND_RIGS = ["FIXED_CODE", "CALL_FORWARD", "SELECTOR_MAP", "PLUG_IN_EXTENSION", "CALLER_APPENDED", "EXTENSION_TRUST"];

function mount(id, u, accent = "#FF2975", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

describe("FIXED_CODE", () => {
  it("three slots are filled and the fourth stays empty, always", () => {
    for (const u of [0.3, 0.6, 1]) {
      const rig = mount("FIXED_CODE", u).rig;
      expect(rig.fxSlots).toHaveLength(4);
      const filled = rig.fxSlots.map((s) => s.material !== rig.obsidianMat);
      expect(filled, `u=${u}`).toEqual([true, true, true, false]);
    }
  });
  it("the new call bounces twice and never gets inside the block", () => {
    const { rig } = mount("FIXED_CODE", 0.5);
    const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
    const right = rig.fxBlock.position.x + 0.55;
    let sawFirst = false;
    let sawGap = false;
    let sawSecond = false;
    for (let i = 0; i <= 50; i++) {
      const u = i / 50;
      rig.applyCue({ action: "FIXED_CODE", start: 0, end: 5, params: {} }, u, u * 5, camera, null);
      if (rig.fxCall.visible) {
        expect(rig.fxCall.position.x, `u=${u}`).toBeGreaterThan(right + 0.2);
        if (u < 0.62) sawFirst = true; else sawSecond = true;
      } else if (u > 0.6 && u < 0.65) sawGap = true;
    }
    expect(sawFirst && sawGap && sawSecond).toBe(true);
  });
  it("the cross shows only while the call is being turned away", () => {
    expect(mount("FIXED_CODE", 0.42).rig.fxCross.visible).toBe(false);
    expect(mount("FIXED_CODE", 0.5).rig.fxCross.visible).toBe(true);
    expect(mount("FIXED_CODE", 0.7).rig.fxCross.visible).toBe(false);
    expect(mount("FIXED_CODE", 0.75).rig.fxCross.visible).toBe(true);
  });
});

describe("CALL_FORWARD", () => {
  it("the known call lights the first slot; no other slot ever lights", () => {
    const before = mount("CALL_FORWARD", 0.3).rig;
    expect(before.cfSlots[0].material).toBe(before.obsidianMat);
    const after = mount("CALL_FORWARD", 0.9).rig;
    expect(after.cfSlots[0].material).not.toBe(after.obsidianMat);
    expect(after.cfSlots[1].material).toBe(after.obsidianMat);
    expect(after.cfSlots[2].material).toBe(after.obsidianMat);
  });
  it("the unknown call is handed on only after it has reached the profile, and ends at the extension", () => {
    const arriving = mount("CALL_FORWARD", 0.55).rig;
    expect(arriving.cfUnknown.visible).toBe(true);
    expect(arriving.cfUnknown.position.x).toBeLessThan(arriving.cfProfile.position.x);
    expect(arriving.cfChute.scale.x).toBeLessThan(0.05);
    const on = mount("CALL_FORWARD", 0.76).rig;
    expect(on.cfChute.scale.x).toBeGreaterThan(0.99);
    expect(on.cfUnknown.position.x).toBeGreaterThan(arriving.cfUnknown.position.x);
    const end = mount("CALL_FORWARD", 0.9).rig;
    expect(end.cfExtCore.scale.x).toBeGreaterThan(0.5);
    expect(mount("CALL_FORWARD", 0.7).rig.cfExtCore.scale.x).toBeLessThan(0.01);
  });
  it("the two calls are different shapes", () => {
    const rig = mount("CALL_FORWARD", 0.5).rig;
    expect(rig.cfKnown.geometry.type).not.toBe(rig.cfUnknown.geometry.type);
  });
});

describe("SELECTOR_MAP", () => {
  it("three rows link one after another, each to its own extension", () => {
    const mid = mount("SELECTOR_MAP", 0.4).rig;
    expect(mid.smLinks[0].scale.x).toBeGreaterThan(0.99);
    expect(mid.smLinks[2].scale.x).toBeLessThan(0.01);
    const done = mount("SELECTOR_MAP", 0.9).rig;
    done.smLinks.forEach((l) => expect(l.scale.x).toBeGreaterThan(0.99));
    done.smExts.forEach((e) => expect(e.scale.x).toBeGreaterThan(0.99));
  });
  it("every connector starts at the table's right edge, and the chips and extensions are all different", () => {
    const rig = mount("SELECTOR_MAP", 0.9).rig;
    const edge = rig.smTable.position.x + 0.425;
    rig.smLinks.forEach((l) => expect(l.position.x).toBeCloseTo(edge, 5));
    expect(new Set(rig.smChips.map((c) => c.children.length)).size).toBe(3);
    expect(new Set(rig.smExts.map((e) => e.geometry.type)).size).toBe(3);
  });
  it("the packet only runs once every row is in, along the second row", () => {
    expect(mount("SELECTOR_MAP", 0.7).rig.smPacket.visible).toBe(false);
    const rig = mount("SELECTOR_MAP", 0.9).rig;
    expect(rig.smPacket.visible).toBe(true);
    expect(rig.smPacket.position.y).toBeCloseTo(rig.smChips[1].position.y, 5);
  });
});

describe("PLUG_IN_EXTENSION", () => {
  it("the two permission switches light in turn, and the module has not moved yet", () => {
    const one = mount("PLUG_IN_EXTENSION", 0.34).rig;
    expect(one.peSwitches[0].material).not.toBe(one.obsidianMat);
    expect(one.peSwitches[1].material).toBe(one.obsidianMat);
    const both = mount("PLUG_IN_EXTENSION", 0.5).rig;
    expect(both.peSwitches.every((s) => s.material !== both.obsidianMat)).toBe(true);
    const start = mount("PLUG_IN_EXTENSION", 0.2).rig.peModule.position;
    expect(both.peModule.position.x).toBeCloseTo(start.x, 5);
    expect(both.peModule.position.y).toBeCloseTo(start.y, 5);
  });
  it("the module only moves after both are lit, and ends seated in the socket, which lights", () => {
    const early = mount("PLUG_IN_EXTENSION", 0.3).rig;
    expect(early.peSwitches[1].material).toBe(early.obsidianMat);
    const start = early.peModule.position.x;
    const mid = mount("PLUG_IN_EXTENSION", 0.66).rig;
    expect(mid.peModule.position.x).toBeGreaterThan(start + 0.1);
    expect(mid.peSocket.material).toBe(mid.obsidianMat);
    const end = mount("PLUG_IN_EXTENSION", 1).rig;
    expect(end.peModule.position.x).toBeCloseTo(end.peSocket.position.x - 0.08, 1);
    expect(end.peModule.position.y).toBeCloseTo(end.peSocket.position.y, 1);
    expect(end.peSocket.material).not.toBe(end.obsidianMat);
  });
});

describe("CALLER_APPENDED", () => {
  it("the packet reaches the profile bare, picks up two chips there, and carries both on", () => {
    const arriving = mount("CALLER_APPENDED", 0.34).rig;
    expect(arriving.capCallerChip.scale.x).toBeLessThan(0.01);
    expect(arriving.capValueChip.scale.x).toBeLessThan(0.01);
    const loaded = mount("CALLER_APPENDED", 0.6).rig;
    expect(loaded.capCallerChip.scale.x).toBeGreaterThan(0.99);
    expect(loaded.capValueChip.scale.x).toBeGreaterThan(0.99);
    expect(loaded.capCallerChip.parent).toBe(loaded.capPacket);
    expect(loaded.capValueChip.parent).toBe(loaded.capPacket);
    expect(loaded.capPacket.position.x).toBeGreaterThan(loaded.capProfile.position.x);
  });
  it("the caller chip and the value coin are different shapes", () => {
    const rig = mount("CALLER_APPENDED", 0.6).rig;
    expect(rig.capCallerChip.geometry.type).not.toBe(rig.capValueChip.geometry.type);
  });
  it("the extension lights and shows the profile mark only once the packet has arrived", () => {
    const moving = mount("CALLER_APPENDED", 0.66).rig;
    expect(moving.capExtCore.scale.x).toBeLessThan(0.01);
    expect(moving.capMark.scale.x).toBeLessThan(0.01);
    const end = mount("CALLER_APPENDED", 1).rig;
    expect(end.capExtCore.scale.x).toBeGreaterThan(0.5);
    expect(end.capMark.scale.x).toBeGreaterThan(0.99);
    expect(end.capPacket.visible).toBe(false);
  });
});

describe("EXTENSION_TRUST", () => {
  it("four modules link to one core, and every link starts at the core", () => {
    const rig = mount("EXTENSION_TRUST", 0.9).rig;
    expect(rig.etMods).toHaveLength(4);
    rig.etLinks.forEach((l) => {
      expect(l.scale.x).toBeGreaterThan(0.99);
      const d = Math.hypot(l.position.x - rig.etCore.position.x, l.position.y - rig.etCore.position.y);
      expect(d).toBeCloseTo(0.4, 4);
    });
  });
  it("the masks go on only after every module is linked in", () => {
    const linked = mount("EXTENSION_TRUST", 0.58).rig;
    expect(linked.etMods.every((m) => m.scale.x > 0.99)).toBe(true);
    expect(linked.etMasks.every((m) => m.scale.x < 0.01)).toBe(true);
    const done = mount("EXTENSION_TRUST", 0.8).rig;
    expect(done.etMasks.every((m) => m.scale.x > 0.99)).toBe(true);
  });
  it("the flag and the pulse come last, and only on one module", () => {
    expect(mount("EXTENSION_TRUST", 0.7).rig.etFlag.scale.x).toBeLessThan(0.01);
    const rig = mount("EXTENSION_TRUST", 0.95).rig;
    expect(rig.etFlag.scale.x).toBeGreaterThan(0.5);
    const others = [0, 1, 3].map((i) => rig.etMods[i].scale.x);
    others.forEach((x) => expect(x).toBeCloseTo(1, 5));
  });
});

describe("extend rigs: frame and tint", () => {
  it("nothing sits in the caption area (below y = 0.4) except the label sprites", () => {
    for (const id of EXTEND_RIGS) {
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
  it("gold stays under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of EXTEND_RIGS) {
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
