import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { shapeFor, twoShapes } from "../stage-kit.js";
import {  } from "../../stage-constants.js";

// One glass held up under a rain cloud, and the light that breaks through.

function buildRainToast(rig) {
  rig.rainToastGroup.visible = false;
  rig.rainToast = twoShapes(rig.rainToastGroup, (g, wide) => {
    const cloud = new THREE.Group();
    addPath(rig, cloud, [[-0.95, 0], [-1.05, 0.22], [-0.9, 0.42], [-0.62, 0.44], [-0.45, 0.68], [-0.08, 0.76], [0.25, 0.62], [0.52, 0.7], [0.8, 0.48], [1.02, 0.34], [1.0, 0.08], [0.82, 0], [-0.95, 0]], 8);
    const clouds = (wide ? [[-2.5, 0.95, 1], [2.5, 0.9, 1.05], [0, 1.2, 0.8]] : [[0, 1.15, 1]]).map(([x, y, size]) => {
      const copy = cloud.clone();
      copy.position.set(x, y, 0);
      copy.scale.setScalar(size);
      g.add(copy);
      return { copy, x };
    });
    const xs = wide ? [-3.2, -2.8, -2.35, -1.9, -0.55, -0.15, 0.25, 0.6, 1.9, 2.35, 2.75, 3.15] : [-0.75, -0.42, -0.1, 0.25, 0.55, 0.8];
    const drops = xs.flatMap((x, i) => [0, 1].map((j) => {
      const drop = new THREE.Group();
      addPath(rig, drop, [[0.04, 0.1], [-0.02, -0.08]], 5);
      g.add(drop);
      return { drop, x, phase: (i * 0.31 + j * 0.5) % 1 };
    }));
    const glass = new THREE.Group();
    addPath(rig, glass, [[-0.42, 0.55], [-0.34, -0.18], [-0.14, -0.4], [-0.04, -0.46], [-0.04, -1.05], [-0.34, -1.14], [0.34, -1.14], [0.04, -1.05], [0.04, -0.46], [0.14, -0.4], [0.34, -0.18], [0.42, 0.55], [-0.42, 0.55]], 8);
    const drink = new THREE.Shape([[-0.31, 0.12], [-0.27, -0.15], [-0.1, -0.33], [0.1, -0.33], [0.27, -0.15], [0.31, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)));
    glass.add(new THREE.Mesh(new THREE.ShapeGeometry(drink), rig.tintMat(0.75)));
    g.add(glass);
    const rays = Array.from({ length: 11 }, (_, i) => {
      const ray = new THREE.Group();
      ray.rotation.z = -1.5 + (i / 10) * 3;
      addPath(rig, ray, [[0, 0.3], [0, i % 2 ? 0.55 : 0.8]], 7);
      g.add(ray);
      return ray;
    });
    return { clouds, drops, glass, rays };
  });
}

export const parts = [{ name: "RainToast", group: "rainToastGroup", build: buildRainToast }];

export const entries = {
  RAIN_TOAST: {
    category: "music",
    summary: "A single glass is raised while it rains from a cloud above, then the rain stops and light breaks out. For the hard days worth a toast too.",
    params: [],
    update(rig, ctx) {
      rig.rainToastGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.rainToast);
      const { u, t } = ctx;
      const clear = clamp01((u - 0.6) / 0.2);
      s.clouds.forEach(({ copy, x }, i) => { copy.position.x = x + 0.14 * Math.sin(t * 1.4 + i * 2) + (x >= 0 ? 1 : -1) * 0.7 * clear; });
      s.drops.forEach(({ drop, x, phase }) => {
        const y = 0.95 - ((phase + t * 1.1) % 1) * 2.3;
        drop.position.set(x, y, -0.3);
        drop.visible = clear < 0.5 && !(Math.abs(x) < 0.5 && y < 0.6);
      });
      const raise = clamp01(u / 0.45);
      s.glass.position.set(0, -0.45 + 0.45 * raise, 0.1);
      s.glass.rotation.z = -0.12 + 0.12 * raise;
      s.glass.scale.setScalar(1 + 0.08 * level);
      s.rays.forEach((ray) => {
        ray.visible = clear > 0;
        ray.position.set(0, s.glass.position.y + 0.55, 0);
        ray.scale.setScalar(0.5 + 0.55 * clear + 0.2 * level);
      });
    },
  },
};
