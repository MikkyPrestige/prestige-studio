// The frame shapes the studio can render. "9:16" (Shorts, Reels, TikTok) is
// what every sheet gets unless a different one is asked for.
import { OUTPUT_WIDTH, OUTPUT_HEIGHT } from "./stage-constants.js";
import { WIDE_FIT } from "./wideFit.js";
import { LYRIC_CLEAR } from "./lyricClear.js";

export const VERTICAL = Object.freeze({
  id: "9:16",
  width: OUTPUT_WIDTH,
  height: OUTPUT_HEIGHT,
  // AAC bitrates to try, best first.
  audioBitrates: Object.freeze([128_000]),
  // Whether the "Smaller file" switch applies.
  // Camera zoom and label size on top of each rig's own framing.
  zoom: 1,
  badgeScale: 1,
  // Where captions sit by default, percent from the top, per caption style.
  captionY: Object.freeze({ box: 86, lyric: 86 }),
  lyricScale: 1,
  fit: Object.freeze({}),
});

export const WIDE = Object.freeze({
  id: "16:9",
  width: OUTPUT_HEIGHT,
  height: OUTPUT_WIDTH,
  // YouTube asks for 384 kbps stereo. Some browsers' AAC encoders stop at 192.
  audioBitrates: Object.freeze([384_000, 192_000, 128_000]),
  // The rigs are drawn for a narrow frame, so wide moves in and enlarges labels.
  zoom: 1.25,
  badgeScale: 1.35,
  captionY: Object.freeze({ box: 89, lyric: 87 }),
  lyricScale: 0.8, // a short frame: full-size lyric lines would cover the rig
  fit: WIDE_FIT,
});

export const FORMATS = Object.freeze({ [VERTICAL.id]: VERTICAL, [WIDE.id]: WIDE });

/** The format with this id; anything else is vertical. */
export const formatOf = (id) => (Object.hasOwn(FORMATS, id) ? FORMATS[id] : VERTICAL);

/** The camera zoom, label scale and (when lyrics need the room) lift for one rig in one format. */
export function framingFor(format, action) {
  const own = action && Object.hasOwn(format.fit, action) ? format.fit[action] : null;
  const clear = action && Object.hasOwn(LYRIC_CLEAR[format.id], action) ? LYRIC_CLEAR[format.id][action] : null;
  return {
    zoom: (own?.zoom ?? format.zoom) * (clear?.scale ?? 1),
    badgeScale: own?.badgeScale ?? format.badgeScale,
    ...(clear?.lift ? { lift: clear.lift } : {}),
  };
}
