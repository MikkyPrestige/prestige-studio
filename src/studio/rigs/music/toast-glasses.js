import * as THREE from "three";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { addPath, beatLevel, clamp01, makeConfetti } from "../party-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// Two glasses swing in, clink in the middle and throw a splash.
const BOWL = [[-0.36, 1.25], [-0.3, 0.45], [-0.12, 0.2], [-0.04, 0.14], [-0.04, -0.75], [-0.3, -0.85], [0.3, -0.85], [0.04, -0.75], [0.04, 0.14], [0.12, 0.2], [0.3, 0.45], [0.36, 1.25], [-0.36, 1.25]];

function buildToast(rig) {
  rig.toastGroup.visible = false;
  rig.toast = twoShapes(rig.toastGroup, (g, wide) => {
  const glasses = [-1, 1].map((side) => {
    const glass = new THREE.Group();
    addPath(rig, glass, BOWL, 7);
    const drink = new THREE.Shape([[-0.26, 0.85], [-0.24, 0.5], [-0.09, 0.27], [0.09, 0.27], [0.24, 0.5], [0.26, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)));
    glass.add(new THREE.Mesh(new THREE.ShapeGeometry(drink), rig.tintMat(0.75)));
    addPath(rig, glass, [[-0.29, 0.86], [-0.1, 0.92], [0.08, 0.82], [0.29, 0.88]], 5);
    const bubbles = Array.from({ length: 5 }, () => {
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), rig.tintMat(1.6));
      b.position.z = 0.02;
      glass.add(b);
      return b;
    });
    g.add(glass);
    return { glass, side, bubbles };
  });
  const rays = Array.from({ length: 9 }, (_, i) => {
    const ray = new THREE.Group();
    ray.position.y = 1.35;
    ray.rotation.z = -1.35 + (i / 8) * 2.7;
    addPath(rig, ray, [[0, 0.22], [0, i % 2 ? 0.5 : 0.72]], 7);
    g.add(ray);
    return ray;
  });
  const drops = Array.from({ length: 10 }, () => {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), rig.tintMat(LIT_GLOW));
    g.add(drop);
    return drop;
  });
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.14, 4), rig.tintMat(SURFACE_GLOW));
  star.position.set(0, 1.35, 0.1);
  g.add(star);
  // wide: friends raising theirs on both sides
  const friends = !wide ? [] : [-2.9, -1.9, 1.9, 2.9].map((x, i) => {
    const copy = glasses[x < 0 ? 0 : 1].glass.clone();
    copy.scale.setScalar(Math.abs(x) > 2.5 ? 0.6 : 0.75);
    g.add(copy);
    return { copy, x, i };
  });
  return { glasses, rays, drops, star, friends, confetti: makeConfetti(rig, g, wide ? 70 : 30, wide ? 3.8 : 1.45) };
  });
}

export const parts = [{ name: "ToastGlasses", group: "toastGroup", build: buildToast }];

export const entries = {
  TOAST_GLASSES: {
    category: "music",
    summary: "Two glasses swing together and clink on the beat, with a splash of light and drops flying off the rim. For cheers, thanks and celebrations.",
    params: [],
    update(rig, ctx) {
      const { t, local } = ctx;
      rig.toastGroup.visible = true;
      const level = beatLevel(ctx);
      const { glasses, rays, drops, star, friends, confetti } = shapeFor(rig, rig.toast);
      // one clink every 1.1 s: apart, together, a small bounce
      const f = (local % 1.12) / 1.12;
      const apart = f < 0.3 ? 1 - f / 0.3 : Math.min(1, (f - 0.3) / 0.7);
      glasses.forEach(({ glass, side, bubbles }) => {
        glass.position.set(side * (0.42 + 0.34 * apart), -0.05 - 0.08 * apart, 0);
        glass.rotation.z = side * (0.3 - 0.22 * apart);
        glass.scale.setScalar(1.05 + 0.05 * level);
        bubbles.forEach((b, i) => {
          const p = (t * 0.7 + i * 0.21 + side * 0.1 + 1) % 1;
          b.position.x = 0.11 * Math.sin(i * 2.4 + t * 2);
          b.position.y = 0.3 + p * 0.5;
        });
      });
      friends.forEach(({ copy, x, i }) => {
        copy.position.set(x, -0.35 + 0.22 * Math.abs(Math.sin(local * 2.8 + i * 1.3)) + 0.1 * level, -0.1);
        copy.rotation.z = (x < 0 ? -1 : 1) * 0.22;
      });
      const hit = clamp01(1 - Math.abs(f - 0.36) / 0.24);
      rays.forEach((ray) => {
        ray.visible = hit > 0;
        ray.scale.setScalar(0.6 + 0.5 * hit + 0.2 * level);
      });
      star.visible = hit > 0;
      star.scale.setScalar(0.5 + 1.3 * hit);
      star.rotation.z = t * 2;
      drops.forEach((drop, i) => {
        const p = clamp01((f - 0.3) / 0.55);
        const a = -1.2 + (i / 9) * 2.4;
        drop.visible = p > 0 && p < 1;
        drop.position.set(Math.sin(a) * p * 1.25, 1.35 + Math.cos(a) * p * 1.0 - p * p * 0.9, 0.1);
      });
      confetti(t, 0.3 + 0.7 * level);
    },
  },
};
