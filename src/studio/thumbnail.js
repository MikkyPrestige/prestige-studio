// The YouTube thumbnail: a still of the rig on the right, the title stacked on
// the left with its last word in the accent colour, and a small line under it.

import { fontOf } from "./fonts.js";

export const THUMB = Object.freeze({ width: 1280, height: 720 });
export const THUMB_FONT = "montserrat"; // until another is chosen

// How the stage frames the still: moved right, clear of the title, and pulled
// back until the rig reaches no further than these shares of the frame.
export const THUMB_FRAMING = Object.freeze({ halfWidth: 0.28, halfHeight: 0.46, shiftX: 0.2 });

const LEFT = 70;
const MAX_WIDTH = 660;
const MAX_HEIGHT = 470;
const TITLE_PX = 128;
const MIN_PX = 40;
const IVORY = "#F4EFE2";

const weightFor = (f) => (f.id === "montserrat" || f.id === "standard" ? 900 : f.lyric);
export const thumbWeights = (id) => [weightFor(fontOf(id))];

/** Greedy wrap: as many words to a line as fit `maxWidth`; a single long word keeps its own line. */
function wrap(words, measure, maxWidth) {
  const lines = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last && measure([...last, word].join(" ")) <= maxWidth) last.push(word);
    else lines.push([word]);
  }
  return lines;
}

/** The title's lines and size: the chosen size, made smaller only if it would not fit its space. */
export function layoutTitle(title, measureAt, scale = 1) {
  const words = String(title || "").toUpperCase().split(/\s+/).filter(Boolean);
  let px = Math.round(TITLE_PX * scale);
  for (;;) {
    const measure = (s) => measureAt(px, s);
    const lines = wrap(words, measure, MAX_WIDTH);
    const fits = lines.every((l) => measure(l.join(" ")) <= MAX_WIDTH) && lines.length * px * 1.02 <= MAX_HEIGHT;
    if (fits || px <= MIN_PX) return { px, lines };
    px -= 4;
  }
}

export function drawThumbnail(ctx, { frame = null, title = "", line = "", accent = "#D4AF37", font = THUMB_FONT, scale = 1 }) {
  const { width, height } = THUMB;
  const face = fontOf(font);
  const set = (px) => { ctx.font = `${weightFor(face)} ${px}px ${face.family}`; };
  ctx.save();
  ctx.fillStyle = "#05050A";
  ctx.fillRect(0, 0, width, height);
  if (frame) ctx.drawImage(frame, 0, 0, width, height);
  const shade = ctx.createLinearGradient(0, 0, 820, 0);
  shade.addColorStop(0, "rgba(5, 5, 10, 0.95)");
  shade.addColorStop(0.65, "rgba(5, 5, 10, 0.7)");
  shade.addColorStop(1, "rgba(5, 5, 10, 0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 820, height);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#07070C";
  const put = (text, x, y, colour, px) => {
    ctx.lineWidth = px * 0.14;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
  };

  const { px, lines } = layoutTitle(title, (size, s) => { set(size); return ctx.measureText(s).width; }, scale);
  set(px);
  const step = px * 1.02;
  const top = 330 - ((lines.length - 1) * step) / 2;
  lines.forEach((words, i) => {
    const y = top + i * step;
    if (i < lines.length - 1) return put(words.join(" "), LEFT, y, IVORY, px);
    const before = words.slice(0, -1).join(" ");
    const last = words.at(-1);
    let x = LEFT;
    if (before) {
      put(before, x, y, IVORY, px);
      x += ctx.measureText(`${before} `).width;
    }
    put(last, x, y, accent, px);
  });

  const small = String(line || "").trim().toUpperCase();
  if (small) {
    set(40);
    put(small, LEFT + 4, 630, IVORY, 40);
  }
  ctx.restore();
}

export const thumbName = (title) =>
  `${String(title || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "video"}-thumbnail.png`;
