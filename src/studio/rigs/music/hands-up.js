import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { addMesh } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "HANDS_UP",
  "Raised hands swaying together and jumping higher in loud parts. For a chorus everyone sings.",
  (rig, g, wide) => {
    const n = wide ? 11 : 5;
    const hands = times(n, (i) => {
      const one = new THREE.Group();
      addPath(rig, one, [[-0.09, -1.15], [-0.09, -0.12], [-0.17, 0.02], [-0.17, 0.3]], 5);
      addPath(rig, one, [[-0.06, 0.08], [-0.06, 0.46]], 5);
      addPath(rig, one, [[0.05, 0.08], [0.05, 0.5]], 5);
      addPath(rig, one, [[0.15, 0.06], [0.16, 0.42]], 5);
      addPath(rig, one, [[0.09, -1.15], [0.09, -0.18], [0.3, 0.12]], 5);
      g.add(one);
      const x = (i - (n - 1) / 2) * (wide ? 0.68 : 0.62);
      const y = 0.42 + 0.35 * Math.cos((i - (n - 1) / 2) * 1.7) - Math.abs(i - (n - 1) / 2) * 0.04;
      one.position.set(x, y, 0);
      return { one, y, i };
    });
    const sparks = times(wide ? 20 : 10, (i) => addMesh(g, new THREE.SphereGeometry(0.035, 10, 8), rig.tintMat(LIT_GLOW), (frac(i * 0.618) - 0.5) * (wide ? 7 : 2.8), 1.25 + frac(i * 0.37) * 0.75));
    return { hands, sparks };
  },
  ({ hands, sparks }, { t }, level) => {
    hands.forEach(({ one, y, i }) => {
      one.rotation.z = Math.sin(t * 2.4 + i * 0.5) * 0.12;
      one.position.y = y + Math.abs(Math.sin(t * 3.5 + i)) * 0.3 * level;
    });
    sparks.forEach((s, i) => { s.visible = frac(t * 1.2 + i * 0.29) < 0.25 + 0.6 * level; });
  },
);

export const { parts, entries } = rig;
