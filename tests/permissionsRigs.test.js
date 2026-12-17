import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { TINT_CEILING } from "../src/studio/stage-constants.js";

// The three rigs made for "Permissions explained": each must draw what its line says.
const ACCENTS = { gold: "#D4AF37", cyan: "#3DD6F5", white: "#FFFFFF", pink: "#FF2975" };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function mount(id, u, accent = "#FF2975", t = u * 5) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 5, params: {} }, u, t, camera, null);
  scene.updateMatrixWorld(true);
  return { scene, rig };
}
const centre = (rig) => rig.asChest.position;

describe("APP_SCOPE", () => {
  it("the key goes round the outer ring writing posts, one after another", () => {
    const posts = (u) => mount("APP_SCOPE", u).rig.asPosts.map((p) => p.scale.x > 0.5);
    expect(posts(0.1).every((x) => !x)).toBe(true);
    const mid = posts(0.4).filter(Boolean).length;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(4);
    expect(posts(0.64).every((x) => x)).toBe(true);
    // the key travels on the outer ring while it writes
    for (const u of [0.2, 0.35, 0.5]) {
      const { rig } = mount("APP_SCOPE", u);
      const d = Math.hypot(rig.asKey.position.x - centre(rig).x, rig.asKey.position.y - centre(rig).y);
      expect(d, `u=${u}`).toBeCloseTo(1.0, 1);
    }
  });
  it("when it dives at the chest it is stopped by the barrier ring and goes back out", () => {
    const dist = (u) => { const { rig } = mount("APP_SCOPE", u); return Math.hypot(rig.asKey.position.x - centre(rig).x, rig.asKey.position.y - centre(rig).y); };
    let nearest = 9;
    for (let u = 0.6; u <= 1.0001; u += 0.02) nearest = Math.min(nearest, dist(u));
    expect(nearest).toBeGreaterThan(0.5); // never inside the barrier ring (radius 0.5)
    expect(nearest).toBeLessThan(0.8); // but it does get right up to it
    expect(dist(1)).toBeCloseTo(1.0, 1); // and ends back on the ring
  });
});

describe("AGENT_REVOKE", () => {
  it("packets flow agent to profile while the tether is whole, and stop when it is cut", () => {
    const at = (u) => mount("AGENT_REVOKE", u).rig;
    expect(at(0.4).arPacket.visible).toBe(true);
    expect(at(0.4).arKey.visible).toBe(true);
    expect(at(0.7).arPacket.visible).toBe(false);
  });
  it("after the cut the key falls, the agent drifts away and goes dark, and the profile stays", () => {
    const before = mount("AGENT_REVOKE", 0.45).rig;
    const after = mount("AGENT_REVOKE", 0.9).rig;
    expect(after.arAgent.position.x).toBeLessThan(before.arAgent.position.x - 0.8);
    expect(after.arEyes.every((e) => e.material === after.obsidianMat)).toBe(true);
    expect(before.arEyes.every((e) => e.material !== before.obsidianMat)).toBe(true);
    expect(mount("AGENT_REVOKE", 0.7).rig.arKey.position.y).toBeLessThan(before.arKey.position.y - 0.2);
    expect(after.arProfile.visible).toBe(true);
    expect(after.arProfile.scale.x).toBeCloseTo(1, 5);
    expect(after.arProfile.position.x).toBe(before.arProfile.position.x);
  });
});

describe("OWNER_ROOT", () => {
  it("the owner key is on top, the controllers hang from it and the profile is below them", () => {
    const { rig } = mount("OWNER_ROOT", 1);
    const ys = rig.orControllers.map((c) => c.position.y);
    expect(rig.orOwner.position.y).toBeGreaterThan(Math.max(...ys));
    expect(rig.orProfile.position.y).toBeLessThan(Math.min(...ys));
    expect(rig.orControllers).toHaveLength(3);
  });
  it("it builds from the top down: owner, controllers, then the profile, and packets run last", () => {
    const at = (u) => mount("OWNER_ROOT", u).rig;
    expect(at(0.1).orOwner.scale.x).toBeGreaterThan(0.2);
    expect(at(0.1).orControllers.every((c) => c.scale.x < 0.01)).toBe(true);
    expect(at(0.3).orControllers[0].scale.x).toBeGreaterThan(0.5);
    expect(at(0.3).orProfile.scale.x).toBeLessThan(0.01);
    expect(at(0.7).orProfile.scale.x).toBeCloseTo(1, 5);
    expect(at(0.5).orPacket.visible).toBe(false);
    expect(at(1).orPacket.visible).toBe(true);
  });
});

describe("gold stays gold in the three Permissions rigs", () => {
  it("every lit material stays at or under the tint ceiling for gold, cyan, white and pink", () => {
    for (const id of ["APP_SCOPE", "AGENT_REVOKE", "OWNER_ROOT"]) {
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
