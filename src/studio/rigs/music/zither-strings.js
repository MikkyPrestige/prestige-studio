import { moodRig, reshape, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";

const rig = moodRig(
  "ZITHER_STRINGS",
  "Long strings on movable bridges, plucked one after another so each one ripples.",
  (rig, g, wide) => {
    const w = wide ? 3.5 : 1.4;
    const strings = times(7, (i) => {
      const y = 1.6 - i * 0.38;
      const bridge = -w * 0.55 + (i / 6) * w * 1.1;
      addPath(rig, g, [[bridge - 0.11, y - 0.19], [bridge, y - 0.02], [bridge + 0.11, y - 0.19]], 5);
      return { y, line: addPath(rig, g, times(25, (k) => [-w + (k / 12) * w, y]), 4) };
    });
    for (const side of [-1, 1]) addPath(rig, g, [[side * w, 1.8], [side * w, -0.9]], 7, true);
    return { strings, w };
  },
  ({ strings, w }, { t }, level) => {
    strings.forEach(({ y, line }, i) => {
      const age = frac(t * 0.55 - ((i * 3) % 7) / 7);
      const size = 0.2 * (0.5 + level) * Math.exp(-age * 5);
      reshape(line, times(25, (k) => [-w + (k / 12) * w, y + Math.sin((k / 24) * Math.PI) * Math.sin(age * 90) * size]));
    });
  },
);

export const { parts, entries } = rig;
