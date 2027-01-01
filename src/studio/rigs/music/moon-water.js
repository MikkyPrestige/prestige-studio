import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";

const rig = moodRig(
  "MOON_WATER",
  "A moon over still water, with rings opening below it and its broken reflection.",
  (rig, g, wide) => {
    const moon = new THREE.Group();
    moon.position.y = 1.25;
    g.add(moon);
    addPath(rig, moon, ellipse(0, 0, 0.55), 7);
    addPath(rig, moon, ellipse(0, 0, 0.4), 2, true);
    addPath(rig, g, [[wide ? -3.8 : -1.6, 0.3], [wide ? 3.8 : 1.6, 0.3]], 3, true);
    const reach = wide ? 3.3 : 1.35;
    const rings = times(5, () => addPath(rig, g, ellipse(0, 0, 1, 0.22), 4));
    const glints = times(5, (i) => addPath(rig, g, [[-0.3 + i * 0.03, 0.08 - i * 0.24], [0.3 - i * 0.03, 0.08 - i * 0.24]], 5));
    return { moon, rings, glints, reach };
  },
  ({ moon, rings, glints, reach }, { t }, level) => {
    moon.scale.setScalar(1 + 0.07 * level);
    rings.forEach((r, i) => {
      const f = frac(t * 0.22 + i / 5);
      r.scale.set(0.15 + f * reach, 0.15 + f * reach * 0.55, 1);
      r.position.y = -0.4;
      r.visible = f < 0.9;
    });
    glints.forEach((line, i) => { line.position.x = Math.sin(t * 1.7 + i * 1.4) * 0.14; });
  },
);

export const { parts, entries } = rig;
