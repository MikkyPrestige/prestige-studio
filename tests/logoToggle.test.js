import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOGO_SIZE } from "../src/studio/brandLogo.js";
import { drawSafeZoneOverlay } from "../src/studio/exporter.js";
import { applySheetField } from "../src/studio/sheetEdit.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { TEMPLATES } from "../src/studio/templates.js";
import { loadCueSheet } from "../src/studio/schema.js";

const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const css = read("../src/style.css");
const main = read("../src/main.js");
const exporter = read("../src/studio/exporter.js");

const sheet = (extra = {}) => ({
  title: "T", duration: 4, ...extra,
  cues: [{ start: 0, end: 4, action: "LUKSO_NETWORK", caption: "ONE" }],
});

function recordingCtx() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (_t, k) => (k === "calls" ? calls : (...a) => { calls.push([k, ...a]); return { width: 10 }; }),
    set: () => true,
  });
  return { ctx, calls };
}

describe("validator: logo", () => {
  it("keeps false and drops true or a missing key (the default)", () => {
    expect(validateCueSheet(sheet({ logo: false })).sheet.logo).toBe(false);
    expect(validateCueSheet(sheet({ logo: true })).sheet.logo).toBeUndefined();
    expect(validateCueSheet(sheet()).sheet.logo).toBeUndefined();
    expect(validateCueSheet(sheet({ logo: false })).warnings).toEqual([]);
  });
  it("warns on anything that is not true or false and keeps the logo", () => {
    for (const bad of ["off", "false", 0, 1, null, {}]) {
      const r = validateCueSheet(sheet({ logo: bad }));
      expect(r.warnings.some((w) => w.field === "logo"), String(bad)).toBe(true);
      expect(r.sheet.logo, String(bad)).toBeUndefined();
    }
  });
  it("is a known key, so it never triggers the unknown-key warning", () => {
    expect(validateCueSheet(sheet({ logo: false })).warnings.some((w) => /Unknown top-level key/.test(w.message))).toBe(false);
  });
  it("loadCueSheet carries it through", () => {
    expect(loadCueSheet(JSON.stringify(sheet({ logo: false }))).sheet.logo).toBe(false);
  });
});

describe("applySheetField: logo", () => {
  const text = (o) => JSON.stringify(o, null, 2);
  it("false writes the key before the cues; true removes it", () => {
    const off = applySheetField(text(sheet()), "logo", false);
    const parsed = JSON.parse(off.text);
    expect(parsed.logo).toBe(false);
    const keys = Object.keys(parsed);
    expect(keys.indexOf("logo")).toBeLessThan(keys.indexOf("cues"));
    expect(off.message).toMatch(/off/i);
    const on = applySheetField(off.text, "logo", true);
    expect("logo" in JSON.parse(on.text)).toBe(false);
  });
  it("false twice changes nothing more", () => {
    const off = applySheetField(text(sheet()), "logo", false);
    expect(JSON.parse(applySheetField(off.text, "logo", false).text).logo).toBe(false);
  });
  it("refuses anything that is not a boolean", () => {
    for (const v of ["off", 0, null, undefined]) expect(applySheetField(text(sheet()), "logo", v).error, String(v)).toMatch(/on or off/);
  });
  it("the result validates without a warning", () => {
    const off = applySheetField(text(sheet()), "logo", false);
    expect(validateCueSheet(JSON.parse(off.text)).warnings).toEqual([]);
  });
});

describe("drawSafeZoneOverlay with the logo off", () => {
  const logo = { tag: "logo" };
  it("draws no logo and no P box, even when the logo image is there", () => {
    const { ctx, calls } = recordingCtx();
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", captions: [], logo, showLogo: false });
    expect(calls.some((c) => c[0] === "drawImage")).toBe(false);
    expect(calls.some((c) => c[0] === "strokeRect")).toBe(false);
    expect(calls.some((c) => c[0] === "fillText" && c[1] === "P")).toBe(false);
  });
  it("draws no P box when the logo is off and the image never loaded", () => {
    const { ctx, calls } = recordingCtx();
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", captions: [], showLogo: false });
    expect(calls.some((c) => c[0] === "strokeRect")).toBe(false);
  });
  it("starts the header text at the left margin and keeps the tag and title", () => {
    const { ctx, calls } = recordingCtx();
    drawSafeZoneOverlay(ctx, { title: "My clip", accent: "#FF2975", captions: [], logo, showLogo: false });
    const text = calls.find((c) => c[0] === "fillText" && /PRESTIGE/.test(c[1]));
    expect(text[1]).toBe("PRESTIGE  //  MY CLIP");
    expect(text[2]).toBe(84);
    expect(text[2]).toBeLessThan(84 + LOGO_SIZE);
  });
  it("still draws the logo by default", () => {
    const { ctx, calls } = recordingCtx();
    drawSafeZoneOverlay(ctx, { title: "T", accent: "#FF2975", captions: [], logo });
    expect(calls.some((c) => c[0] === "drawImage")).toBe(true);
  });
});

describe("the logo choice reaches the page", () => {
  it("the preview hides the badge from the sheet, with a rule that wins over its display", () => {
    expect(main).toMatch(/pBadgeEl\.hidden = cueSheet\.logo === false/);
    expect(css).toMatch(/\.p-badge\[hidden\]\s*\{\s*display:\s*none/);
  });
  it("the export reads the sheet's setting, so single and Batch export both follow it", () => {
    expect(exporter).toMatch(/const showLogo = cueSheet\.logo !== false;/);
  });
  it("every built-in template keeps the logo", () => {
    for (const t of TEMPLATES) expect(loadCueSheet(JSON.stringify(t.sheet)).sheet.logo, t.id).toBeUndefined();
  });
});
