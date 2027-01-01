import * as THREE from "three";
import { moodRig, reshape, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";

const rig = moodRig(
  "WARM_CUP",
  "A warm cup with steam curling up from it. For a morning, a pause or something small and good.",
  (rig, g, wide) => {
    const cup = new THREE.Group();
    cup.position.y = -0.15;
    g.add(cup);
    addPath(rig, cup, [[-0.72, 0.5], [-0.55, -0.55], [-0.38, -0.7], [0.38, -0.7], [0.55, -0.55], [0.72, 0.5]], 8);
    addPath(rig, cup, ellipse(0, 0.5, 0.72, 0.14), 7);
    addPath(rig, cup, ellipse(0, 0.48, 0.56, 0.09), 2, true);
    addPath(rig, cup, times(13, (i) => [0.65 + Math.sin((Math.PI * i) / 12) * 0.45, 0.25 - (i / 12) * 0.6]), 7);
    addPath(rig, cup, ellipse(0, -0.78, 1.05, 0.14), 4, true);
    const steam = times(3, (i) => addPath(rig, cup, times(17, (k) => [(i - 1) * 0.32, 0.7 + k * 0.07]), 5));
    const sides = !wide ? [] : [-1, 1].map((side) => {
      const one = new THREE.Group();
      one.position.set(side * 2.45, -0.6, 0);
      g.add(one);
      addPath(rig, one, [[-1.0, -0.35], [1.0, -0.35]], 4, true);
      if (side < 0) { // a teaspoon
        addPath(rig, one, ellipse(-0.55, -0.12, 0.3, 0.16), 6);
        addPath(rig, one, [[-0.25, -0.12], [0.8, -0.12]], 7);
      } else { // two biscuits
        for (const [x, y] of [[-0.2, -0.05], [0.35, 0.12]]) {
          addPath(rig, one, ellipse(x, y, 0.38, 0.19), 6);
          addPath(rig, one, ellipse(x, y, 0.2, 0.09), 2, true);
        }
      }
      return one;
    });
    return { steam, sides };
  },
  ({ steam, sides }, { t }, level) => {
    steam.forEach((line, i) => reshape(line, times(17, (k) => [(i - 1) * 0.32 + Math.sin(k * 0.55 - t * 2.2 + i * 2) * 0.14 * (k / 16 + 0.25), 0.7 + k * (0.055 + 0.02 * level)])));
    sides.forEach((one, i) => { one.position.y = -0.6 + Math.sin(t * 1.4 + i * 3) * 0.03; });
  },
);

export const { parts, entries } = rig;
