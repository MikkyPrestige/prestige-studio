import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The "received and issued assets" rigs (LSP5 and LSP12): each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const ASSET_RIGS = ["OWNED_LIST", "ASSET_MAP", "AUTO_REGISTER", "ENTRY_REMOVED", "ISSUED_LIST", "CROSS_LINK"];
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
const markType = (chip) => chip.children.map((c) => c.geometry?.type).find((t) => t === "TorusGeometry" || t === "OctahedronGeometry");

describe("OWNED_LIST", () => {
  it("the chips fill the list one after another, in order, and none is there at the start", () => {
    const shown = (u) => mount("OWNED_LIST", u).rig.oltChips.filter((c) => c.visible).length;
    expect(shown(0.2)).toBe(0);
    expect(shown(0.35)).toBe(1);
    expect(shown(0.5)).toBe(2);
    expect(shown(0.6)).toBe(3);
    expect(shown(0.9)).toBe(4);
  });
  it("the chips stack from the top of the list downwards", () => {
    const rig = mount("OWNED_LIST", 0.95).rig;
    const ys = rig.oltChips.map((c) => c.position.y);
    expect(ys).toEqual([...ys].sort((a, b) => b - a));
  });
  it("a token and an NFT look different: both marks appear in the list", () => {
    const rig = mount("OWNED_LIST", 0.95).rig;
    const kinds = rig.oltChips.map(markType);
    expect(new Set(kinds).size).toBe(2);
    expect(kinds[0]).not.toBe(kinds[1]);
  });
  it("every chip sits inside the list frame, and the profile is on the left of it", () => {
    const rig = mount("OWNED_LIST", 0.95).rig;
    const half = rig.oltFrame.geometry.parameters.height / 2;
    for (const c of rig.oltChips) expect(Math.abs(c.position.y - rig.oltFrame.position.y)).toBeLessThan(half - 0.1);
    expect(rig.oltProfile.position.x).toBeLessThan(rig.oltFrame.position.x);
  });
});

describe("ASSET_MAP", () => {
  it("each list chip has a map entry beside it with a link, and the entry's tag matches the chip's kind", () => {
    const rig = mount("ASSET_MAP", 0.4).rig;
    expect(rig.ampChips).toHaveLength(3);
    expect(rig.ampEntries).toHaveLength(3);
    expect(rig.ampLinks).toHaveLength(3);
    rig.ampChips.forEach((chip, i) => {
      expect(rig.ampEntries[i].position.y).toBeCloseTo(chip.position.y, 6);
      expect(rig.ampEntries[i].position.x).toBeGreaterThan(chip.position.x);
      const tag = rig.ampEntries[i].children.map((c) => c.geometry?.type).find((t) => t === "TorusGeometry" || t === "OctahedronGeometry");
      expect(tag).toBe(markType(chip));
    });
  });
  it("the candidate only rises, only inside its window, and stops short of the list", () => {
    const at = sweep("ASSET_MAP");
    let last = -9;
    let seen = 0;
    for (const u of us(200)) {
      const rig = at(u);
      if (u <= 0.5 || u >= 0.68) {
        expect(rig.ampCand.visible, `u ${u}`).toBe(false);
        continue;
      }
      seen++;
      expect(rig.ampCand.position.y, `u ${u}`).toBeGreaterThanOrEqual(last - 1e-9);
      last = rig.ampCand.position.y;
    }
    expect(seen).toBeGreaterThan(10);
    const rig = mount("ASSET_MAP", 0.9).rig;
    const lowest = rig.ampChips[2];
    expect(rig.ampCandDim.position.y + 0.1).toBeLessThan(lowest.position.y - 0.1);
  });
  it("the candidate goes dim once it has stopped", () => {
    const rig = mount("ASSET_MAP", 0.9).rig;
    expect(rig.ampCand.visible).toBe(false);
    expect(rig.ampCandDim.visible).toBe(true);
    expect(lum(rig.ampCandDim.children[1].material.color)).toBeLessThan(lum(rig.ampChips[2].children[1].material.color) * 0.5);
  });
  it("the matching entry pulses as the candidate arrives, and not before or long after", () => {
    expect(mount("ASSET_MAP", 0.4).rig.ampPing.visible).toBe(false);
    const during = mount("ASSET_MAP", 0.66).rig;
    expect(during.ampPing.visible).toBe(true);
    expect(during.ampPing.position.y).toBeCloseTo(during.ampEntries[2].position.y, 6);
    expect(mount("ASSET_MAP", 0.97).rig.ampPing.visible).toBe(false);
  });
  it("the list stays at three: the blocked candidate is never added", () => {
    const rig = mount("ASSET_MAP", 0.97).rig;
    expect(rig.ampChips.filter((c) => c.visible)).toHaveLength(3);
    expect(rig.ampEntries.filter((c) => c.visible)).toHaveLength(3);
  });
});

