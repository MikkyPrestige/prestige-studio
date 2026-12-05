import { describe, expect, it } from "vitest";
import {
  CAPTION_LIFT_EM,
  CAPTION_STYLE,
  CAPTION_Y_PERCENT,
  resolveCaptionY,
  captionText,
  drawCaptionLayers,
  estimateCaptionLines,
  wrapCaption,
} from "../src/studio/captions.js";
import { OUTPUT_WIDTH } from "../src/studio/stage-constants.js";

// Every character is 10 units wide, so widths are easy to reason about.
const measure = (s) => s.length * 10;

describe("captionText", () => {
  it("trims, and treats missing, non-string and blank captions as none", () => {
    expect(captionText({ caption: "  HELLO  " })).toBe("HELLO");
    expect(captionText({ caption: "   " })).toBe("");
    expect(captionText({ caption: "" })).toBe("");
    for (const bad of [null, undefined, {}, { caption: 5 }, { caption: null }]) {
      expect(captionText(bad)).toBe("");
    }
  });

  it("keeps manual line breaks, trims each line, drops blank lines, collapses runs of spaces", () => {
    expect(captionText({ caption: " ONE \n\n  TWO   THREE \r\n FOUR " })).toBe("ONE\nTWO THREE\nFOUR");
    expect(captionText({ caption: "\n\n" })).toBe("");
  });
});

describe("estimateCaptionLines", () => {
  it("is 0 for nothing, counts manual lines, and rounds long lines up", () => {
    expect(estimateCaptionLines("")).toBe(0);
    expect(estimateCaptionLines("SHORT")).toBe(1);
    expect(estimateCaptionLines("A\nB\nC")).toBe(3);
    expect(estimateCaptionLines("x".repeat(38))).toBe(1);
    expect(estimateCaptionLines("x".repeat(39))).toBe(2);
  });
});

describe("wrapCaption", () => {
  it("keeps a short caption on one line", () => {
    expect(wrapCaption("HELLO WORLD", measure, 200)).toEqual(["HELLO WORLD"]);
  });

  it("wraps greedily at the width, never exceeding it", () => {
    const lines = wrapCaption("ONE TWO THREE FOUR FIVE", measure, 100);
    expect(lines).toEqual(["ONE TWO", "THREE FOUR", "FIVE"]);
    for (const l of lines) expect(measure(l)).toBeLessThanOrEqual(100);
  });

  it("honours manual breaks", () => {
    expect(wrapCaption("AB\nCD", measure, 500)).toEqual(["AB", "CD"]);
  });

  it("splits a word that is too long for any line instead of letting it overflow", () => {
    const lines = wrapCaption("A SUPERCALIFRAGILISTIC B", measure, 100);
    for (const l of lines) expect(measure(l)).toBeLessThanOrEqual(100);
    expect(lines.join("").replace(/ /g, "")).toBe("ASUPERCALIFRAGILISTICB");
  });

  it("returns nothing for empty text and never loops on odd input", () => {
    expect(wrapCaption("", measure, 100)).toEqual([]);
    expect(wrapCaption("   ", measure, 100)).toEqual([]);
    expect(wrapCaption("WORD", () => 999, 1).length).toBeGreaterThan(0); // everything "too wide"
  });
});

