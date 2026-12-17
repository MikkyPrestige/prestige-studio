import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The follow graph rigs (LSP26): each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const FOLLOW_RIGS = ["FOLLOW_REGISTRY", "TWO_LISTS", "FOLLOW_CALL"];

function mount(id, u, accent = "#3DD6F5", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

describe("FOLLOW_REGISTRY", () => {
  it("the contract is in first, then the three apps link to it one after another", () => {
    const at = (u) => mount("FOLLOW_REGISTRY", u).rig;
    expect(at(0.1).frHub.scale.x).toBeGreaterThan(0.5);
    expect(at(0.1).frLinks.every((l) => l.scale.x < 0.01)).toBe(true);
    const mid = at(0.42);
    expect(mid.frLinks[0].scale.x).toBeGreaterThan(0.9);
    expect(mid.frLinks[2].scale.x).toBeLessThan(0.1);
    const done = at(0.7);
    done.frLinks.forEach((l) => expect(l.scale.x).toBeGreaterThan(0.99));
    done.frApps.forEach((a) => expect(a.scale.x).toBeGreaterThan(0.99));
  });
  it("every link starts at the same contract block, and the apps are different shapes", () => {
    const rig = mount("FOLLOW_REGISTRY", 0.9).rig;
    rig.frLinks.forEach((l) => {
      expect(l.position.x).toBeCloseTo(rig.frHub.position.x, 5);
      expect(l.position.y).toBeCloseTo(rig.frHub.position.y, 5);
    });
    const kids = rig.frApps.map((a) => a.children.length);
    expect(new Set(kids).size).toBe(3);
  });
  it("read packets only run once every app is linked", () => {
    expect(mount("FOLLOW_REGISTRY", 0.55).rig.frPackets.every((p) => !p.visible)).toBe(true);
    const run = mount("FOLLOW_REGISTRY", 0.85).rig;
    expect(run.frPackets.every((p) => p.visible)).toBe(true);
  });
});

describe("TWO_LISTS", () => {
  it("there are two lists of different length: three follows, four followers", () => {
    const rig = mount("TWO_LISTS", 1).rig;
    expect(rig.tlFollows).toHaveLength(3);
    expect(rig.tlFollowers).toHaveLength(4);
    rig.tlFollows.forEach((r) => expect(r.position.x).toBeLessThan(0));
    rig.tlFollowers.forEach((r) => expect(r.position.x).toBeGreaterThan(0));
  });
  it("the follows list builds first and the followers list after it", () => {
    const mid = mount("TWO_LISTS", 0.5).rig;
    expect(mid.tlFollows.every((r) => r.scale.x > 0.9)).toBe(true);
    expect(mid.tlFollowers.every((r) => r.scale.x < 0.01)).toBe(true);
    const done = mount("TWO_LISTS", 0.9).rig;
    expect(done.tlFollowers.every((r) => r.scale.x > 0.9)).toBe(true);
  });
  it("both arrows point toward -x: away from the profile on the follows side, at it on the followers side", () => {
    const rig = mount("TWO_LISTS", 1).rig;
    for (const a of [rig.tlArrowOut, rig.tlArrowIn]) {
      const tip = new THREE.Vector3(0, 1, 0).applyQuaternion(a.quaternion);
      expect(tip.x).toBeLessThan(-0.9);
    }
    expect(rig.tlArrowOut.position.x).toBeLessThan(0);
    expect(rig.tlArrowIn.position.x).toBeGreaterThan(0);
  });
});

describe("FOLLOW_CALL", () => {
  it("an entry appears for the profile, then one for the wallet, as each packet lands", () => {
    const early = mount("FOLLOW_CALL", 0.35).rig;
    expect(early.fcPktA.visible).toBe(true);
    expect(early.fcEntryA.scale.x).toBeLessThan(0.05);
    const mid = mount("FOLLOW_CALL", 0.52).rig;
    expect(mid.fcEntryA.scale.x).toBeGreaterThan(0.9);
    expect(mid.fcEntryB.scale.x).toBeLessThan(0.05);
    expect(mid.fcPktB.visible).toBe(true);
    const both = mount("FOLLOW_CALL", 0.68).rig;
    expect(both.fcEntryA.scale.x).toBeGreaterThan(0.9);
    expect(both.fcEntryB.scale.x).toBeGreaterThan(0.9);
  });
  it("the profile then unfollows: a dark packet goes up and only its own entry goes away", () => {
    const during = mount("FOLLOW_CALL", 0.8).rig;
    expect(during.fcPktC.visible).toBe(true);
    expect(during.fcEntryA.scale.x).toBeGreaterThan(0.9);
    const end = mount("FOLLOW_CALL", 1).rig;
    expect(end.fcEntryA.scale.x).toBeLessThan(0.05);
    expect(end.fcEntryB.scale.x).toBeGreaterThan(0.9);
  });
  it("the two senders are different shapes", () => {
    const rig = mount("FOLLOW_CALL", 0.5).rig;
    expect(rig.fcProfile.geometry.type).not.toBe(rig.fcWallet.geometry.type);
  });
});

describe("follow graph rigs: frame and tint", () => {
  it("nothing sits in the caption area (below y = 0.4) except the label sprites", () => {
    for (const id of FOLLOW_RIGS) {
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
    for (const id of FOLLOW_RIGS) {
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
