import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HEADER_Y, OUTPUT_HEIGHT } from "../src/studio/stage-constants.js";
import { CAPTION_STYLE, CAPTION_Y_PERCENT } from "../src/studio/captions.js";
import { drawSafeZoneOverlay } from "../src/studio/exporter.js";

// The preview is CSS and the export is canvas drawing. Both must put the brand
// strip and the caption at the same height, or what you see is not what you get.

const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
const topOf = (selector) => {
  const block = css.match(new RegExp(`${selector.replace(".", "\\.")}\\s*\\{[^}]*\\}`))?.[0] || "";
  return Number(block.match(/top:\s*([\d.]+)%/)?.[1]);
};

describe("preview and export agree on heights", () => {
  it("brand strip: the CSS percentage is HEADER_Y of the frame", () => {
    expect((topOf(".top-header") / 100) * OUTPUT_HEIGHT).toBeCloseTo(HEADER_Y, 0);
  });

  it("caption: the CSS percentage is the default caption height", () => {
    expect(topOf(".caption-box")).toBe(CAPTION_Y_PERCENT.default);
    expect((topOf(".caption-box") / 100) * OUTPUT_HEIGHT).toBeCloseTo(CAPTION_STYLE.centerY, 0);
  });

  it("the export draws the brand strip at HEADER_Y", () => {
    const rects = [];
    const ctx = new Proxy({}, { get: (_t, k) => (k === "strokeRect" ? (...a) => rects.push(a) : () => ({ width: 10 })), set: () => true });
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", caption: null, captions: [] });
    expect(rects.length).toBeGreaterThan(0);
    expect(rects[0][1]).toBe(HEADER_Y - 34);
  });

  it("the default caption height is no lower than the safe limit", () => {
    expect(CAPTION_Y_PERCENT.default).toBeLessThanOrEqual(CAPTION_Y_PERCENT.safeMax);
  });
});
