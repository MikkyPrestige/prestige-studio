// Caption text, layout and timing rules shared by the live preview and the MP4
// export, so both show the same thing.

import { VERTICAL } from "./format.js";
import { fontOf } from "./fonts.js";

// A caption fades for at most this many seconds when it changes (and never
// longer than the transition between the two cues). 0 transition = hard cut.
export const CAPTION_FADE_SEC = 0.3;

// While fading, a caption drifts this far (in font sizes) so that an outgoing
// and an incoming caption move apart instead of overprinting each other.
export const CAPTION_LIFT_EM = 0.5;

// Where the caption sits, as a percentage of the frame height (0 = top).
// A sheet can override it with "captionY". Shorts, Reels and TikTok cover the
// bottom of the frame with their own buttons and text, so lower than `safeMax`
// risks the caption being hidden behind them.
// The lyric style is taller (up to three big lines); it sits low so it stays clear of the rigs.
export const CAPTION_Y_PERCENT = { default: 86, lyricDefault: 86, min: 50, max: 92, safeMax: 86 };

// "box" is the default: a dark box under small text. "lyric" is big text with
// no box, for songs: words wait dimmed until they are sung (when the cue has
// wordStarts), the word being sung takes the accent colour.
export const CAPTION_STYLES = ["box", "lyric"];

/** "box" or "lyric", from a sheet's captionStyle; anything else is "box". */
export function resolveCaptionStyle(value) {
  return value === "lyric" ? "lyric" : "box";
}

/** The caption's vertical centre in percent, from a sheet's captionY (or the style's default). */
export function resolveCaptionY(value, style = "box", frame = VERTICAL) {
  const L = CAPTION_Y_PERCENT;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(L.max, Math.max(L.min, value))
    : frame.captionY[style === "lyric" ? "lyric" : "box"];
}

// Layout in output pixels, shown for the vertical frame. The preview mirrors it in CSS.
export const CAPTION_STYLE = {
  centerY: Math.round((1920 * CAPTION_Y_PERCENT.default) / 100), // 1651; see CAPTION_Y_PERCENT
  fontSize: 40,
  lineHeight: 52,
  marginX: 84,
  padX: 28,
  padY: 14,
};

// The lyric style, in output pixels. The preview mirrors it in CSS (style.css).
export const LYRIC_STYLE = {
  fontSize: 76,
  lineHeight: 92,
  marginX: 84,
  strokeWidth: 12, // dark outline under the letters, in place of the box
  unsungAlpha: 0.35, // words not yet sung
};
export const LYRIC_CHARS_PER_LINE = 20;
export const LYRIC_MAX_LINES = 3;
const LYRIC_MIN_SCALE = 0.5;

/**
 * How much to shrink a lyric so it stays within three lines (or the lines typed
 * with "\n", when there are more). `countLines(scale)` wraps it at that size.
 */
export function fitLyricScale(text, countLines) {
  const most = Math.max(LYRIC_MAX_LINES, String(text).split("\n").length);
  let scale = 1;
  for (let step = 20; step >= LYRIC_MIN_SCALE * 20; step--) {
    scale = step / 20;
    if (countLines(scale) <= most) break;
  }
  return scale;
}

// Rough limits used by the validator. Real wrapping depends on the font, so
// this is a guide, not a guarantee.
export const CAPTION_CHARS_PER_LINE = 38;
export const CAPTION_SOFT_MAX_LINES = 3;

/**
 * The text to show for a cue: trimmed, with line breaks kept (use "\n" in the
 * JSON for a manual break), each line trimmed, empty lines dropped.
 * Anything that is not a string, or only whitespace, gives "".
 */
export function captionText(cue) {
  const raw = cue && typeof cue.caption === "string" ? cue.caption : "";
  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim().replace(/[ \t]+/g, " "))
    .filter(Boolean)
    .join("\n");
}

/** Rough number of lines `text` will take on screen. */
export function estimateCaptionLines(text, charsPerLine = CAPTION_CHARS_PER_LINE) {
  if (!text) return 0;
  return text
    .split("\n")
    .reduce((n, line) => n + Math.max(1, Math.ceil(captionLength(line) / charsPerLine)), 0);
}

