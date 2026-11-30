// Caption text, layout and timing rules shared by the live preview and the MP4
// export, so both show the same thing.

import { OUTPUT_WIDTH } from "./stage-constants.js";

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
export const CAPTION_Y_PERCENT = { default: 83.33, min: 50, max: 92, safeMax: 86 };

/** The caption's vertical centre in percent, from a sheet's captionY (or the default). */
export function resolveCaptionY(value) {
  const L = CAPTION_Y_PERCENT;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(L.max, Math.max(L.min, value))
    : L.default;
}

// Layout in output pixels (1080 x 1920). The preview mirrors it in CSS.
export const CAPTION_STYLE = {
  centerY: Math.round((1920 * CAPTION_Y_PERCENT.default) / 100), // 1600; see CAPTION_Y_PERCENT
  fontSize: 40,
  lineHeight: 52,
  marginX: 84,
  padX: 28,
  padY: 14,
};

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
export function estimateCaptionLines(text) {
  if (!text) return 0;
  return text
    .split("\n")
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / CAPTION_CHARS_PER_LINE)), 0);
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
    for (const word of manual.split(" ").filter(Boolean)) {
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
      } else if (current && measure(`${current} ${word}`) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = current ? `${current} ${word}` : word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Draws caption layers (from timeline.captionsAt) onto the 1080 x 1920 export
 * canvas: a dark box sized to the text, centred, with each layer's own
 * opacity and vertical drift. Leaves the context's state as it found it.
 */
export function drawCaptionLayers(ctx, layers, { color = "#F4F1EA", centerYPercent = null } = {}) {
  const S = CAPTION_STYLE;
  const baseY = centerYPercent === null ? S.centerY : (1920 * resolveCaptionY(centerYPercent)) / 100;
  const maxBox = OUTPUT_WIDTH - S.marginX * 2;
  for (const layer of layers || []) {
    const alpha = Math.max(0, Math.min(1, layer.alpha));
    if (!layer.text || alpha <= 0) continue;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${S.fontSize}px system-ui, -apple-system, sans-serif`;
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
    ctx.fillRect((OUTPUT_WIDTH - boxW) / 2, top, boxW, boxH);

    ctx.fillStyle = color;
    lines.forEach((line, i) => {
      ctx.fillText(line, OUTPUT_WIDTH / 2, top + S.padY + S.lineHeight * (i + 0.5));
    });
    ctx.restore();
  }
}