describe("AUTO_REGISTER", () => {
  it("two chips are in the list from the start, the third only after the write has landed", () => {
    const early = mount("AUTO_REGISTER", 0.3).rig;
    expect(early.atrChips[0].scale.x).toBeGreaterThan(0.9);
    expect(early.atrChips[1].scale.x).toBeGreaterThan(0.9);
    expect(early.atrChips[2].visible).toBe(false);
    expect(mount("AUTO_REGISTER", 0.7).rig.atrChips[2].visible).toBe(false);
    const done = mount("AUTO_REGISTER", 0.9).rig;
    expect(done.atrChips[2].visible).toBe(true);
    expect(done.atrChips[2].scale.x).toBeGreaterThan(0.9);
  });
  it("the empty slot shows until the chip arrives, then is gone", () => {
    expect(mount("AUTO_REGISTER", 0.5).rig.atrSlot.visible).toBe(true);
    expect(mount("AUTO_REGISTER", 0.9).rig.atrSlot.visible).toBe(false);
  });
  it("token, call and write come one after another, never two at once", () => {
    const at = sweep("AUTO_REGISTER");
    let order = [];
    for (const u of us(200)) {
      const rig = at(u);
      const live = [rig.atrToken, rig.atrCall, rig.atrWrite].map((m, i) => (m.visible ? i : -1)).filter((i) => i >= 0);
      expect(live.length, `u ${u}`).toBeLessThanOrEqual(1);
      if (live.length && order[order.length - 1] !== live[0]) order.push(live[0]);
    }
    expect(order).toEqual([0, 1, 2]);
  });
  it("the token comes up from below, the call and the write only go forward", () => {
    const at = sweep("AUTO_REGISTER");
    let ty = -9;
    let cx = -9;
    let wx = -9;
    let wy = 9;
    for (const u of us(300)) {
      const rig = at(u);
      if (rig.atrToken.visible) { expect(rig.atrToken.position.y, `token u ${u}`).toBeGreaterThanOrEqual(ty - 1e-9); ty = rig.atrToken.position.y; }
      if (rig.atrCall.visible) { expect(rig.atrCall.position.x, `call u ${u}`).toBeGreaterThanOrEqual(cx - 1e-9); cx = rig.atrCall.position.x; }
      if (rig.atrWrite.visible) {
        expect(rig.atrWrite.position.x, `write u ${u}`).toBeGreaterThanOrEqual(wx - 1e-9);
        expect(rig.atrWrite.position.y, `write u ${u}`).toBeLessThanOrEqual(wy + 1e-9);
        wx = rig.atrWrite.position.x;
        wy = rig.atrWrite.position.y;
      }
    }
    expect(ty).toBeGreaterThan(0.9);
    expect(cx).toBeGreaterThan(-0.5);
    expect(wy).toBeLessThan(1.2);
  });
  it("the socket pulses when the token lands and the delegate when the call lands", () => {
    const rest = mount("AUTO_REGISTER", 0.9).rig;
    expect(mount("AUTO_REGISTER", 0.38).rig.atrSocket.scale.x).toBeGreaterThan(rest.atrSocket.scale.x * 1.3);
    expect(mount("AUTO_REGISTER", 0.54).rig.atrDelegate.scale.x).toBeGreaterThan(rest.atrDelegate.scale.x * 1.2);
  });
});