// Chinese and Japanese are written without spaces between words, so each
// character is its own caption word: that is what the word highlight steps
// through and where a line may break. Punctuation sticks to the character
// before it (an opening bracket to the one after), so a line never starts with
// a full stop. Text with no such characters is split on whitespace, as ever.
const IDEOGRAPH = /[\u3041-\u3096\u30A1-\u30FA\u30FC\u31F0-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF66-\uFF9D\u{20000}-\u{3134F}]/u;
const OPENING = /[「『（〈《【〔［｛]/u;
const ATTACHES = /[\p{P}\p{S}\p{M}]/u;

export const isIdeograph = (ch) => IDEOGRAPH.test(ch);

function splitToken(token) {
  if (!IDEOGRAPH.test(token)) return [token];
  const units = [];
  let pending = ""; // an opening bracket waiting for the next character
  let inRun = false; // the last unit is a run of letters or digits
  for (const ch of token) {
    if (OPENING.test(ch)) { pending += ch; continue; }
    if (IDEOGRAPH.test(ch)) { units.push(pending + ch); pending = ""; inRun = false; continue; }
    if (ATTACHES.test(ch) && units.length) { units[units.length - 1] += ch; continue; }
    if (inRun && units.length) { units[units.length - 1] += ch; continue; }
    units.push(pending + ch);
    pending = "";
    inRun = !ATTACHES.test(ch);
  }
  if (pending) {
    if (units.length) units[units.length - 1] += pending;
    else units.push(pending);
  }
  return units;
}

/**
 * The caption's words as { text, tight? }, in reading order. `tight` marks a
 * word that follows the one before it with no space between (the characters
 * of one Chinese or Japanese run).
 */
export function captionUnits(text) {
  const out = [];
  for (const token of String(text ?? "").split(/\s+/).filter(Boolean)) {
    splitToken(token).forEach((unit, i) => out.push(i === 0 ? { text: unit } : { text: unit, tight: true }));
  }
  return out;
}

/** The words of a caption, as the highlight counts them. */
export function captionWords(text) {
  return captionUnits(text).map((u) => u.text);
}

const WIDE = /[\u1100-\u11FF\u3000-\u303F\u3041-\u30FF\u3130-\u318F\u31F0-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7A3\uF900-\uFAFF\uFF00-\uFF60\uFFE0-\uFFE6\u{20000}-\u{3134F}]/u;

/** How long a line looks, in Latin-letter widths: Chinese, Japanese and Korean characters count double. */
export function captionLength(text) {
  let n = 0;
  for (const ch of String(text ?? "")) n += WIDE.test(ch) ? 2 : 1;
  return n;
}

/** Where each word of a laid-out line starts and how wide the line is: `space` goes between words except tight ones. */
export function layoutLine(line, widths, space) {
  const xs = [];
  let x = 0;
  line.forEach((tok, k) => {
    if (k > 0 && !tok.tight) x += space;
    xs.push(x);
    x += widths[k];
  });
  return { xs, total: x };
}

/**
 * Reads a cue's `wordStarts`: an array of seconds, or one string such as
 * "0.12 0.45 0.8" (a string keeps the JSON editor short). Returns the numbers,
 * or null if it is not made only of non-negative numbers.
 */
export function readWordStarts(value) {
  let list = value;
  if (typeof value === "string") list = value.split(/[\s,]+/).filter(Boolean).map(Number);
  if (!Array.isArray(list)) return null;
  return list.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) ? list : null;
}

/**
 * The word start times to highlight a cue's caption with, or null when it
 * cannot be done: none given, not sorted, or not one time per caption word
 * (for example because the caption was edited afterwards). Times are absolute
 * clip seconds, so moving or splitting the cue keeps them right.
 */
export function cueWordStarts(cue) {
  if (!cue || cue.wordStarts === undefined) return null;
  const times = readWordStarts(cue.wordStarts);
  if (!times || times.length === 0) return null;
  if (times.length !== captionWords(captionText(cue)).length) return null;
  for (let i = 1; i < times.length; i++) if (times[i] < times[i - 1]) return null;
  return times;
}

