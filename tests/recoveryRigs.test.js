import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The social recovery rigs: each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const RECOVERY_RIGS = ["PROFILE_SURVIVES", "GUARDIAN_THRESHOLD", "RECOVERY_KEY_SCOPE"];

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
    dark.psKeys[0].traverse((o) => { if (o.isMesh && o.material === dark.obsidianMat) darkMeshes++; });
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
  });
});
