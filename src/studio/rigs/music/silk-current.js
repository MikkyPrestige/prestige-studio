import { moodRig, reshape, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";

const rig = moodRig(
  "SILK_CURRENT",
  "Ribbons of light flowing across the frame and swelling with the song. For a smooth, floating verse.",
  (rig, g, wide) => {
    const w = wide ? 3.8 : 1.6;
    const ribbons = times(6, (i) => addPath(rig, g, times(41, (k) => [-w + (k / 20) * w, 0.4]), i === 2 ? 8 : 4, i > 3));
    return { ribbons, w };
  },
  ({ ribbons, w }, { t }, level) => {
    ribbons.forEach((line, i) => reshape(line, times(41, (k) => {
      const x = -w + (k / 20) * w;
      const y = 0.45 + (i - 2.5) * 0.24 + Math.sin((x / w) * 4.2 + t * 1.3 + i * 0.55) * (0.3 + 0.35 * level) + Math.sin((x / w) * 9 - t * 0.8 + i) * 0.08;
      return [x, y];
    })));
  },
);

export const { parts, entries } = rig;
