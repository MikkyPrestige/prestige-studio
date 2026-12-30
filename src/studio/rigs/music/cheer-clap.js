import * as THREE from "three";
import { addPath, beatLevel, makeConfetti } from "../party-kit.js";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// Hands clap on the beat and light bursts from where they meet.

// one open hand, wrist at the bottom, four rounded fingers and a thumb
const finger = (x, top) => Array.from({ length: 7 }, (_, i) => {
  const a = Math.PI - (i / 6) * Math.PI;
  return [x + Math.cos(a) * 0.095, top + Math.sin(a) * 0.095];
});
const HAND = [
  [-0.3, -0.82], [-0.38, -0.4], [-0.7, -0.08], [-0.73, 0.08], [-0.6, 0.15], [-0.38, -0.02],
  [-0.38, 0.2], ...finger(-0.285, 0.62), ...finger(-0.095, 0.82), ...finger(0.095, 0.86), ...finger(0.285, 0.7),
  [0.38, -0.3], [0.3, -0.82], [-0.3, -0.82],
];

function buildCheerClap(rig) {
  rig.cheerClapGroup.visible = false;
  rig.cheerClap = twoShapes(rig.cheerClapGroup, (g, wide) => {
    const pairs = (wide ? [[-2.6, -0.3, 0.7], [0, 0, 1], [2.6, -0.3, 0.7]] : [[0, 0, 1]]).map(([x, y, size], k) => {
      const pair = new THREE.Group();
      pair.position.set(x, y, 0);
      pair.scale.setScalar(size);
      const hands = [-1, 1].map((side) => {
        const hand = new THREE.Group();
        const points = HAND.map(([px, py]) => [-side * px, py]); // thumbs point outward
        const fill = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points.map(([px, py]) => new THREE.Vector2(px, py)))), rig.tintMat(side < 0 ? 0.75 : 0.5));
        fill.position.z = side < 0 ? 0 : -0.04;
        hand.add(fill);
        addPath(rig, hand, points, 6, false, fill.position.z + 0.01);
        addPath(rig, hand, [[-side * -0.4, -0.98], [-side * 0.4, -0.98]], 11);
        pair.add(hand);
        return { hand, side };
      });
      const rays = Array.from({ length: 7 }, (_, i) => {
        const ray = new THREE.Group();
        ray.rotation.z = -1.3 + (i / 6) * 2.6;
        ray.position.y = 0.75;
        addPath(rig, ray, [[0, 0.3], [0, i % 2 ? 0.55 : 0.78]], 7);
        pair.add(ray);
        return ray;
      });
      const flash = new THREE.Mesh(new THREE.CircleGeometry(0.22, 4), rig.tintMat(LIT_GLOW));
      flash.position.set(0, 0.75, 0.1);
      pair.add(flash);
      g.add(pair);
      return { hands, rays, flash, k };
    });
    return { pairs, confetti: makeConfetti(rig, g, wide ? 60 : 24, wide ? 3.8 : 1.45) };
  });
}

export const parts = [{ name: "CheerClap", group: "cheerClapGroup", build: buildCheerClap }];

export const entries = {
  CHEER_CLAP: {
    category: "music",
    summary: "Two open hands clap together and light bursts from where they meet. Wide video has three pairs. For applause, cheers and hype.",
    params: [],
    update(rig, ctx) {
      rig.cheerClapGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.cheerClap);
      const { local, t } = ctx;
      s.pairs.forEach(({ hands, rays, flash, k }) => {
        const f = ((local + k * 0.19) % 0.57) / 0.57;
        const apart = f < 0.25 ? f / 0.25 : 1 - (f - 0.25) / 0.75;
        hands.forEach(({ hand, side }) => {
          hand.position.x = side * (0.42 + 0.4 * apart);
          hand.rotation.z = side * (0.3 + 0.12 * apart);
        });
        const hit = apart < 0.4;
        flash.visible = hit;
        flash.position.set(0, 1.0, 0.1);
        flash.scale.setScalar(0.7 + 0.8 * level);
        flash.rotation.z = t * 2;
        rays.forEach((ray) => {
          ray.visible = hit;
          ray.scale.setScalar(0.85 + 0.25 * level + 0.2 * (1 - apart / 0.4));
        });
      });
      s.confetti(t, 0.3 + 0.7 * level);
    },
  },
};