describe("ENTRY_REMOVED", () => {
  const TARGET = 1;
  const segsShown = (rig, i) => rig.ermChips[i].userData.segs.map((s) => s.visible);
  it("the middle chip drains one segment at a time, rightmost first", () => {
    expect(segsShown(mount("ENTRY_REMOVED", 0.3).rig, TARGET)).toEqual([true, true, true]);
    expect(segsShown(mount("ENTRY_REMOVED", 0.36).rig, TARGET)).toEqual([true, true, false]);
    expect(segsShown(mount("ENTRY_REMOVED", 0.5).rig, TARGET)).toEqual([true, false, false]);
    expect(segsShown(mount("ENTRY_REMOVED", 0.6).rig, TARGET)).toEqual([false, false, false]);
  });
  it("the other chips keep their whole balance all the way through", () => {
    const at = sweep("ENTRY_REMOVED");
    for (const u of us(40)) {
      const rig = at(u);
      if (u < 0.3) continue;
      for (const i of [0, 2]) expect(segsShown(rig, i), `chip ${i} @${u}`).toEqual([true, true, true]);
    }
  });
  it("a ring zero shows only once the balance is gone", () => {
    expect(mount("ENTRY_REMOVED", 0.5).rig.ermZero.visible).toBe(false);
    expect(mount("ENTRY_REMOVED", 0.62).rig.ermZero.visible).toBe(true);
  });
  it("the chip is removed after the zero, and the other two stay where they are", () => {
    const before = mount("ENTRY_REMOVED", 0.62).rig;
    const after = mount("ENTRY_REMOVED", 1).rig;
    expect(before.ermChips[TARGET].visible).toBe(true);
    expect(after.ermChips[TARGET].visible).toBe(false);
    for (const i of [0, 2]) {
      expect(after.ermChips[i].visible).toBe(true);
      expect(after.ermChips[i].position.y).toBeCloseTo(before.ermChips[i].position.y, 6);
    }
  });
  it("the packets leave the profile one at a time, going up", () => {
    const at = sweep("ENTRY_REMOVED");
    const seen = [];
    for (const u of us(200)) {
      const rig = at(u);
      const shown = rig.ermPackets.filter((p) => p.visible);
      expect(shown.length, `@${u}`).toBeLessThanOrEqual(1);
      if (shown.length) {
        expect(shown[0].position.x).toBeCloseTo(-0.95, 6);
        seen.push(rig.ermPackets.indexOf(shown[0]));
      }
    }
    expect([...new Set(seen)]).toEqual([0, 1, 2]);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });
});

describe("ISSUED_LIST", () => {
  const firstShown = (id, pick) => {
    const at = sweep(id);
    for (const u of us(400)) if (pick(at(u))) return u;
    return Infinity;
  };
  it("for each asset the order is branch, then block, then list entry", () => {
    for (const i of [0, 1, 2]) {
      const b = firstShown("ISSUED_LIST", (r) => r.islBranches[i].visible);
      const k = firstShown("ISSUED_LIST", (r) => r.islBlocks[i].visible);
      const c = firstShown("ISSUED_LIST", (r) => r.islChips[i].visible);
      expect(b, `branch ${i}`).toBeLessThan(k);
      expect(k, `block ${i}`).toBeLessThan(c);
    }
  });
  it("the assets arrive one after another: the next branch starts after the last entry", () => {
    for (const i of [0, 1]) {
      const c = firstShown("ISSUED_LIST", (r) => r.islChips[i].visible);
      const nb = firstShown("ISSUED_LIST", (r) => r.islBranches[i + 1].visible);
      expect(c).toBeLessThan(nb);
    }
  });
  it("the three blocks are three different shapes, and each entry carries its block's shape", () => {
    const rig = mount("ISSUED_LIST", 1).rig;
    const blocks = rig.islBlocks.map((h) => h.children[1].geometry.type);
    expect(blocks).toEqual(["OctahedronGeometry", "CylinderGeometry", "DodecahedronGeometry"]);
    expect(rig.islChips.map((c) => c.children[1].geometry.type)).toEqual(blocks);
  });
  it("the list has as many entries as there are blocks shown", () => {
    const at = sweep("ISSUED_LIST");
    for (const u of us(100)) {
      const rig = at(u);
      const blocks = rig.islBlocks.filter((b) => b.visible).length;
      const chips = rig.islChips.filter((c) => c.visible).length;
      expect(chips, `@${u}`).toBeLessThanOrEqual(blocks);
      expect(blocks - chips, `@${u}`).toBeLessThanOrEqual(1);
    }
    const end = mount("ISSUED_LIST", 1).rig;
    expect(end.islBlocks.filter((b) => b.visible)).toHaveLength(3);
    expect(end.islChips.filter((c) => c.visible)).toHaveLength(3);
  });
});

