import { afterEach, describe, expect, it } from "vitest";
import {
  fitLyricScale,
  CAPTION_STYLES,
  CAPTION_Y_PERCENT,
  LYRIC_CHARS_PER_LINE,
  LYRIC_STYLE,
  drawCaptionLayers,
  estimateCaptionLines,
  resolveCaptionStyle,
  resolveCaptionY,
} from "../src/studio/captions.js";
import { paintCaption } from "../src/ui/caption-dom.js";
import { drawSafeZoneOverlay } from "../src/studio/exporter.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { OUTPUT_WIDTH } from "../src/studio/stage-constants.js";

const IVORY = "#F4F1EA";
const GOLD = "#D4AF37";

// A recording 2D context; every character is 20 px wide.
function fakeCtx() {
  const calls = [];
  const state = { globalAlpha: 1, font: "", fillStyle: "", strokeStyle: "", lineWidth: 0, lineJoin: "", textAlign: "", textBaseline: "" };
  const stack = [];
  return new Proxy(state, {
    get(t, k) {
      if (k === "calls") return calls;
      if (k === "measureText") return (s) => ({ width: s.length * 20 });
      if (k === "save") return () => stack.push({ ...t });
      if (k === "restore") return () => Object.assign(t, stack.pop());
      if (k === "strokeRect") return () => {};
      if (k === "fillRect") return (...a) => calls.push({ op: "rect", a });
      for (const op of ["fillText", "strokeText"]) {
        if (k === op) return (...a) => calls.push({ op, a, alpha: t.globalAlpha, fill: t.fillStyle, width: t.lineWidth, font: t.font });
      }
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

const draw = (layer, opts = {}) => {
  const c = fakeCtx();
  drawCaptionLayers(c, [layer], { color: IVORY, highlight: GOLD, style: "lyric", ...opts });
  return c.calls;
};
const fills = (calls) => calls.filter((c) => c.op === "fillText");

describe("caption style helpers", () => {
  it("only 'lyric' selects the lyric style; anything else is the box", () => {
    expect(CAPTION_STYLES).toEqual(["box", "lyric"]);
    expect(resolveCaptionStyle("lyric")).toBe("lyric");
    for (const v of ["box", "LYRIC", "", null, undefined, 3]) expect(resolveCaptionStyle(v)).toBe("box");
  });
  it("the lyric style shares the low default, and a sheet's captionY still wins and is clamped", () => {
    expect(resolveCaptionY(undefined)).toBe(CAPTION_Y_PERCENT.default);
    expect(resolveCaptionY(undefined, "lyric")).toBe(CAPTION_Y_PERCENT.lyricDefault);
    expect(CAPTION_Y_PERCENT.lyricDefault).toBe(CAPTION_Y_PERCENT.default);
    expect(resolveCaptionY(70, "lyric")).toBe(70);
    expect(resolveCaptionY(10, "lyric")).toBe(CAPTION_Y_PERCENT.min);
  });
  it("estimates lines for a narrower character count", () => {
    expect(estimateCaptionLines("x".repeat(20), LYRIC_CHARS_PER_LINE)).toBe(1);
    expect(estimateCaptionLines("x".repeat(21), LYRIC_CHARS_PER_LINE)).toBe(2);
    expect(estimateCaptionLines("x".repeat(39))).toBe(2); // default unchanged
  });
});

describe("drawCaptionLayers: lyric style", () => {
  it("draws no box, and outlines each word before filling it", () => {
    const calls = draw({ text: "ONE TWO", alpha: 1, lift: 0 });
    expect(calls.some((c) => c.op === "rect")).toBe(false);
    expect(calls.map((c) => c.op)).toEqual(["strokeText", "fillText", "strokeText", "fillText"]);
    expect(calls[0].width).toBe(LYRIC_STYLE.strokeWidth);
    expect(calls[1].font).toContain(`${LYRIC_STYLE.fontSize}px`);
  });
  it("centres the line, one space between words, at the lyric height by default", () => {
    const f = fills(draw({ text: "AB CD", alpha: 1, lift: 0 }));
    const total = 5 * 20;
    expect(f[0].a[1]).toBeCloseTo((OUTPUT_WIDTH - total) / 2, 9);
    expect(f[1].a[1]).toBeCloseTo((OUTPUT_WIDTH - total) / 2 + 3 * 20, 9);
    expect(f[0].a[2]).toBeCloseTo((1920 * CAPTION_Y_PERCENT.lyricDefault) / 100, 9);
  });
  it("honours captionY and spreads several lines around it", () => {
    const text = Array.from({ length: 30 }, (_, i) => `W${i}`).join(" ");
    const f = fills(draw({ text, alpha: 1, lift: 0 }, { centerYPercent: 70 }));
    const rows = [...new Set(f.map((c) => c.a[2]))].sort((a, b) => a - b);
    expect(rows.length).toBeGreaterThan(2);
    expect(rows[1] - rows[0]).toBeCloseTo(LYRIC_STYLE.lineHeight, 9);
    expect((rows[0] + rows[rows.length - 1]) / 2).toBeCloseTo((1920 * 70) / 100, 9);
    expect(f.map((c) => c.a[0]).join(" ")).toBe(text);
  });
  it("dims words not sung yet, colours the word being sung, and leaves sung words in full", () => {
    const f = fills(draw({ text: "ONE TWO THREE", alpha: 1, lift: 0, active: 1 }));
    expect(f.map((c) => [c.a[0], c.fill, c.alpha])).toEqual([
      ["ONE", IVORY, 1],
      ["TWO", GOLD, 1],
      ["THREE", IVORY, LYRIC_STYLE.unsungAlpha],
    ]);
  });
  it("shows every word dimmed before the first is sung", () => {
    const f = fills(draw({ text: "ONE TWO", alpha: 1, lift: 0, active: -1 }));
    expect(f.every((c) => c.alpha === LYRIC_STYLE.unsungAlpha && c.fill === IVORY)).toBe(true);
  });
  it("shows every word in full when the cue has no word times", () => {
    const f = fills(draw({ text: "ONE TWO", alpha: 1, lift: 0 }));
    expect(f.every((c) => c.alpha === 1 && c.fill === IVORY)).toBe(true);
  });
  it("multiplies the fade into every word and leaves the context as it found it", () => {
    const ctx = fakeCtx();
    ctx.globalAlpha = 0.9; ctx.textAlign = "right"; ctx.fillStyle = "#123456";
    drawCaptionLayers(ctx, [{ text: "ONE TWO", alpha: 0.5, lift: 0, active: 0 }], { color: IVORY, highlight: GOLD, style: "lyric" });
    expect(fills(ctx.calls).map((c) => c.alpha)).toEqual([0.5, 0.5 * LYRIC_STYLE.unsungAlpha]);
    expect(ctx.globalAlpha).toBe(0.9);
    expect(ctx.textAlign).toBe("right");
    expect(ctx.fillStyle).toBe("#123456");
  });
  it("draws nothing for blank text or zero opacity, and an unknown style draws the box", () => {
    expect(draw({ text: "", alpha: 1, lift: 0 })).toEqual([]);
    expect(draw({ text: "ONE", alpha: 0, lift: 0 })).toEqual([]);
    const c = fakeCtx();
    drawCaptionLayers(c, [{ text: "ONE", alpha: 1, lift: 0 }], { color: IVORY, style: "nonsense" });
    expect(c.calls[0].op).toBe("rect");
  });
});

describe("export: the overlay passes the style through", () => {
  const layers = [{ text: "ONE TWO", alpha: 1, lift: 0, active: 0 }];
  it("draws lyric captions (outlined words, no box) when the sheet asks for them", () => {
    const c = fakeCtx();
    drawSafeZoneOverlay(c, { title: "T", accent: GOLD, captions: layers, captionStyle: "lyric" });
    expect(c.calls.some((x) => x.op === "strokeText")).toBe(true);
    expect(c.calls.some((x) => x.op === "rect")).toBe(false);
  });
  it("draws the box caption without a style", () => {
    const c = fakeCtx();
    drawSafeZoneOverlay(c, { title: "T", accent: GOLD, captions: layers });
    expect(c.calls.some((x) => x.op === "rect")).toBe(true);
    expect(c.calls.some((x) => x.op === "strokeText")).toBe(false);
  });
});

describe("validator: captionStyle", () => {
  const sheet = (extra, caption = "ONE TWO") => ({
    title: "T", duration: 4, ...extra,
    cues: [{ start: 0, end: 4, action: "LUKSO_NETWORK", caption }],
  });
  it("keeps 'lyric' on the sheet and drops 'box' (the default)", () => {
    expect(validateCueSheet(sheet({ captionStyle: "lyric" })).sheet.captionStyle).toBe("lyric");
    expect(validateCueSheet(sheet({ captionStyle: "box" })).sheet.captionStyle).toBeUndefined();
    expect(validateCueSheet(sheet({})).sheet.captionStyle).toBeUndefined();
    expect(validateCueSheet(sheet({ captionStyle: "lyric" })).warnings).toEqual([]);
  });
  it("warns on an unknown style and uses the box", () => {
    for (const bad of ["lyrics", "fancy", 3, true]) {
      const r = validateCueSheet(sheet({ captionStyle: bad }));
      expect(r.errors).toEqual([]);
      expect(r.warnings.some((w) => w.field === "captionStyle"), String(bad)).toBe(true);
      expect(r.sheet.captionStyle).toBeUndefined();
    }
    expect(validateCueSheet(sheet({ captionStyle: "lyrics" })).warnings[0].message).toMatch(/lyric/);
  });
  it("counts lines at the lyric's narrower width", () => {
    const text = "ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN ELEVEN TWELVE THIRTEEN"; // 70 chars: 2 box lines, 4 lyric lines
    expect(validateCueSheet(sheet({}, text)).warnings).toEqual([]);
    const lyric = validateCueSheet(sheet({ captionStyle: "lyric" }, text));
    expect(lyric.warnings.some((w) => w.field === "caption")).toBe(true);
    expect(validateCueSheet(sheet({ captionStyle: "lyric" }, "THAT WAS THE PLAN\nNO RUSH, NO RUSH")).warnings).toEqual([]);
  });
});

describe("preview: paintCaption marks words still to come", () => {
  const realDoc = globalThis.document;
  afterEach(() => { globalThis.document = realDoc; });
  const fakeEl = () => {
    const el = { dataset: {}, children: [], textContent: "", replaceChildren(...n) { this.children = n.filter((x) => x.isSpan); } };
    return el;
  };
  it("toggles 'active' on the sung word and 'unsung' on every word after it", () => {
    globalThis.document = {
      createTextNode: (t) => ({ isSpan: false, t }),
      createElement: () => {
        const set = new Set();
        return { isSpan: true, dataset: {}, className: "", textContent: "", classList: { toggle: (c, on) => (on ? set.add(c) : set.delete(c)), has: (c) => set.has(c) } };
      },
    };
    const el = fakeEl();
    paintCaption(el, { text: "ONE TWO THREE", active: 1 });
    expect(el.children.map((s) => [s.classList.has("active"), s.classList.has("unsung")])).toEqual([[false, false], [true, false], [false, true]]);
    paintCaption(el, { text: "ONE TWO THREE", active: -1 });
    expect(el.children.map((s) => s.classList.has("unsung"))).toEqual([true, true, true]);
    paintCaption(el, { text: "ONE TWO THREE", active: 2 });
    expect(el.children.map((s) => s.classList.has("unsung"))).toEqual([false, false, false]);
  });
});

describe("long lyrics shrink to fit", () => {
  const lines = (chars) => (scale) => Math.ceil((chars * scale) / 20);

  it("keeps the full size up to three lines, then shrinks, down to half", () => {
    expect(fitLyricScale("a", lines(60))).toBe(1);
    expect(fitLyricScale("a", lines(80))).toBe(0.75);
    expect(fitLyricScale("a", lines(400))).toBe(0.5);
  });

  it("allows as many lines as were typed", () => {
    expect(fitLyricScale("a\nb\nc\nd", () => 4)).toBe(1);
  });
});
