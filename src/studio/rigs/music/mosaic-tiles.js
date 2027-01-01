import * as THREE from "three";
import { moodRig, frac } from "../mood-kit.js";
import { addPath, roundRect } from "../party-kit.js";
import { addMesh } from "../stage-kit.js";
import { SURFACE_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "MOSAIC_TILES",
  "Scattered tiles flying in to make one picture, then shimmering with the song. For many people making one thing.",
  (rig, g, wide) => {
    const cols = wide ? 15 : 7;
    const rows = 6;
    const step = wide ? 0.44 : 0.4;
    const tiles = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const nx = (i - (cols - 1) / 2) / (cols / 2);
      const ny = (j - (rows - 1) / 2) / (rows / 2);
      if (nx * nx + ny * ny > 1.25) continue;
      const one = new THREE.Group();
      addPath(rig, one, roundRect(0, 0, step * 0.78, step * 0.78, 0.05, 2), 3, (i + j) % 3 === 0);
      const fill = addMesh(one, new THREE.PlaneGeometry(step * 0.5, step * 0.5), rig.tintMat(SURFACE_GLOW));
      g.add(one);
      const k = tiles.length;
      tiles.push({ one, fill, k, x: (i - (cols - 1) / 2) * step, y: 0.5 + (j - (rows - 1) / 2) * step, dx: (frac(k * 0.618) - 0.5) * (wide ? 0.8 : 0.3), dy: (frac(k * 0.377) - 0.5) * 2 });
    }
    return { tiles };
  },
  ({ tiles }, { t, local }, level) => {
    tiles.forEach(({ one, fill, k, x, y, dx, dy }) => {
      const away = Math.pow(1 - Math.min(1, Math.max(0, (local - frac(k * 0.29) * 0.8) / 1.3)), 2);
      one.position.set(x + dx * away, y + dy * away, 0);
      one.rotation.z = away * (frac(k * 0.618) - 0.5) * 6;
      fill.visible = frac(t * 0.9 + k * 0.618) < 0.15 + 0.4 * level;
    });
  },
);

export const { parts, entries } = rig;