/** Index of the word being spoken at time `t`: the last one that has started, or -1 before the first. */
export function activeWordIndex(times, t) {
  let idx = -1;
  for (let i = 0; i < times.length && times[i] <= t; i++) idx = i;
  return idx;
}

/**
 * Wraps `text` into lines no wider than `maxWidth`, where `measure(str)` gives
 * a width. Manual "\n" breaks are kept. A single word wider than the line is
 * split rather than left to run off the edge.
 */
export function wrapCaption(text, measure, maxWidth) {
  const lines = [];
  for (const manual of String(text).split("\n")) {
    let current = "";
    for (const unit of captionUnits(manual)) {
      const word = unit.text;
      const sep = unit.tight ? "" : " ";
      if (measure(word) > maxWidth) {
        // Too long for any line: close the current line, then break the word.
        if (current) lines.push(current);
        let piece = "";
        for (const ch of word) {
          if (piece && measure(piece + ch) > maxWidth) {
            lines.push(piece);
            piece = ch;
          } else piece += ch;
        }
        current = piece;
      } else if (current && measure(`${current}${sep}${word}`) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = current ? `${current}${sep}${word}` : word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Same wrapping as wrapCaption, but each line is a list of { text, word }
 * pieces where `word` is the index of the caption word the piece belongs to
 * (counted as captionWords does). Joining a line's pieces with " " gives
 * exactly the line wrapCaption returns.
 */
export function wrapCaptionWords(text, measure, maxWidth) {
  const lines = [];
  let word = -1;
  const width = (toks) => measure(toks.map((t, i) => (i > 0 && !t.tight ? " " : "") + t.text).join(""));
  for (const manual of String(text).split("\n")) {
    let current = [];
    for (const unit of captionUnits(manual)) {
      const raw = unit.text;
      const tight = unit.tight ? { tight: true } : {};
      word += 1;
      if (measure(raw) > maxWidth) {
        if (current.length) lines.push(current);
        let piece = "";
        for (const ch of raw) {
          if (piece && measure(piece + ch) > maxWidth) {
            lines.push([{ text: piece, word }]);
            piece = ch;
          } else piece += ch;
        }
        current = [{ text: piece, word }];
      } else if (current.length && width([...current, { text: raw, ...tight }]) > maxWidth) {
        lines.push(current);
        current = [{ text: raw, word }];
      } else {
        current.push({ text: raw, word, ...tight });
      }
    }
    if (current.length) lines.push(current);
  }
  return lines;
}

/**
 * Draws caption layers (from timeline.captionsAt) onto the export
 * canvas: a dark box sized to the text, centred, with each layer's own
 * opacity and vertical drift. Leaves the context's state as it found it.
 * A layer with a numeric `active` (the word being spoken) draws that word in
 * `highlight`; without a `highlight` colour, or without `active`, the caption
 * is drawn plain, exactly as before.
 */
export function drawCaptionLayers(ctx, layers, { color = "#F4F1EA", centerYPercent = null, highlight = null, style = "box", frame = VERTICAL, font = null, scale = 1 } = {}) {
  if (resolveCaptionStyle(style) === "lyric") {
    drawLyricLayers(ctx, layers, { color, centerYPercent, highlight, frame, font, scale });
    return;
  }
  const face = fontOf(font);
  const S = { ...CAPTION_STYLE, fontSize: CAPTION_STYLE.fontSize * scale, lineHeight: CAPTION_STYLE.lineHeight * scale };
  const baseY = centerYPercent === null
    ? Math.round((frame.height * frame.captionY.box) / 100)
    : (frame.height * resolveCaptionY(centerYPercent, "box", frame)) / 100;
  const maxBox = frame.width - S.marginX * 2;
  for (const layer of layers || []) {
    const alpha = Math.max(0, Math.min(1, layer.alpha));
    if (!layer.text || alpha <= 0) continue;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${face.box} ${S.fontSize}px ${face.family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const measure = (str) => ctx.measureText(str).width;
    const lines = wrapCaption(layer.text, measure, maxBox - S.padX * 2);
    const widest = lines.reduce((m, line) => Math.max(m, measure(line)), 0);
    const boxW = Math.min(maxBox, Math.ceil(widest) + S.padX * 2);
    const boxH = lines.length * S.lineHeight + S.padY * 2;
    const centerY = baseY + layer.lift * S.fontSize * CAPTION_LIFT_EM;
    const top = centerY - boxH / 2;

    ctx.fillStyle = "rgba(5, 5, 7, 0.72)";
    ctx.fillRect((frame.width - boxW) / 2, top, boxW, boxH);

    if (highlight && typeof layer.active === "number") {
      // Word by word, left-aligned from where the centred line would start.
      ctx.textAlign = "left";
      const space = measure(" ");
      wrapCaptionWords(layer.text, measure, maxBox - S.padX * 2).forEach((line, i) => {
        const widths = line.map((tok) => measure(tok.text));
        const { xs, total } = layoutLine(line, widths, space);
        const y = top + S.padY + S.lineHeight * (i + 0.5);
        const x0 = (frame.width - total) / 2;
        line.forEach((tok, k) => {
          ctx.fillStyle = tok.word === layer.active ? highlight : color;
          ctx.fillText(tok.text, x0 + xs[k], y);
        });
      });
    } else {
      ctx.fillStyle = color;
      lines.forEach((line, i) => {
        ctx.fillText(line, frame.width / 2, top + S.padY + S.lineHeight * (i + 0.5));
      });
    }
    ctx.restore();
  }
}

/**
 * The lyric style: big text, no box, a dark outline for legibility. A layer
 * with `active` dims the words after it (not sung yet) and draws the active
 * word in `highlight`; without `active` every word is drawn in full.
 */
function drawLyricLayers(ctx, layers, { color, centerYPercent, highlight, frame, font: fontId, scale }) {
  const face = fontOf(fontId);
  const font = (k) => `${face.lyric} ${LYRIC_STYLE.fontSize * k}px ${face.family}`;
  const baseY = (frame.height * resolveCaptionY(centerYPercent, "lyric", frame)) / 100;
  const maxWidth = frame.width - LYRIC_STYLE.marginX * 2;
  for (const layer of layers || []) {
    const alpha = Math.max(0, Math.min(1, layer.alpha));
    if (!layer.text || alpha <= 0) continue;

    ctx.save();
    const measure = (str) => ctx.measureText(str).width;
    // Long paragraphs are judged at the usual size, so a chosen size always shows.
    const k = scale * frame.lyricScale * fitLyricScale(layer.text, (fit) => {
      ctx.font = font(frame.lyricScale * fit);
      return wrapCaptionWords(layer.text, measure, maxWidth).length;
    });
    const S = { ...LYRIC_STYLE, fontSize: LYRIC_STYLE.fontSize * k, lineHeight: LYRIC_STYLE.lineHeight * k, strokeWidth: LYRIC_STYLE.strokeWidth * k };
    ctx.font = font(k);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = S.strokeWidth;
    ctx.strokeStyle = "rgba(5, 5, 7, 0.9)";

    const space = measure(" ");
    const lines = wrapCaptionWords(layer.text, measure, maxWidth);
    const centerY = baseY + layer.lift * S.fontSize * CAPTION_LIFT_EM;
    const hasActive = typeof layer.active === "number";
    lines.forEach((line, i) => {
      const widths = line.map((tok) => measure(tok.text));
      const { xs, total } = layoutLine(line, widths, space);
      const y = centerY + (i - (lines.length - 1) / 2) * S.lineHeight;
      const x0 = (frame.width - total) / 2;
      line.forEach((tok, k) => {
        const x = x0 + xs[k];
        const unsung = hasActive && tok.word > layer.active;
        ctx.globalAlpha = alpha * (unsung ? S.unsungAlpha : 1);
        ctx.fillStyle = hasActive && highlight && tok.word === layer.active ? highlight : color;
        ctx.strokeText(tok.text, x, y);
        ctx.fillText(tok.text, x, y);
      });
    });
    ctx.restore();
  }
}
