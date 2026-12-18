import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The "profile in one transaction" rigs (LSP23 + LSP16): each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const ONE_TX_RIGS = ["MUTUAL_ADDRESS", "LINKED_DEPLOY", "ADDRESS_PREVIEW", "OWNERSHIP_HANDOFF", "SETUP_BUNDLE", "CHAINS_MATCH"];
const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);

function mount(id, u, accent = "#FF2975", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}
const step = (rig, id, u, t) => rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);

describe("MUTUAL_ADDRESS", () => {
  it("two different blocks, each with an empty address slot, and arrows pointing opposite ways", () => {
    const rig = mount("MUTUAL_ADDRESS", 0.9).rig;
    expect(rig.mutProfile.position.x).toBeLessThan(0);
    expect(rig.mutManager.position.x).toBeGreaterThan(0);
    expect(rig.mutProfile.children.length).toBeGreaterThan(0);
    expect(rig.mutSlots).toHaveLength(2);
    const tip = (a) => new THREE.Vector3(0, 1, 0).applyQuaternion(a.quaternion).x;
    expect(tip(rig.mutArrows[0])).toBeGreaterThan(0.9);
    expect(tip(rig.mutArrows[1])).toBeLessThan(-0.9);
  });
  it("the slots stay empty and the packets never reach the other block", () => {
    const { rig } = mount("MUTUAL_ADDRESS", 0.6);
    let moved = false;
    for (let i = 0; i < 40; i++) {
      const t = i * 0.15;
      step(rig, "MUTUAL_ADDRESS", 0.9, t);
      rig.mutSlots.forEach((s) => expect(s.material).toBe(rig.obsidianMat));
      expect(rig.mutPackets[0].position.x).toBeLessThanOrEqual(1e-6);
      expect(rig.mutPackets[1].position.x).toBeGreaterThanOrEqual(-1e-6);
      if (Math.abs(rig.mutPackets[0].position.x - (rig.mutProfile.position.x + 0.4)) > 0.05) moved = true;
    }
    expect(moved).toBe(true);
  });
  it("the packets only start once both arrows are in", () => {
    expect(mount("MUTUAL_ADDRESS", 0.45).rig.mutPackets.every((p) => !p.visible)).toBe(true);
    expect(mount("MUTUAL_ADDRESS", 0.6).rig.mutPackets.every((p) => p.visible)).toBe(true);
  });
});

describe("LINKED_DEPLOY", () => {
  it("the call drops in once, before either contract exists", () => {
    const early = mount("LINKED_DEPLOY", 0.27).rig;
    expect(early.ldCall.visible).toBe(true);
    expect(early.ldProfile.scale.x).toBeLessThan(0.01);
    expect(mount("LINKED_DEPLOY", 0.8).rig.ldCall.visible).toBe(false);
  });
  it("both contracts come out of the factory at the same moment, mirrored", () => {
    for (const u of [0.42, 0.48, 0.55, 0.7]) {
      const rig = mount("LINKED_DEPLOY", u).rig;
      expect(rig.ldProfile.scale.x, `u=${u}`).toBeCloseTo(rig.ldManager.scale.x, 6);
      expect(rig.ldProfile.position.x, `u=${u}`).toBeCloseTo(-rig.ldManager.position.x, 6);
      expect(rig.ldProfile.position.y, `u=${u}`).toBeCloseTo(rig.ldManager.position.y, 6);
    }
  });
  it("the link closes only after both are out, and the seal comes last", () => {
    const out = mount("LINKED_DEPLOY", 0.58).rig;
    expect(out.ldProfile.scale.x).toBeGreaterThan(0.99);
    expect(out.ldLink.scale.x).toBeLessThan(0.05);
    const linked = mount("LINKED_DEPLOY", 0.75).rig;
    expect(linked.ldLink.scale.x).toBeGreaterThan(0.99);
    expect(linked.ldSeal.scale.x).toBeLessThan(0.3);
    expect(mount("LINKED_DEPLOY", 1).rig.ldSeal.scale.x).toBeGreaterThan(0.99);
  });
});

