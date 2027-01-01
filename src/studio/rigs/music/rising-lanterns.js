import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { addMesh, ellipse } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "RISING_LANTERNS",
  "Paper lanterns drifting up and glowing brighter with the song. For a quiet lift or a wish.",
  (rig, g, wide) => {
    const n = wide ? 11 : 7;
    const lanterns = times(n, (i) => {
      const one = new THREE.Group();
      const r = 0.17 + 0.11 * ((i * 5) % 3) / 2;
      addPath(rig, one, ellipse(0, 0, r, r * 1.25), 5);
      addPath(rig, one, ellipse(0, 0, r * 0.45, r * 1.25), 2, true);
      addPath(rig, one, [[-r * 0.6, r * 1.3], [r * 0.6, r * 1.3]], 6);
      addPath(rig, one, [[0, -r * 1.25], [0, -r * 1.8]], 3);
      const flame = addMesh(one, new THREE.SphereGeometry(r * 0.28, 16, 10), rig.tintMat(LIT_GLOW));
      g.add(one);
      return { one, flame, x: ((i + 0.5) / n - 0.5) * (wide ? 7 : 2.6), phase: frac(i * 0.618) };
    });
    return { lanterns };
  },
  ({ lanterns }, { t }, level) => {
    lanterns.forEach(({ one, flame, x, phase }, i) => {
      const f = frac(phase + t * 0.07);
      one.position.set(x + Math.sin(t * 0.8 + i) * 0.1, -1.0 + f * 2.9, 0);
      one.scale.setScalar(Math.min(1, 0.35 + f * 3, (1 - f) * 5));
      flame.scale.setScalar(0.8 + 0.8 * level);
    });
  },
);

export const { parts, entries } = rig;
