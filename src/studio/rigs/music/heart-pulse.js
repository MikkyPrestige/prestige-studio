import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";

const rig = moodRig(
  "HEART_PULSE",
  "A heart beating inside hearts that spread outwards, with a pulse line running through.",
  (rig, g, wide) => {
    const shape = times(65, (i) => {
      const a = (i / 64) * Math.PI * 2;
      return [(16 * Math.sin(a) ** 3) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17];
    });
    const heart = new THREE.Group();
    heart.position.y = 0.55;
    g.add(heart);
    const core = addPath(rig, heart, shape, 8);
    const waves = times(3, (i) => addPath(rig, heart, shape, 3, i > 0));
    const w = wide ? 3.8 : 1.6;
    const pulse = [[-w, 0], [-0.55, 0], [-0.38, 0.22], [-0.22, -0.3], [-0.02, 0.5], [0.18, -0.2], [0.34, 0], [w, 0]];
    addPath(rig, g, pulse.map(([x, y]) => [x, y - 0.55]), 4, true);
    return { core, waves };
  },
  ({ core, waves }, { t, wide }, level) => {
    const beat = Math.pow(Math.abs(Math.sin(t * Math.PI * 1.9)), 6);
    core.scale.setScalar(0.62 + 0.1 * beat + 0.1 * level);
    waves.forEach((line, i) => {
      const f = frac(t * 0.5 + i / 3);
      line.scale.setScalar(0.75 + f * 0.75);
      line.visible = f < 0.85;
    });
  },
);

export const { parts, entries } = rig;
