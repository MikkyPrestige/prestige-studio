import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";

const rig = moodRig(
  "BOWED_CELLO",
  "A cello played by a moving bow, its sound spreading to both sides. For strings, piano and slow feeling.",
  (rig, g, wide) => {
    const half = [[0, 1.05], [0.34, 1.0], [0.5, 0.75], [0.46, 0.45], [0.24, 0.3], [0.22, 0.05], [0.44, -0.08], [0.66, -0.45], [0.6, -0.85], [0.34, -1.05], [0, -1.1]];
    const body = new THREE.Group();
    body.position.y = 0.2;
    g.add(body);
    addPath(rig, body, half, 7);
    addPath(rig, body, half.map(([x, y]) => [-x, y]), 7);
    addPath(rig, body, [[0, 1.05], [0, 1.6]], 9);
    addPath(rig, body, ellipse(0, 1.75, 0.14), 6);
    for (const x of [-0.09, 0, 0.09]) addPath(rig, body, [[x * 0.5, 1.6], [x, -0.75]], 2);
    addPath(rig, body, [[-0.18, -0.55], [0.18, -0.55]], 5);
    const bow = new THREE.Group();
    body.add(bow);
    addPath(rig, bow, [[-1.15, -0.45], [1.15, 0.05]], 8, false, 0.2);
    addPath(rig, bow, [[-1.15, -0.55], [1.15, -0.05]], 2, true, 0.2);
    const waves = times(3, (i) => [-1, 1].map((side) => addPath(rig, g, times(13, (k) => {
      const a = -0.6 + (k / 12) * 1.2;
      return [side * Math.cos(a) * (0.95 + i * (wide ? 0.75 : 0.22)), 0.3 + Math.sin(a) * 0.95];
    }), 4, i > 0)));
    return { bow, waves };
  },
  ({ bow, waves }, { t }, level) => {
    bow.position.x = Math.sin(t * 1.5) * 0.35;
    waves.forEach((pair, i) => pair.forEach((line) => { line.visible = frac(t * 0.6 - i / 3) < 0.25 + 0.7 * level; }));
  },
);

export const { parts, entries } = rig;
