import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The "universal receiver" rigs (LSP1): each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const RECEIVER_RIGS = ["SILENT_TRANSFER", "RECEIVER_SOCKET", "TYPEID_TAGS"];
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

describe("SILENT_TRANSFER", () => {
  it("the token runs left to right, one way, and only between its start and arrival", () => {
    const at = sweep("SILENT_TRANSFER");
    let last = -9;
    let seen = 0;
    for (const u of us(100)) {
      const rig = at(u);
      if (u <= 0.3 || u >= 0.5) {
        expect(rig.sltToken.visible, `u ${u}`).toBe(false);
        continue;
      }
      seen++;
      expect(rig.sltToken.position.x, `u ${u}`).toBeGreaterThanOrEqual(last - 1e-9);
      last = rig.sltToken.position.x;
    }
    expect(seen).toBeGreaterThan(10);
  });
  it("the ledger only moves after the token has landed", () => {
    expect(mount("SILENT_TRANSFER", 0.45).rig.sltFill.visible).toBe(false);
    const done = mount("SILENT_TRANSFER", 0.8).rig;
    expect(done.sltFill.visible).toBe(true);
    expect(done.sltFill.scale.x).toBeGreaterThan(0.9);
  });
  it("the ledger fill grows from its left end", () => {
    const rig = mount("SILENT_TRANSFER", 0.56).rig;
    const left = rig.sltFill.position.x - (rig.sltFill.geometry.parameters.width * rig.sltFill.scale.x) / 2;
    const track = rig.sltLedger.position.x - rig.sltLedger.geometry.parameters.width / 2;
    expect(left).toBeCloseTo(track, 6);
  });
  it("the contract's socket and core stay dark: dim material, and no swell when the token lands", () => {
    const before = mount("SILENT_TRANSFER", 0.4).rig;
    const after = mount("SILENT_TRANSFER", 0.9).rig;
    expect(after.sltSocket.scale.x).toBeCloseTo(before.sltSocket.scale.x, 6);
    expect(lum(after.sltSocket.material.color)).toBeLessThan(lum(after.sltRail.material.color) * 0.5);
    after.sltContract.traverse((o) => {
      if (o.isMesh && o.material?.isMeshBasicMaterial) {
        expect(lum(o.material.color)).toBeLessThan(lum(after.sltRail.material.color) * 0.5);
      }
    });
  });
  it("the cross over the socket comes last, after the token has landed", () => {
    expect(mount("SILENT_TRANSFER", 0.5).rig.sltCross.scale.x).toBeLessThan(0.01);
    expect(mount("SILENT_TRANSFER", 0.9).rig.sltCross.scale.x).toBeGreaterThan(0.55);
  });
  it("the cross sits on the contract's socket", () => {
    const rig = mount("SILENT_TRANSFER", 0.9).rig;
    expect(rig.sltCross.position.x).toBeCloseTo(rig.sltSocket.position.x, 6);
    expect(rig.sltCross.position.y).toBeCloseTo(rig.sltSocket.position.y, 6);
  });
  it("the wallet is on the left and the contract on the right", () => {
    const rig = mount("SILENT_TRANSFER", 0.9).rig;
    expect(rig.sltSender.position.x).toBeLessThan(rig.sltContract.position.x);
  });
});

describe("RECEIVER_SOCKET", () => {
  it("the tag comes in from the left, the crate from the right", () => {
    const rig = mount("RECEIVER_SOCKET", 0.3).rig;
    expect(rig.rscTag.position.x).toBeLessThan(rig.rscBlock.position.x);
    const crate = mount("RECEIVER_SOCKET", 0.45).rig;
    expect(crate.rscCrate.position.x).toBeGreaterThan(crate.rscBlock.position.x);
  });
  it("the tag is seated before the crate arrives", () => {
    const rig = mount("RECEIVER_SOCKET", 0.42).rig;
    expect(rig.rscTag.position.x).toBeCloseTo(-0.55, 3);
    expect(rig.rscCrate.position.x).toBeGreaterThan(0.6);
  });
  it("both parts move inward only, never back out", () => {
    const at = sweep("RECEIVER_SOCKET");
    let tag = -9;
    let crate = 9;
    for (const u of us(100)) {
      const rig = at(u);
      expect(rig.rscTag.position.x, `tag u ${u}`).toBeGreaterThanOrEqual(tag - 1e-9);
      expect(rig.rscCrate.position.x, `crate u ${u}`).toBeLessThanOrEqual(crate + 1e-9);
      tag = rig.rscTag.position.x;
      crate = rig.rscCrate.position.x;
    }
  });
  it("the event ring fires only once both are seated, then grows one way", () => {
    expect(mount("RECEIVER_SOCKET", 0.58).rig.rscRing.visible).toBe(false);
    const at = sweep("RECEIVER_SOCKET");
    let last = 0;
    for (const u of us(100).filter((x) => x > 0.62)) {
      const rig = at(u);
      expect(rig.rscRing.visible, `u ${u}`).toBe(true);
      expect(rig.rscRing.scale.x, `u ${u}`).toBeGreaterThanOrEqual(last - 1e-9);
      last = rig.rscRing.scale.x;
    }
    expect(last).toBeGreaterThan(1.5);
  });
});

