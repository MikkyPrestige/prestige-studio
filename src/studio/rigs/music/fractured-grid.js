import { moodRig, reshape, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";

const rig = moodRig(
  "FRACTURED_GRID",
  "A floor grid running to a low sun, cracked down the middle; the break jumps with the beat.",
  (rig, g, wide) => {
    const w = wide ? 3.6 : 1.45;
    const rows = times(5, (i) => {
      const y = 0.45 - 0.36 * i * (0.6 + i * 0.12);
      return { y, line: addPath(rig, g, times(7, (k) => [-w + (k * w) / 3, y]), 4, i < 1) };
    });
    times(9, (i) => addPath(rig, g, [[((i - 4) * w) / 14, 0.45], [((i - 4) * w) / 4, -1.15]], 2, true));
    const sun = addPath(rig, g, ellipse(0, 1.1, 0.42), 7);
    return { rows, sun, w };
  },
  ({ rows, sun, w }, { t }, level) => {
    rows.forEach(({ y, line }, i) => {
      const lift = (0.12 + 0.3 * level) * Math.sin(t * 5 - i * 0.9);
      reshape(line, [[-w, y], [-w * 0.55, y], [-w * 0.2, y + lift], [0, y - lift * 0.7], [w * 0.18, y + lift * 0.5], [w * 0.5, y], [w, y]]);
    });
    sun.scale.setScalar(1 + 0.08 * level);
  },
);

export const { parts, entries } = rig;
