import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The social recovery rigs: each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const RECOVERY_RIGS = ["PROFILE_SURVIVES", "GUARDIAN_THRESHOLD", "RECOVERY_KEY_SCOPE", "GUARDIAN_PICKS", "KEY_SWAP", "SAME_ADDRESS"];

function mount(id, u, accent = "#FF2975", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

describe("PROFILE_SURVIVES", () => {
  it("one key is lost: it goes dark and leaves, and its link to the core is cut, while the others stay", () => {
    const before = mount("PROFILE_SURVIVES", 0.42).rig;
    const after = mount("PROFILE_SURVIVES", 0.95).rig;
    const dist = (rig, i) => Math.hypot(rig.psKeys[i].position.x, rig.psKeys[i].position.y - 1.05);
    expect(dist(before, 0)).toBeCloseTo(0.95, 1);
    expect(after.psKeys[0].scale.x).toBeLessThan(0.05); // gone
    expect(after.psSpokes[0].scale.x).toBeLessThan(0.01); // its link is cut
    for (const i of [1, 2, 3]) {
      expect(after.psKeys[i].scale.x).toBeCloseTo(1, 5); // the others are untouched
      expect(after.psSpokes[i].scale.x).toBeCloseTo(1, 5);
      expect(dist(after, i)).toBeCloseTo(0.95, 1);
    }
  });
  it("the key goes dark before it leaves, and the core never changes", () => {
    const dark = mount("PROFILE_SURVIVES", 0.62).rig; // after the loss, before the drift is done
    let darkMeshes = 0;
    dark.psKeys[0].userData.parts.forEach((o) => { if (o.material === dark.obsidianMat) darkMeshes++; });
    expect(darkMeshes).toBeGreaterThan(0);
    for (const u of [0.3, 0.55, 0.75, 1]) {
      const { rig } = mount("PROFILE_SURVIVES", u);
      expect(rig.psCore.visible).toBe(true);
      expect(rig.psCore.scale.x).toBeGreaterThan(0.9);
      expect(rig.psCore.position.toArray()).toEqual([0, 1.05, 0]);
    }
    expect(mount("PROFILE_SURVIVES", 0.4).rig.psHalo.scale.x).toBeLessThan(0.01);
    expect(mount("PROFILE_SURVIVES", 1).rig.psHalo.scale.x).toBeCloseTo(1, 5);
  });
});

describe("GUARDIAN_THRESHOLD", () => {
  it("five guardians, a five-cell meter, and a marker that settles after the third cell", () => {
    const { rig } = mount("GUARDIAN_THRESHOLD", 1);
    expect(rig.gtGuardians).toHaveLength(5);
    expect(rig.gtCells).toHaveLength(5);
    expect(rig.gtMarker.position.x).toBeGreaterThan(rig.gtCells[2].position.x);
    expect(rig.gtMarker.position.x).toBeLessThan(rig.gtCells[3].position.x);
    const early = mount("GUARDIAN_THRESHOLD", 0.52).rig;
    expect(early.gtMarker.position.x).toBeGreaterThan(rig.gtCells[4].position.x); // still arriving from the far side
  });
  it("only three guardians agree: three heads light and three cells fill, the other two stay dark", () => {
    const { rig } = mount("GUARDIAN_THRESHOLD", 1);
    const lit = rig.gtGuardians.map((g) => g.userData.head.material !== rig.obsidianMat);
    expect(lit).toEqual([true, true, true, false, false]);
    expect(rig.gtCells.map((c) => c.userData.fill.visible)).toEqual([true, true, true, false, false]);
    const before = mount("GUARDIAN_THRESHOLD", 0.6).rig;
    expect(before.gtGuardians.every((g) => g.userData.head.material === before.obsidianMat)).toBe(true);
    expect(before.gtCells.every((c) => !c.userData.fill.visible)).toBe(true);
  });
});

describe("RECOVERY_KEY_SCOPE", () => {
  it("five switches, all dark at first; only the two swap switches flip on, and the others never do", () => {
    const early = mount("RECOVERY_KEY_SCOPE", 0.5).rig;
    expect(early.rkRows).toHaveLength(5);
    early.rkRows.forEach((r) => expect(r.userData.knob.material).toBe(early.obsidianMat));
    const done = mount("RECOVERY_KEY_SCOPE", 1).rig;
    expect(done.rkRows.map((r) => r.userData.knob.material !== done.obsidianMat)).toEqual([true, true, false, false, false]);
    expect(done.rkRows.map((r) => r.userData.knob.position.x > 0.5)).toEqual([true, true, false, false, false]);
  });
  it("the swap arrows appear beside exactly the two lit rows, after they flip", () => {
    const early = mount("RECOVERY_KEY_SCOPE", 0.6).rig;
    early.rkArrows.forEach((a) => expect(a.scale.x).toBeLessThan(0.01));
    const done = mount("RECOVERY_KEY_SCOPE", 1).rig;
    expect(done.rkArrows).toHaveLength(2);
    done.rkArrows.forEach((a, k) => {
      expect(a.scale.x).toBeCloseTo(1, 5);
      expect(a.position.y).toBeCloseTo(done.rkRows[k].position.y, 5);
    });
  });
  it("the key itself never moves: it sleeps", () => {
    const a = mount("RECOVERY_KEY_SCOPE", 0.5).rig.rkKey.position.toArray();
    const b = mount("RECOVERY_KEY_SCOPE", 1, "#FF2975", 3.3).rig.rkKey.position.toArray();
    expect(a).toEqual(b);
  });
});

describe("gold stays gold in the social recovery rigs", () => {
  it("every lit material stays at or under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of RECOVERY_RIGS) {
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

describe("GUARDIAN_PICKS", () => {
  it("three of five guardians pick, one after another, each with a beam that ends on the same key", () => {
    const early = mount("GUARDIAN_PICKS", 0.2).rig;
    early.gpBeams.forEach((b) => expect(b.scale.x).toBeLessThan(0.01));
    const mid = mount("GUARDIAN_PICKS", 0.4).rig;
    const grown = mid.gpBeams.map((b) => b.scale.x > 0.5);
    expect(grown.filter(Boolean).length).toBeGreaterThanOrEqual(1);
    expect(grown.filter(Boolean).length).toBeLessThan(3);
    const done = mount("GUARDIAN_PICKS", 1).rig;
    expect(done.gpBeams).toHaveLength(3);
    const litHeads = done.gpGuardians.filter((g) => g.material !== done.obsidianMat).length;
    expect(litHeads).toBe(3);
    done.gpBeams.forEach((b) => {
      expect(b.scale.x).toBeCloseTo(1, 5);
      const end = [b.position.x + Math.cos(b.rotation.z) * b.userData.len / 2, b.position.y + Math.sin(b.rotation.z) * b.userData.len / 2];
      expect(end[0]).toBeCloseTo(done.gpKey.position.x, 1);
      expect(end[1]).toBeCloseTo(done.gpKey.position.y + 0.22, 1);
    });
  });
  it("the secret check comes after the picks: both tiles, then the equals sign", () => {
    const at = (u) => mount("GUARDIAN_PICKS", u).rig;
    expect(at(0.5).gpHash.scale.x).toBeLessThan(0.01);
    expect(at(0.74).gpHash.scale.x).toBeGreaterThan(0.5);
    expect(at(0.74).gpEqual.scale.x).toBeLessThan(0.01);
    expect(at(1).gpEqual.scale.x).toBeCloseTo(1, 5);
    expect(at(1).gpHash.scale.x).toBeCloseTo(at(1).gpSecret.scale.x, 5);
  });
});

describe("KEY_SWAP", () => {
  it("the old key is seated, slides out and goes dark; the new key then slides into the same slot", () => {
    const at = (u) => mount("KEY_SWAP", u).rig;
    const slotX = at(0).ksSlot.position.x;
    expect(at(0.25).ksOld.position.x).toBeCloseTo(slotX, 5);
    expect(at(0.6).ksOld.position.x).toBeLessThan(slotX - 1);
    const late = at(0.7);
    let dark = 0;
    late.ksOld.userData.parts.forEach((o) => { if (o.material === late.obsidianMat) dark++; });
    expect(dark).toBeGreaterThan(0);
    const early = at(0.25);
    let darkEarly = 0;
    early.ksOld.userData.parts.forEach((o) => { if (o.material === early.obsidianMat) darkEarly++; });
    expect(darkEarly).toBe(0); // still lit while seated
    expect(at(0.3).ksNew.visible).toBe(false);
    expect(at(0.6).ksNew.position.x).toBeGreaterThan(slotX);
    expect(at(1).ksNew.position.x).toBeCloseTo(slotX, 5);
  });
  it("the slot's pips are lit with a seated key and dark in between", () => {
    const at = (u) => mount("KEY_SWAP", u).rig;
    expect(at(0.25).ksPips.every((p) => p.visible)).toBe(true);
    expect(at(0.55).ksPips.every((p) => !p.visible)).toBe(true);
    expect(at(1).ksPips.every((p) => p.visible)).toBe(true);
  });
});

describe("SAME_ADDRESS", () => {
  it("the history line is drawn left to right through the swap marker and never breaks", () => {
    const at = (u) => mount("SAME_ADDRESS", u).rig;
    expect(at(0.2).saLine.scale.x).toBeLessThan(0.01);
    const half = at(0.6).saLine;
    expect(half.scale.x).toBeGreaterThan(0.3);
    expect(half.scale.x).toBeLessThan(0.7);
    const done = at(1);
    expect(done.saLine.scale.x).toBeCloseTo(1, 5);
    // the swap marker sits inside the line, with history dots on both sides of it
    const sx = done.saSwap.position.x;
    expect(done.saDots.some((d) => d.position.x < sx)).toBe(true);
    expect(done.saDots.some((d) => d.position.x > sx)).toBe(true);
    expect(done.saSwap.scale.x).toBeCloseTo(1, 5);
  });
  it("the address and the assets never move once they are in", () => {
    const a = mount("SAME_ADDRESS", 0.5).rig;
    const b = mount("SAME_ADDRESS", 1).rig;
    for (const k of ["saTag", "saCoin", "saItem", "saTile"]) expect(a[k].position.toArray(), k).toEqual(b[k].position.toArray());
  });
});