describe("ADDRESS_PREVIEW", () => {
  it("the outlines come first, then the tags, and only then the solid contracts", () => {
    const a = mount("ADDRESS_PREVIEW", 0.2).rig;
    expect(a.apvGhosts.every((g) => g.scale.x > 0.99)).toBe(true);
    expect(a.apvTags.every((g) => g.scale.x < 0.01)).toBe(true);
    const b = mount("ADDRESS_PREVIEW", 0.55).rig;
    expect(b.apvTags.every((g) => g.scale.x > 0.99)).toBe(true);
    expect(b.apvSolids.every((g) => g.scale.x < 0.01)).toBe(true);
    const c = mount("ADDRESS_PREVIEW", 1).rig;
    expect(c.apvSolids.every((g) => g.scale.x > 0.99)).toBe(true);
  });
  it("the tags never change once they are in: same place, same size", () => {
    const b = mount("ADDRESS_PREVIEW", 0.55).rig;
    const c = mount("ADDRESS_PREVIEW", 1).rig;
    b.apvTags.forEach((tag, i) => {
      expect(c.apvTags[i].position.x).toBeCloseTo(tag.position.x, 6);
      expect(c.apvTags[i].position.y).toBeCloseTo(tag.position.y, 6);
      expect(c.apvTags[i].scale.x).toBeCloseTo(tag.scale.x, 6);
    });
  });
  it("the two tags have different patterns", () => {
    const rig = mount("ADDRESS_PREVIEW", 0.9).rig;
    const sig = (t) => t.children.slice(1).map((c) => c.geometry.parameters.width.toFixed(2)).join(",");
    expect(sig(rig.apvTags[0])).not.toBe(sig(rig.apvTags[1]));
  });
});

describe("OWNERSHIP_HANDOFF", () => {
  it("the module owns the profile first: link A is in while link B does not exist yet", () => {
    const mid = mount("OWNERSHIP_HANDOFF", 0.5).rig;
    expect(mid.ohLinkA.scale.x).toBeGreaterThan(0.9);
    expect(mid.ohLinkB.scale.x).toBeLessThan(0.01);
    expect(mid.ohSeal.scale.x).toBeLessThan(0.01);
  });
  it("the setup marks appear while the module still owns the profile", () => {
    for (const u of [0.38, 0.46, 0.54]) {
      const rig = mount("OWNERSHIP_HANDOFF", u).rig;
      expect(rig.ohLinkA.scale.x, `u ${u}`).toBeGreaterThan(0.9);
      expect(rig.ohLinkB.scale.x, `u ${u}`).toBeLessThan(0.01);
    }
    const marks = (u) => mount("OWNERSHIP_HANDOFF", u).rig.ohMarks.map((m) => m.scale.x > 0.5);
    expect(marks(0.3)).toEqual([false, false, false]);
    expect(marks(0.4)).toEqual([true, false, false]);
    expect(marks(0.9)).toEqual([true, true, true]);
  });
  it("the module lets go before the Key Manager takes over, and the seal comes last", () => {
    const gap = mount("OWNERSHIP_HANDOFF", 0.7).rig;
    expect(gap.ohLinkA.scale.x).toBeLessThan(0.1);
    expect(gap.ohLinkB.scale.x).toBeLessThan(0.1);
    const done = mount("OWNERSHIP_HANDOFF", 0.97).rig;
    expect(done.ohLinkA.scale.x).toBeLessThan(0.01);
    expect(done.ohLinkB.scale.x).toBeGreaterThan(0.9);
    expect(done.ohSeal.scale.x).toBeGreaterThan(0.9);
    expect(mount("OWNERSHIP_HANDOFF", 0.78).rig.ohSeal.scale.x).toBeLessThan(0.01);
  });
  it("the module is on the left, the Key Manager on the right, and they look different", () => {
    const rig = mount("OWNERSHIP_HANDOFF", 0.9).rig;
    expect(rig.ohModule.position.x).toBeLessThan(0);
    expect(rig.ohManager.position.x).toBeGreaterThan(0);
    expect(rig.ohModule.children[1].geometry.type).not.toBe(rig.ohManager.children[1].geometry.type);
  });
});

