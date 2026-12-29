import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// Morning: the sun comes up over the horizon, spelling out GM as it rises.
const G = [[0.26, 0.24], [0.12, 0.38], [-0.14, 0.38], [-0.3, 0.2], [-0.3, -0.2], [-0.14, -0.38], [0.14, -0.38], [0.28, -0.22], [0.28, -0.02], [0.04, -0.02]];
const M = [[-0.34, -0.38], [-0.34, 0.38], [0, -0.06], [0.34, 0.38], [0.34, -0.38]];

function buildSunrise(rig) {
  rig.sunGroup.visible = false;
  const g = rig.sunGroup;
  const sun = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.82, 48, 0, Math.PI), rig.tintMat(SURFACE_GLOW));
  sun.add(disc);
  const rays = Array.from({ length: 9 }, (_, i) => {
    const ray = new THREE.Group();
    ray.rotation.z = -Math.PI / 2 + ((i + 0.5) / 9) * Math.PI;
    addPath(rig, ray, [[0, 1.0], [0, i % 2 ? 1.22 : 1.42]], 9);
    sun.add(ray);
    return ray;
  });
  g.add(sun);
  for (let i = 0; i < 4; i++) addPath(rig, g, [[-1.5 + i * 0.3, -0.75 - i * 0.24], [1.5 - i * 0.3, -0.75 - i * 0.24]], 7 - i, i > 1);
  const letters = [[G, -0.46], [M, 0.46]].map(([points, x]) => {
    const letter = new THREE.Group();
    addPath(rig, letter, points, 14);
    letter.position.set(x, 1.6, 0);
    g.add(letter);
    return letter;
  });
  const birds = Array.from({ length: 3 }, () => {
    const bird = new THREE.Group();
    addPath(rig, bird, [[-0.14, 0.06], [0, -0.02], [0.14, 0.06]], 5);
    g.add(bird);
    return bird;
  });
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.07, 4), rig.tintMat(LIT_GLOW));
  g.add(glint);
  rig.sunrise = { sun, rays, letters, birds, glint };
}

export const parts = [{ name: "GmSunrise", group: "sunGroup", build: buildSunrise }];

export const entries = {
  GM_SUNRISE: {
    category: "music",
    summary: "The sun rises over the horizon with its rays out, and a big GM drops in above it. For good mornings and new beginnings.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.sunGroup.visible = true;
      const level = beatLevel(ctx);
      const { sun, rays, letters, birds, glint } = rig.sunrise;
      const up = 1 - Math.pow(1 - clamp01(u / 0.55), 3);
      sun.position.y = -0.72;
      sun.scale.set(0.45 + 0.55 * up, Math.max(0.05, up), 1);
      rays.forEach((ray, i) => ray.scale.setScalar(0.92 + (i % 2 === Math.floor(t * 3.5) % 2 ? 0.16 : 0.04) * level));
      letters.forEach((letter, i) => {
        const p = clamp01((u - 0.12 - i * 0.12) / 0.2);
        letter.visible = p > 0;
        letter.position.y = 1.35 + 0.9 * (1 - p) * (1 - p);
        letter.scale.setScalar(Math.max(0.001, p * (1 + 0.08 * level)));
      });
      birds.forEach((bird, i) => {
        bird.position.set(-1.3 + ((t * 0.16 + i * 0.34) % 1) * 2.6, 0.62 - i * 0.16 + 0.05 * Math.sin(t * 4 + i), 0);
        bird.scale.y = 0.4 + 0.6 * Math.abs(Math.sin(t * 5 + i));
      });
      glint.position.set(0.95 * Math.cos(t), -1.1 - 0.2 * Math.abs(Math.sin(t)), 0);
    },
  },
};