describe("TYPEID_TAGS", () => {
  it("the three packets are three different shapes", () => {
    const rig = mount("TYPEID_TAGS", 0.5).rig;
    const kinds = rig.tidPackets.map((p) => p.geometry.type);
    expect(new Set(kinds).size).toBe(3);
  });
  it("the three tags have three different bar patterns", () => {
    const rig = mount("TYPEID_TAGS", 0.95).rig;
    const sig = (g) => g.children.slice(1).map((c) => `${c.position.x.toFixed(3)}:${c.geometry.parameters.width.toFixed(3)}`).join("|");
    expect(new Set(rig.tidLog.map(sig)).size).toBe(3);
  });
  it("the packets come one after another: never two at once, in order", () => {
    const at = sweep("TYPEID_TAGS");
    let order = [];
    for (const u of us(200)) {
      const rig = at(u);
      const live = rig.tidPackets.map((p, i) => (p.visible ? i : -1)).filter((i) => i >= 0);
      expect(live.length, `u ${u}`).toBeLessThanOrEqual(1);
      if (live.length && order[order.length - 1] !== live[0]) order.push(live[0]);
    }
    expect(order).toEqual([0, 1, 2]);
  });
  it("each packet runs left to right", () => {
    const at = sweep("TYPEID_TAGS");
    for (let i = 0; i < 3; i++) {
      let last = -9;
      for (const u of us(200)) {
        const rig = at(u);
        if (!rig.tidPackets[i].visible) continue;
        expect(rig.tidPackets[i].position.x, `packet ${i} u ${u}`).toBeGreaterThanOrEqual(last - 1e-9);
        last = rig.tidPackets[i].position.x;
      }
    }
  });
  it("a tag is pinned in the log row only once its packet has landed", () => {
    const shown = (u) => mount("TYPEID_TAGS", u).rig.tidLog.filter((g) => g.visible).length;
    expect(shown(0.3)).toBe(0);
    expect(shown(0.5)).toBe(1);
    expect(shown(0.7)).toBe(2);
    expect(shown(0.95)).toBe(3);
  });
  it("the log row sits above the packets, in order from left to right", () => {
    const rig = mount("TYPEID_TAGS", 0.95).rig;
    const xs = rig.tidLog.map((g) => g.position.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(rig.tidLog[0].position.y).toBeGreaterThan(rig.tidSocket.position.y + 0.4);
  });
});

describe("receiver rigs: frame and tint", () => {
  const visibleMeshes = (scene, fn) => scene.traverse((o) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return;
    if (o.isMesh) fn(o);
  });
  it("nothing sits in the caption area (below y = 0.4) except the label sprites", () => {
    for (const id of RECEIVER_RIGS) for (const u of [0.3, 0.6, 0.9, 1]) {
      const { scene } = mount(id, u);
      visibleMeshes(scene, (o) => {
        const box = new THREE.Box3().setFromObject(o);
        if (!box.isEmpty()) expect(box.min.y, `${id} @${u}`).toBeGreaterThan(0.4);
      });
    }
  });
  it("nothing runs past the frame edge", () => {
    for (const id of RECEIVER_RIGS) for (const u of [0.3, 0.6, 0.9, 1]) {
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
    for (const id of RECEIVER_RIGS) for (const hex of Object.values(ACCENTS)) for (const u of [0.4, 0.7, 0.9, 1]) {
      const { scene } = mount(id, u, hex);
      visibleMeshes(scene, (o) => {
        if (o.material?.isMeshBasicMaterial) expect(lum(o.material.color)).toBeLessThanOrEqual(TINT_CEILING + 1e-6);
      });
    }
  }, 60000);
});