describe("SETUP_BUNDLE", () => {
  it("three different items wait above the profile before any goes in", () => {
    const rig = mount("SETUP_BUNDLE", 0.3).rig;
    expect(rig.sbItems).toHaveLength(3);
    expect(rig.sbItems.every((i) => i.scale.x > 0.5)).toBe(true);
    const sig = rig.sbItems.map((i) => i.children.length);
    expect(new Set(sig).size).toBe(3);
    expect(rig.sbMarks.every((m) => m.scale.x < 0.01)).toBe(true);
  });
  it("they go in one after another, each lighting its own mark, in order", () => {
    const marks = (u) => mount("SETUP_BUNDLE", u).rig.sbMarks.map((m) => m.scale.x > 0.5);
    expect(marks(0.3)).toEqual([false, false, false]);
    expect(marks(0.45)).toEqual([true, false, false]);
    expect(marks(0.65)).toEqual([true, true, false]);
    expect(marks(0.95)).toEqual([true, true, true]);
  });
  it("an item is on its way to the profile before its mark lights, and gone after", () => {
    const before = mount("SETUP_BUNDLE", 0.3).rig;
    expect(before.sbItems[0].position.y).toBeGreaterThan(1.8);
    const mid = mount("SETUP_BUNDLE", 0.31).rig;
    expect(mid.sbItems[0].position.y).toBeLessThanOrEqual(before.sbItems[0].position.y);
    expect(mount("SETUP_BUNDLE", 0.5).rig.sbItems[0].scale.x).toBeLessThan(0.01);
    expect(mount("SETUP_BUNDLE", 0.5).rig.sbItems[1].scale.x).toBeGreaterThan(0.5);
  });
});

describe("CHAINS_MATCH", () => {
  it("two panels side by side, marked differently, with a factory each", () => {
    const rig = mount("CHAINS_MATCH", 0.3).rig;
    expect(rig.cmPanels[0].position.x).toBeLessThan(0);
    expect(rig.cmPanels[1].position.x).toBeGreaterThan(0);
    expect(rig.cmPanels[0].children[1].geometry.type).not.toBe(rig.cmPanels[1].children[1].geometry.type);
    expect(rig.cmFactories.every((f) => f.scale.x > 0.5)).toBe(true);
  });
  it("the same call drops into both factories at the same moment, mirrored", () => {
    for (const u of [0.38, 0.42, 0.47]) {
      const rig = mount("CHAINS_MATCH", u).rig;
      expect(rig.cmPackets.every((p) => p.visible), `u ${u}`).toBe(true);
      expect(rig.cmPackets[0].position.y).toBeCloseTo(rig.cmPackets[1].position.y, 6);
      expect(rig.cmPackets[0].position.x).toBeCloseTo(-rig.cmPackets[1].position.x, 6);
    }
    expect(mount("CHAINS_MATCH", 0.3).rig.cmPackets.every((p) => !p.visible)).toBe(true);
    expect(mount("CHAINS_MATCH", 0.6).rig.cmPackets.every((p) => !p.visible)).toBe(true);
  });
  it("the same address tag lands in both panels, then the equals sign lights", () => {
    const late = mount("CHAINS_MATCH", 0.72).rig;
    const sig = (t) => t.children.slice(1).map((c) => c.geometry.parameters.width.toFixed(2)).join(",");
    expect(sig(late.cmTags[0])).toBe(sig(late.cmTags[1]));
    expect(late.cmTags[0].scale.x).toBeCloseTo(late.cmTags[1].scale.x, 6);
    expect(late.cmTags[0].scale.x).toBeGreaterThan(0.9);
    expect(late.cmEquals.scale.x).toBeLessThan(0.01);
    expect(mount("CHAINS_MATCH", 0.5).rig.cmTags.every((t) => t.scale.x < 0.01)).toBe(true);
    expect(mount("CHAINS_MATCH", 0.97).rig.cmEquals.scale.x).toBeGreaterThan(0.9);
  });
});

describe("one-transaction rigs: frame and tint", () => {
  it("nothing sits in the caption area (below y = 0.4) except the label sprites", () => {
    for (const id of ONE_TX_RIGS) {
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
    for (const id of ONE_TX_RIGS) {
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
