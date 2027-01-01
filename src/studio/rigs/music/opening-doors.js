import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { addMesh, ellipse } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "OPENING_DOORS",
  "Doorways one behind another, the nearest swinging open onto rising sparks. For a new path or a first step.",
  (rig, g, wide) => {
    const w = wide ? 1.35 : 1.0;
    const arches = times(3, (i) => {
      const s = 1 - i * 0.24;
      const h = 2.8 * s;
      addPath(rig, g, [[-w * s * 1.2, -1.0], [-w * s * 1.2, -1.0 + h], [w * s * 1.2, -1.0 + h], [w * s * 1.2, -1.0]], 7 - i * 2, i > 0, -i * 0.3);
      return h;
    });
    const hinge = new THREE.Group();
    hinge.position.set(-w * 0.55, -1.0, 0.05);
    g.add(hinge);
    addPath(rig, hinge, [[0, 0], [0, 1.35], [w * 1.1, 1.35], [w * 1.1, 0], [0, 0]], 5);
    addPath(rig, hinge, ellipse(w * 0.9, 0.65, 0.06), 6);
    addPath(rig, g, [[-w * 0.55, -1.0], [-w * 0.55, 0.35], [w * 0.55, 0.35], [w * 0.55, -1.0]], 3, true);
    const sparks = times(16, (i) => addMesh(g, new THREE.SphereGeometry(0.03, 8, 6), rig.tintMat(LIT_GLOW)));
    const sides = !wide ? [] : [-1, 1].map((side) => addPath(rig, g, [[side * 2.3, -1.0], [side * 2.3, 0.9], [side * 3.3, 0.9], [side * 3.3, -1.0]], 4, true));
    g.position.y = 0.18;
    return { hinge, sparks, w, sides };
  },
  ({ hinge, sparks, w }, { t, local }, level) => {
    hinge.rotation.y = -Math.min(1, local / 1.4) * 1.9;
    sparks.forEach((s, i) => {
      const f = frac(t * 0.35 + i * 0.618);
      s.position.set((frac(i * 0.37) - 0.5) * w * (0.8 + f * 1.6), -0.9 + f * 2.5, 0.1);
      s.visible = i < 16 * (0.45 + level);
    });
  },
);

export const { parts, entries } = rig;
