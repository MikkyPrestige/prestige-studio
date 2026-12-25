import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOGO_GAP, LOGO_SIZE, loadBrandLogo } from "../src/studio/brandLogo.js";
import { drawSafeZoneOverlay } from "../src/studio/exporter.js";
import { HEADER_Y } from "../src/studio/stage-constants.js";

const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
const exporter = readFileSync(new URL("../src/studio/exporter.js", import.meta.url), "utf8");

function recordingCtx() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (_t, k) => (k === "calls" ? calls : (...a) => { calls.push([k, ...a]); return { width: 10 }; }),
    set: () => true,
  });
  return { ctx, calls };
}

describe("loadBrandLogo", () => {
  it("resolves the image once it loads, with the url set", async () => {
    const img = {};
    const p = loadBrandLogo({ url: "x.jpg", createImage: () => img });
    img.onload();
    expect(await p).toBe(img);
    expect(img.src).toBe("x.jpg");
  });

  it("resolves null when the image fails", async () => {
    const img = {};
    const p = loadBrandLogo({ createImage: () => img });
    img.onerror();
    expect(await p).toBeNull();
  });

  it("resolves null when it never loads", async () => {
    expect(await loadBrandLogo({ createImage: () => ({}), timeoutMs: 5 })).toBeNull();
  });

  it("resolves null when there is no Image to create", async () => {
    expect(await loadBrandLogo({ createImage: () => { throw new Error("no Image"); } })).toBeNull();
  });
});

describe("drawSafeZoneOverlay with the logo", () => {
  const logo = { tag: "logo" };

  it("draws the logo at the preview size, centred on the header line, and no P box", () => {
    const { ctx, calls } = recordingCtx();
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", captions: [], logo });
    const draw = calls.find((c) => c[0] === "drawImage");
    expect(draw).toEqual(["drawImage", logo, 84, HEADER_Y - LOGO_SIZE / 2, LOGO_SIZE, LOGO_SIZE]);
    expect(calls.some((c) => c[0] === "strokeRect")).toBe(false);
    expect(calls.some((c) => c[0] === "fillText" && c[1] === "P")).toBe(false);
  });

  it("starts the brand text after the logo and its gap", () => {
    const { ctx, calls } = recordingCtx();
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", captions: [], logo });
    const text = calls.find((c) => c[0] === "fillText" && /PRESTIGE/.test(c[1]));
    expect(text[2]).toBe(84 + LOGO_SIZE + LOGO_GAP);
  });

  it("falls back to the drawn P box when there is no logo", () => {
    const { ctx, calls } = recordingCtx();
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", captions: [] });
    expect(calls.some((c) => c[0] === "strokeRect")).toBe(true);
    expect(calls.some((c) => c[0] === "fillText" && c[1] === "P")).toBe(true);
    expect(calls.some((c) => c[0] === "drawImage")).toBe(false);
  });
});

describe("the export matches the preview badge", () => {
  it("logo size and gap are the preview's 32px and 10px, scaled to 1080 wide", () => {
    const badge = css.match(/\.p-badge\s*\{[^}]*\}/)[0];
    const px = Number(badge.match(/width:\s*(\d+)px/)[1]);
    const gap = Number(css.match(/\.top-header\s*\{[^}]*\}/)[0].match(/gap:\s*(\d+)px/)[1]);
    const scale = 1080 / 360;
    expect(LOGO_SIZE).toBe(px * scale);
    expect(LOGO_GAP).toBe(gap * scale);
  });

  it("the export loads the logo and hands it to the overlay", () => {
    expect(exporter).toMatch(/const logo = showLogo \? await loadBrandLogo\(\) : null/);
    expect(exporter).toMatch(/captionStyle: cueSheet\.captionStyle,\s*logo,\s*showLogo,/);
  });
});
