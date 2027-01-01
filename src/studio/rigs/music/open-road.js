import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";

const rig = moodRig(
  "OPEN_ROAD",
  "A road running to a sun on the horizon, its centre line rushing towards you.",
  (rig, g, wide) => {
    const w = wide ? 3.8 : 1.6;
    const sun = addPath(rig, g, ellipse(0, 0.95, 0.5), 7);
    const rays = times(7, (i) => {
      const a = (Math.PI * (i + 0.5)) / 7;
      return addPath(rig, g, [[Math.cos(a) * 0.68, 0.95 + Math.sin(a) * 0.68], [Math.cos(a) * 0.95, 0.95 + Math.sin(a) * 0.95]], 4);
    });
    addPath(rig, g, [[-w, 0.45], [w, 0.45]], 4, true);
    for (const side of [-1, 1]) {
      addPath(rig, g, [[side * 0.06, 0.45], [side * (wide ? 2.3 : 1.2), -1.15]], 7);
      addPath(rig, g, [[side * 0.5, 0.75], [side * w * 0.55, 0.45]], 2, true);
    }
    const dashes = times(5, () => addPath(rig, g, [[0, 0], [0, -1]], 8));
    return { sun, rays, dashes };
  },
  ({ sun, rays, dashes }, { t }, level) => {
    sun.position.y = 0;
    rays.forEach((line, i) => { line.visible = i / rays.length < 0.35 + level; });
    dashes.forEach((line, i) => {
      const f = frac(t * 0.8 + i / 5);
      const y = 0.45 - 1.55 * f * f;
      line.position.y = y;
      line.scale.y = 0.03 + 0.17 * f * f;
    });
  },
);

export const { parts, entries } = rig;
