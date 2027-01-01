import * as THREE from "three";
import { moodRig, frac } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { addMesh } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "STROBE_BEAMS",
  "Lamps overhead throwing beams that sweep and cut in and out on the beat. For a club drop.",
  (rig, g, wide) => {
    const xs = wide ? [-3, -1.5, 0, 1.5, 3] : [-0.95, 0, 0.95];
    const beams = xs.map((x) => {
      const head = new THREE.Group();
      head.position.set(x, 1.62, 0);
      g.add(head);
      addPath(rig, head, [[0, 0], [-0.42, -2.65]], 3);
      addPath(rig, head, [[0, 0], [0.42, -2.65]], 3);
      const core = addPath(rig, head, [[0, -0.1], [0, -2.45]], 8, true);
      addMesh(head, new THREE.SphereGeometry(0.1, 16, 12), rig.tintMat(LIT_GLOW));
      return { head, core };
    });
    addPath(rig, g, [[xs[0] - 0.4, 1.62], [xs[xs.length - 1] + 0.4, 1.62]], 4, true);
    return { beams };
  },
  ({ beams }, { t, local }, level) => {
    beams.forEach(({ head, core }, i) => {
      head.rotation.z = Math.sin(local * 1.7 + i * 1.9) * 0.42;
      core.visible = frac(t * 3.5 + i * 0.37) < 0.3 + 0.6 * level;
    });
  },
);

export const { parts, entries } = rig;