describe("CROSS_LINK", () => {
  const MATCH = 1;
  it("the match shows only after the second step: the packet reaches the list before the frame and the tick", () => {
    const early = mount("CROSS_LINK", 0.6).rig;
    expect(early.crlPacket2.visible).toBe(true);
    expect(early.crlRing.visible).toBe(false);
    expect(early.crlTick.visible).toBe(false);
    const mid = mount("CROSS_LINK", 0.75).rig;
    expect(mid.crlPacket2.visible).toBe(false);
    expect(mid.crlRing.visible).toBe(true);
    expect(mid.crlTick.visible).toBe(false);
    expect(mount("CROSS_LINK", 0.9).rig.crlTick.visible).toBe(true);
  });
  it("the two packets run one after another, never together", () => {
    const at = sweep("CROSS_LINK");
    for (const u of us(200)) {
      const rig = at(u);
      expect(Number(rig.crlPacket1.visible) + Number(rig.crlPacket2.visible), `@${u}`).toBeLessThanOrEqual(1);
    }
  });
  it("the creator pulses once the first packet has arrived", () => {
    expect(mount("CROSS_LINK", 0.3).rig.crlCreator.scale.x).toBeCloseTo(1, 2);
    expect(mount("CROSS_LINK", 0.48).rig.crlCreator.scale.x).toBeGreaterThan(1.2);
  });
  it("the lit chip has the same shape mark as the token, and the second token matches no chip", () => {
    const rig = mount("CROSS_LINK", 1).rig;
    const tokenA = rig.crlTokenA.children[1].geometry.type;
    const tokenB = rig.crlTokenB.children[1].geometry.type;
    const chips = rig.crlChips.map((c) => c.children[1].geometry.type);
    expect(chips[MATCH]).toBe(tokenA);
    expect(chips.filter((t) => t === tokenA)).toHaveLength(1);
    expect(chips).not.toContain(tokenB);
    expect(rig.crlRing.position.y).toBeCloseTo(rig.crlChips[MATCH].position.y, 6);
  });
  it("nothing ever reaches the second token: no packet, frame or tick near its row", () => {
    const at = sweep("CROSS_LINK");
    for (const u of us(200)) {
      const rig = at(u);
      const bY = rig.crlTokenB.position.y;
      for (const o of [rig.crlPacket1, rig.crlPacket2, rig.crlRing, rig.crlTick]) {
        if (o.visible) expect(Math.abs(o.position.y - bY), `@${u}`).toBeGreaterThan(0.3);
      }
    }
  });
});

describe("asset list rigs: frame and tint", () => {
  const visibleMeshes = (scene, fn) => scene.traverse((o) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return;
    if (o.isMesh) fn(o);
  });
  it("nothing sits in the caption area (below y = 0.4) except the label sprites", () => {
    for (const id of ASSET_RIGS) for (const u of [0.3, 0.6, 0.9, 1]) {
      const { scene } = mount(id, u);
      visibleMeshes(scene, (o) => {
        const box = new THREE.Box3().setFromObject(o);
        if (!box.isEmpty()) expect(box.min.y, `${id} @${u}`).toBeGreaterThan(0.4);
      });
    }
  });
  it("nothing runs past the frame edge", () => {
    for (const id of ASSET_RIGS) for (const u of [0.3, 0.6, 0.9, 1]) {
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
    for (const id of ASSET_RIGS) for (const hex of Object.values(ACCENTS)) for (const u of [0.4, 0.7, 0.9, 1]) {
      const { scene } = mount(id, u, hex);
      visibleMeshes(scene, (o) => {
        if (o.material?.isMeshBasicMaterial) expect(lum(o.material.color)).toBeLessThanOrEqual(TINT_CEILING + 1e-6);
      });
    }
  }, 60000);
});
