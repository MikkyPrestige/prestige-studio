// The YouTube thumbnail: a still of the rig, the title with its last word in
// the accent colour, and a small line under it. Two layouts: the title beside
// the rig, or stacked under it. The still is framed to the room the title
// leaves, so the rig does not run behind the words.

import { fontOf } from "./fonts.js";

export const THUMB = Object.freeze({ width: 1280, height: 720 });
export const THUMB_FONT = "montserrat"; // until another is chosen
export const THUMB_SIZE = Object.freeze({ min: 60, max: 220, default: 100 }); // percent, title and small line
export const THUMB_LAYOUTS = Object.freeze([
  Object.freeze({ id: "side", label: "Side by side" }),
  Object.freeze({ id: "stacked", label: "Stacked" }),
]);

const LEFT = 70;
const EDGE = 30;
const GAP = 30; // clear space kept between the title and the rig
const SIDE_WIDTH = 660;
const SIDE_MAX_WIDTH = 860; // the column widens this far for a big word
const SIDE_HEIGHT = 500;
const STACK_WIDTH = 1140;
const STACK_HEIGHT = 360;
const TITLE_PX = 128;
const LINE_PX = 40;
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

const wordsOf = (title) => String(title || "").toUpperCase().split(/\s+/).filter(Boolean);

/** The title's lines and size: the chosen size, made smaller only if it would not fit its space. */
export function layoutTitle(title, measureAt, scale = 1, layout = "side") {
  const words = wordsOf(title);
  const wanted = Math.round(TITLE_PX * scale);
  const height = layout === "stacked" ? STACK_HEIGHT : SIDE_HEIGHT;
  let px = wanted;
  for (;;) {
    const measure = (s) => measureAt(px, s);
    const width = layout === "stacked" ? STACK_WIDTH
      : Math.min(SIDE_MAX_WIDTH, Math.max(SIDE_WIDTH, ...words.map(measure)));
    const lines = wrap(words, measure, width);
    const fits = lines.every((l) => measure(l.join(" ")) <= width) && lines.length * px * 1.02 <= height;
    if (fits || px <= MIN_PX) return { px, lines, capped: px < wanted };
    px -= 4;
  }
}

/**
 * Where everything goes, and the room left for the rig as `framing` for
 * PrestigeStage.captureStill (shares of the frame).
 */
export function planThumbnail(ctx, { title = "", line = "", font = THUMB_FONT, scale = 1, lineScale = 1, layout = "side" }) {
  const { width, height } = THUMB;
  const face = fontOf(font);
  const set = (px) => { ctx.font = `${weightFor(face)} ${px}px ${face.family}`; };
  const measureAt = (px, s) => { set(px); return ctx.measureText(s).width; };
  const title_ = layoutTitle(title, measureAt, scale, layout);
  const { px, lines } = title_;
  const widest = Math.max(0, ...lines.map((l) => measureAt(px, l.join(" "))));
  const step = px * 1.02;
  const small = String(line || "").trim().toUpperCase();
  let linePx = Math.round(LINE_PX * lineScale);
  if (small) linePx = Math.min(linePx, Math.floor((linePx * (layout === "stacked" ? STACK_WIDTH : SIDE_WIDTH)) / Math.max(1, measureAt(linePx, small))));

  let top, lineY, framing;
  if (layout === "stacked") {
    lineY = height - 26 - linePx / 2;
    const bottom = small ? lineY - linePx / 2 - 12 : height - 30;
    top = bottom - lines.length * step + step / 2; // middle of the first line
    const rigBottom = top - step / 2 - GAP / 2;
    framing = {
      halfWidth: 0.46,
      halfHeight: (rigBottom - EDGE) / 2 / height,
      shiftX: 0,
      shiftY: (rigBottom + EDGE) / 2 / height - 0.5,
    };
  } else {
    top = 330 - ((lines.length - 1) * step) / 2;
    lineY = 640;
    const rigLeft = LEFT + Math.max(widest, small ? measureAt(linePx, small) : 0) + GAP;
    const rigRight = width - EDGE;
    framing = {
      halfWidth: (rigRight - rigLeft) / 2 / width,
      halfHeight: 0.46,
      shiftX: (rigRight + rigLeft) / 2 / width - 0.5,
      shiftY: 0,
    };
  }
  return { ...title_, layout, step, top, widest, small, linePx, lineY, framing, set };
}

export function drawThumbnail(ctx, options) {
  const { frame = null, accent = "#D4AF37" } = options;
  const { width, height } = THUMB;
  ctx.save();
  const plan = planThumbnail(ctx, options);
  const { px, lines, layout, step, top, widest, small, linePx, lineY, set } = plan;
  const stacked = layout === "stacked";
  ctx.fillStyle = "#05050A";
  ctx.fillRect(0, 0, width, height);
  if (frame) ctx.drawImage(frame, 0, 0, width, height);
  const from = stacked ? Math.max(0, top - step / 2 - 100) : 0;
  const to = Math.min(width, LEFT + widest + 160);
  const shade = stacked ? ctx.createLinearGradient(0, height, 0, from) : ctx.createLinearGradient(0, 0, to, 0);
  shade.addColorStop(0, "rgba(5, 5, 10, 0.95)");
  shade.addColorStop(0.65, "rgba(5, 5, 10, 0.7)");
  shade.addColorStop(1, "rgba(5, 5, 10, 0)");
  ctx.fillStyle = shade;
  if (stacked) ctx.fillRect(0, from, width, height - from);
  else ctx.fillRect(0, 0, to, height);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#07070C";
  const put = (text, x, y, colour, size) => {
    ctx.lineWidth = size * 0.14;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
  };
  const startX = (text) => (stacked ? (width - ctx.measureText(text).width) / 2 : LEFT);

  set(px);
  lines.forEach((words, i) => {
    const y = top + i * step;
    let x = startX(words.join(" "));
    if (i < lines.length - 1) return put(words.join(" "), x, y, IVORY, px);
    const before = words.slice(0, -1).join(" ");
    if (before) {
      put(before, x, y, IVORY, px);
      x += ctx.measureText(`${before} `).width;
    }
    put(words.at(-1), x, y, accent, px);
  });

  if (small) {
    set(linePx);
    put(small, stacked ? startX(small) : LEFT + 4, lineY, IVORY, linePx);
  }
  ctx.restore();
}

export const thumbName = (title) =>
  `${String(title || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "video"}-thumbnail.png`;
