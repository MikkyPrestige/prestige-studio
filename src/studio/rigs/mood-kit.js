// What the mood rigs share: one layout for a tall frame and one for a wide
// one, the song's loudness, and lines that can be redrawn as they move.
import { pathPositions } from "./fat-path.js";
import { beatLevel } from "./party-kit.js";
import { shapeFor, twoShapes } from "./stage-kit.js";

/** A music rig drawn by `make(rig, group, wide)` and moved by `move(state, ctx, level)`. */
export function moodRig(id, summary, make, move) {
  const key = id.toLowerCase().replace(/_(\w)/g, (_, c) => c.toUpperCase());
  const group = `${key}Group`;
  return {
    parts: [{
      name: key[0].toUpperCase() + key.slice(1),
      group,
      build(rig) {
        rig[group].visible = false;
        rig[key] = twoShapes(rig[group], (g, wide) => ({ ...make(rig, g, wide), wide }));
      },
    }],
    entries: {
      [id]: {
        category: "music",
        summary,
        params: [],
        update(rig, ctx) {
          rig[group].visible = true;
          move(shapeFor(rig, rig[key]), ctx, beatLevel(ctx));
        },
      },
    },
  };
}

/** Redraws a thick line through new points (as many as it was made with). */
export const reshape = (line, points) => line.geometry.setPositions(pathPositions(points));
export const frac = (v) => v - Math.floor(v);
export const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
