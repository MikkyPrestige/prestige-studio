import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { addMesh } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "SPROUT",
  "A seedling coming up and opening its leaves, roots spreading under it. For growth and starting again.",
  (rig, g, wide) => {
    const w = wide ? 3.6 : 1.35;
    addPath(rig, g, [[-w, -0.55], [w, -0.55]], 6);
    const roots = [-0.75, -0.3, 0.35, 0.8].map((d) => addPath(rig, g, [[0, -0.55], [d * 0.4, -0.75], [d * (wide ? 1.8 : 1), -1.05]], 3, true));
    const plant = new THREE.Group();
    plant.position.y = -0.55;
    g.add(plant);
    addPath(rig, plant, [[0, 0], [-0.05, 0.5], [0.04, 1.05], [0, 1.6]], 9);
    const leaf = (side, y, size) => {
      const one = new THREE.Group();
      one.position.set(0, y, 0);
      plant.add(one);
      const top = times(13, (i) => [side * (i / 12) * size, Math.sin((Math.PI * i) / 12) * size * 0.36 + (i / 12) * size * 0.35]);
      const low = times(13, (i) => [side * (1 - i / 12) * size, -Math.sin((Math.PI * i) / 12) * size * 0.2 + (1 - i / 12) * size * 0.35]);
      addPath(rig, one, [...top, ...low], 6);
      addPath(rig, one, [[0, 0], [side * size * 0.8, size * 0.28]], 2, true);
      return one;
    };
    const leaves = [leaf(-1, 0.75, 0.85), leaf(1, 1.15, 0.95), leaf(-1, 1.55, 0.6)];
    const motes = times(wide ? 18 : 9, (i) => addMesh(g, new THREE.SphereGeometry(0.03, 8, 6), rig.tintMat(LIT_GLOW), (frac(i * 0.618) - 0.5) * (wide ? 7 : 2.7), 0));
    return { plant, leaves, roots, motes };
  },
  ({ plant, leaves, motes }, { t, local }, level) => {
    plant.scale.y = 0.25 + 0.75 * Math.min(1, local / 1.6);
    leaves.forEach((one, i) => {
      one.scale.setScalar(Math.max(0.05, Math.min(1, (local - 0.5 - i * 0.35) / 0.9)));
      one.rotation.z = Math.sin(t * 1.8 + i * 2) * 0.07 * (1 + level);
    });
    motes.forEach((m, i) => { m.position.y = -0.3 + frac(t * 0.12 + i * 0.37) * 2.3; });
  },
);

export const { parts, entries } = rig;
