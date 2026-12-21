import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HEADER_Y, OUTPUT_HEIGHT } from "../src/studio/stage-constants.js";
import { CAPTION_STYLE, CAPTION_Y_PERCENT } from "../src/studio/captions.js";
import { drawSafeZoneOverlay } from "../src/studio/exporter.js";
import { LOGO_SIZE } from "../src/studio/brandLogo.js";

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

  it("brand strip: the preview centres it on that height, like the export, so the logo sits in the same place", () => {
    const block = css.match(/\.top-header\s*\{[^}]*\}/)[0];
    expect(block).toMatch(/transform:\s*translateY\(-50%\)/);
  });

  it("the logo is 96 px (a third bigger than before) and clear of the top edge of the frame", () => {
    expect(LOGO_SIZE).toBe(96);
    expect(HEADER_Y - LOGO_SIZE / 2).toBeGreaterThanOrEqual(60);
  });

  it("the export draws the logo centred on HEADER_Y", () => {
    const calls = [];
    const ctx = new Proxy({}, { get: (_t, k) => (...a) => { calls.push([k, ...a]); return { width: 10 }; }, set: () => true });
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", caption: null, captions: [], logo: {} });
    const draw = calls.find((c) => c[0] === "drawImage");
    expect(draw[3] + draw[5] / 2).toBe(HEADER_Y);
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
