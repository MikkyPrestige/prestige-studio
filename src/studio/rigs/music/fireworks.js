import * as THREE from "three";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

// Rockets climb and burst one after another across the sky.
const SHOTS = [
  // [x, y, size, delay]
  [-0.7, 1.15, 0.72, 0], [0.75, 0.45, 0.66, 0.28], [-0.35, -0.45, 0.55, 0.52], [0.45, 1.6, 0.6, 0.76],
];
const WIDE_SHOTS = [
  [-2.7, 0.75, 0.82, 0], [2.6, 0.95, 0.86, 0.2], [-0.95, 0.25, 0.7, 0.45], [1.0, -0.2, 0.62, 0.66], [0.15, 1.15, 0.78, 0.84], [-3.0, -0.35, 0.52, 0.34], [3.1, -0.3, 0.55, 0.58],
];
const SPOKES = 16;
const PERIOD = 1.7;

function buildFireworks(rig) {
  rig.fireGroup.visible = false;
  rig.fire = twoShapes(rig.fireGroup, (g, wide) => {
  const list = wide ? WIDE_SHOTS : SHOTS;
  const shots = list.map(() => {
    const rocket = new THREE.Group();
    addPath(rig, rocket, [[0, 0], [0, -0.34]], 6);
    const burst = new THREE.Group();
    const spokes = Array.from({ length: SPOKES }, (_, i) => {
      const spoke = new THREE.Group();
      spoke.rotation.z = (i / SPOKES) * Math.PI * 2;
      const line = addPath(rig, spoke, [[0, 0.55], [0, i % 2 ? 0.82 : 1]], 6);
      const tip = new THREE.Mesh(new THREE.CircleGeometry(0.055, 10), rig.tintMat(LIT_GLOW));
      tip.position.y = i % 2 ? 0.92 : 1.1;
      spoke.add(tip);
      burst.add(spoke);
      return { spoke, line, tip };
    });
    g.add(rocket, burst);
    return { rocket, burst, spokes };
  });
  return { shots, list };
  });
}

export const parts = [{ name: "Fireworks", group: "fireGroup", build: buildFireworks }];

export const entries = {
  FIREWORKS: {
    category: "music",
    summary: "Rockets climb and burst one after another, bigger when the song is louder. For New Year, a finale or a big announcement.",
    params: [],
    update(rig, ctx) {
      const { local } = ctx;
      rig.fireGroup.visible = true;
      const level = beatLevel(ctx);
      const { shots, list } = shapeFor(rig, rig.fire);
      shots.forEach(({ rocket, burst, spokes }, k) => {
        const [x, y, size, delay] = list[k];
        // already under way when the cue starts, so the sky is never empty
        const f = ((local + PERIOD * (1 - delay) + 0.45) % PERIOD) / PERIOD;
        const climb = clamp01(f / 0.22);
        rocket.visible = f < 0.22;
        rocket.position.set(x, y - 1.3 * (1 - climb) * (1 - climb), 0);
        const p = clamp01((f - 0.22) / 0.78);
        burst.visible = f >= 0.22 && p < 0.92;
        burst.position.set(x, y - 0.18 * p * p, 0);
        burst.rotation.z = k * 0.4 + p * 0.25;
        const r = size * (1 - Math.pow(1 - p, 3)) * (0.9 + 0.22 * level);
        burst.scale.setScalar(Math.max(0.001, r));
        spokes.forEach(({ line, tip }) => {
          line.visible = p < 0.6;
          tip.scale.setScalar((1 - p) * 1.6 / Math.max(0.3, r));
        });
      });
    },
  },
};
