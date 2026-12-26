import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { drawSafeZoneOverlay } from "../src/studio/exporter.js";
import { applySheetField } from "../src/studio/sheetEdit.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { TEMPLATES } from "../src/studio/templates.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const sheet = () => ({ title: "My clip", accent: "#FF2975", duration: 2, cues: [{ start: 0, end: 2, action: "LUKSO_NETWORK", caption: "Hi" }] });
const text = (s) => JSON.stringify(s, null, 2);

function headerText(extra) {
  const drawn = [];
  const ctx = new Proxy({}, {
    get: (t, k) => (k === "fillText" ? (v) => drawn.push(v) : k === "measureText" ? () => ({ width: 10 }) : k in t ? t[k] : () => {}),
  });
  drawSafeZoneOverlay(ctx, { title: "My clip", accent: "#FF2975", captions: [], logo: {}, ...extra });
  return drawn;
}

describe("the Prestige tag in the MP4 header", () => {
  it("is there by default", () => {
    expect(headerText()).toEqual(["PRESTIGE  //  MY CLIP"]);
  });
  it("leaves only the title when off", () => {
    expect(headerText({ showBrand: false })).toEqual(["MY CLIP"]);
  });
  it("follows the sheet in single and Batch export", () => {
    const exporter = read("../src/studio/exporter.js");
    expect(exporter).toMatch(/const showBrand = cueSheet\.brand !== false;/);
    expect(exporter).toMatch(/showLogo,\s+showBrand,/);
  });
});

describe("the Prestige tag setting", () => {
  it("writes brand: false and removes the key when switched back on", () => {
    const off = applySheetField(text(sheet()), "brand", false);
    expect(JSON.parse(off.text).brand).toBe(false);
    expect(validateCueSheet(JSON.parse(off.text)).warnings).toEqual([]);
    expect("brand" in JSON.parse(applySheetField(off.text, "brand", true).text)).toBe(false);
  });
  it("leaves the logo setting alone", () => {
    const off = applySheetField(text(sheet()), "brand", false);
    expect("logo" in JSON.parse(off.text)).toBe(false);
  });
  it("refuses anything but on or off", () => {
    expect(applySheetField(text(sheet()), "brand", "no").error).toBeTruthy();
  });
  it("survives validation, and a bad value warns and keeps the tag", () => {
    expect(validateCueSheet({ ...sheet(), brand: false }).sheet.brand).toBe(false);
    const bad = validateCueSheet({ ...sheet(), brand: "off" });
    expect(bad.sheet.brand).toBeUndefined();
    expect(bad.warnings).toHaveLength(1);
  });
  it("is on in every built-in template", () => {
    for (const t of TEMPLATES) expect(t.sheet.brand, t.id).toBeUndefined();
  });
});

describe("the preview matches", () => {
  it("shows the tag unless the sheet says false, without touching the title text", () => {
    expect(read("../src/main.js")).toMatch(/toggleAttribute\("data-brand", cueSheet\.brand !== false\)/);
    expect(read("../src/style.css")).toMatch(/\.series-tag\[data-brand\]::before\s*\{\s*content: "PRESTIGE  \/\/  ";/);
  });
});
