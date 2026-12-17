import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The four rigs made for "Assets explained": each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function mount(id, u, accent = "#FF2975", end = 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end, params: {} }, u, u * end, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}

describe("COIN_VS_ITEM", () => {
  it("the coins split into two piles and merge back; the one item never splits", () => {
    const spread = (rig) => Math.max(...rig.cvCoins.map((c) => c.position.x)) - Math.min(...rig.cvCoins.map((c) => c.position.x));
    const together = mount("COIN_VS_ITEM", 0).rig;
    const apart = mount("COIN_VS_ITEM", 0.25).rig;
    const merged = mount("COIN_VS_ITEM", 0.5).rig;
    expect(spread(apart)).toBeGreaterThan(spread(together) + 0.6);
    expect(spread(merged)).toBeCloseTo(spread(together), 5);
    expect(apart.cvItem.position.toArray()).toEqual(together.cvItem.position.toArray());
    expect(apart.cvCoins).toHaveLength(4);
  });
});

describe("TOKEN_CARD", () => {
  it("name, creators, the link and then the file it points to appear in that order", () => {
    const at = (u) => mount("TOKEN_CARD", u).rig;
    expect(at(0.02).tcName.scale.x).toBeLessThan(0.2);
    expect(at(0.3).tcName.scale.x).toBeCloseTo(1, 5);
    expect(at(0.4).tcLink.scale.x).toBeLessThan(0.01);
    expect(at(0.4).tcCreators.every((d) => d.scale.x > 0.5)).toBe(true);
    expect(at(0.5).tcLink.scale.x).toBeGreaterThan(0.1);
    expect(at(0.5).tcFile.scale.x).toBeLessThan(0.01);
    expect(at(1).tcFile.scale.x).toBeCloseTo(1, 5);
    expect(at(1).tcPointer.scale.x).toBeCloseTo(1, 5);
  });
  it("the file sits outside the card, to the right of it", () => {
    const rig = mount("TOKEN_CARD", 1).rig;
    expect(rig.tcFile.position.x - 0.375).toBeGreaterThan(rig.tcLink.position.x + 0.6 - 1e-6);
  });
});

describe("PROFILE_SHELVES", () => {
  it("made tokens slide in from the left, received ones from the right, each to its own shelf", () => {
    const early = mount("PROFILE_SHELVES", 0.05).rig;
    const done = mount("PROFILE_SHELVES", 1).rig;
    expect(early.shMade[0].position.x).toBeLessThan(-2);
    expect(early.shGot[0].position.x).toBeGreaterThan(2);
    done.shMade.forEach((m, i) => expect(m.position.x).toBeCloseTo([-0.85, 0, 0.85][i], 5));
    done.shGot.forEach((m, i) => expect(m.position.x).toBeCloseTo([-0.85, 0, 0.85][i], 5));
    expect(done.shMade[0].position.y).toBeGreaterThan(done.shGot[0].position.y + 0.8);
  });
});

describe("RECEIVER_REACT", () => {
  it("the token lands first, then the profile pulses, then a reply travels back to the sender", () => {
    const land = mount("RECEIVER_REACT", 0.35).rig;
    expect(Math.hypot(land.rrToken.position.x - land.rrProfile.position.x, land.rrToken.position.y - land.rrProfile.position.y)).toBeLessThan(0.05);
    const quiet = mount("RECEIVER_REACT", 0.2).rig;
    const pulsing = mount("RECEIVER_REACT", 0.47).rig;
    expect(quiet.rrProfile.scale.x).toBeCloseTo(1, 5);
    expect(pulsing.rrProfile.scale.x).toBeGreaterThan(1.1);
    expect(quiet.rrReply.visible).toBe(false);
    const back = mount("RECEIVER_REACT", 0.72).rig;
    expect(back.rrReply.visible).toBe(true);
    expect(back.rrReply.position.x).toBeLessThan(back.rrProfile.position.x);
    expect(mount("RECEIVER_REACT", 1).rig.rrSender.scale.x).toBeCloseTo(1, 5);
  });
});

describe("gold stays gold in the four Assets rigs", () => {
  it("every lit material stays at or under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of ["COIN_VS_ITEM", "TOKEN_CARD", "PROFILE_SHELVES", "RECEIVER_REACT"]) {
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