// A recording stand-in for a 2D canvas context.
function fakeCtx() {
  const calls = [];
  const state = { globalAlpha: 1, font: "", fillStyle: "", textAlign: "", textBaseline: "" };
  const stack = [];
  const ctx = new Proxy(state, {
    get(t, k) {
      if (k === "calls") return calls;
      if (k === "measureText") return (s) => ({ width: s.length * 20 });
      if (k === "save") return () => stack.push({ ...t });
      if (k === "restore") return () => Object.assign(t, stack.pop());
      if (k === "fillRect") return (...a) => calls.push({ op: "rect", a, alpha: t.globalAlpha, fill: t.fillStyle });
      if (k === "fillText") return (...a) => calls.push({ op: "text", a, alpha: t.globalAlpha, fill: t.fillStyle });
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}

describe("drawCaptionLayers", () => {
  const S = CAPTION_STYLE;

  it("draws nothing for no layers, blank text or zero opacity", () => {
    const ctx = fakeCtx();
    drawCaptionLayers(ctx, []);
    drawCaptionLayers(ctx, undefined);
    drawCaptionLayers(ctx, [{ text: "", alpha: 1, lift: 0 }, { text: "HI", alpha: 0, lift: 0 }]);
    expect(ctx.calls).toEqual([]);
  });

  it("draws a box sized to the text, centred, with the text on top", () => {
    const ctx = fakeCtx();
    drawCaptionLayers(ctx, [{ text: "HELLO", alpha: 1, lift: 0 }]); // 5 chars * 20 = 100 wide
    const [rect, text] = ctx.calls;
    expect(rect.op).toBe("rect");
    const [x, y, w, h] = rect.a;
    expect(w).toBe(100 + S.padX * 2);
    expect(x).toBeCloseTo((OUTPUT_WIDTH - w) / 2, 9);
    expect(h).toBe(S.lineHeight + S.padY * 2);
    expect(y + h / 2).toBeCloseTo(S.centerY, 9);
    expect(text.op).toBe("text");
    expect(text.a[0]).toBe("HELLO");
    expect(text.a[1]).toBe(OUTPUT_WIDTH / 2);
  });

  it("wraps long captions inside the safe margins and grows the box per line", () => {
    const ctx = fakeCtx();
    drawCaptionLayers(ctx, [{ text: "WORD ".repeat(40).trim(), alpha: 1, lift: 0 }]);
    const [x, , w] = ctx.calls[0].a;
    expect(x).toBeGreaterThanOrEqual(S.marginX - 1e-9);
    expect(x + w).toBeLessThanOrEqual(OUTPUT_WIDTH - S.marginX + 1e-9);
    expect(ctx.calls.filter((c) => c.op === "text").length).toBeGreaterThan(2);
  });

  it("applies each layer's opacity and drift, and leaves the context as it found it", () => {
    const ctx = fakeCtx();
    ctx.globalAlpha = 0.85;
    drawCaptionLayers(ctx, [
      { text: "OLD", alpha: 0.25, lift: -1 },
      { text: "NEW", alpha: 0.75, lift: 1 },
    ]);
    const rects = ctx.calls.filter((c) => c.op === "rect");
    expect(rects.map((r) => r.alpha)).toEqual([0.25, 0.75]);
    const drift = S.fontSize * CAPTION_LIFT_EM;
    const mid = (r) => r.a[1] + r.a[3] / 2;
    expect(mid(rects[0])).toBeCloseTo(S.centerY - drift, 9); // leaving: up
    expect(mid(rects[1])).toBeCloseTo(S.centerY + drift, 9); // arriving: from below
    expect(ctx.globalAlpha).toBe(0.85);
  });

  it("clamps out-of-range opacity and uses the colour it is given", () => {
    const ctx = fakeCtx();
    drawCaptionLayers(ctx, [{ text: "HI", alpha: 7, lift: 0 }], { color: "#123456" });
    expect(ctx.calls[0].alpha).toBe(1);
    expect(ctx.calls.find((c) => c.op === "text").fill).toBe("#123456");
  });
});

describe("caption height", () => {
  it("defaults to 86% of the frame (1651 px), the lowest safe height", () => {
    expect(CAPTION_STYLE.centerY).toBe(1651);
    expect(CAPTION_Y_PERCENT.default).toBe(CAPTION_Y_PERCENT.safeMax);
    expect(resolveCaptionY(undefined)).toBe(CAPTION_Y_PERCENT.default);
  });
  it("resolveCaptionY clamps and ignores non-numbers", () => {
    expect(resolveCaptionY(70)).toBe(70);
    expect(resolveCaptionY(10)).toBe(CAPTION_Y_PERCENT.min);
    expect(resolveCaptionY(99)).toBe(CAPTION_Y_PERCENT.max);
    expect(resolveCaptionY("80")).toBe(CAPTION_Y_PERCENT.default);
    expect(resolveCaptionY(NaN)).toBe(CAPTION_Y_PERCENT.default);
  });
  it("drawCaptionLayers puts the box at a sheet's captionY", () => {
    const ctx = fakeCtx();
    drawCaptionLayers(ctx, [{ text: "HELLO", alpha: 1, lift: 0 }], { centerYPercent: 70 });
    const [, y, , h] = ctx.calls[0].a;
    expect(y + h / 2).toBeCloseTo(1920 * 0.7, 9);
  });
});
