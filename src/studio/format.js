// The frame shapes the studio can render. "9:16" (Shorts, Reels, TikTok) is
// what every sheet gets unless a different one is asked for.
import { OUTPUT_WIDTH, OUTPUT_HEIGHT } from "./stage-constants.js";

export const VERTICAL = Object.freeze({
  id: "9:16",
  width: OUTPUT_WIDTH,
  height: OUTPUT_HEIGHT,
  // AAC bitrates to try, best first.
  audioBitrates: Object.freeze([128_000]),
  // Whether the "Smaller file" switch applies.
  allowSmaller: true,
});

export const WIDE = Object.freeze({
  id: "16:9",
  width: OUTPUT_HEIGHT,
  height: OUTPUT_WIDTH,
  // YouTube asks for 384 kbps stereo. Some browsers' AAC encoders stop at 192.
  audioBitrates: Object.freeze([384_000, 192_000, 128_000]),
  allowSmaller: false,
});

export const FORMATS = Object.freeze({ [VERTICAL.id]: VERTICAL, [WIDE.id]: WIDE });

/** The format with this id; anything else is vertical. */
export const formatOf = (id) => (Object.hasOwn(FORMATS, id) ? FORMATS[id] : VERTICAL);
