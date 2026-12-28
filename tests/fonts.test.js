import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { CAPTION_FONTS, FONT_IDS, captionScale, fontOf, loadFont } from "../src/studio/fonts.js";
import { drawCaptionLayers } from "../src/studio/captions.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { applySheetField } from "../src/studio/sheetEdit.js";
import { WIDE } from "../src/studio/format.js";

const fontsUsed = (options, text = "one two") => {
  const seen = [];
  const ctx = {
    save() {}, restore() {}, fillRect() {}, strokeText() {}, fillText() {},
    measureText: (s) => ({ width: s.length * 10 }),
    set font(v) { seen.push(v); },
  };
  drawCaptionLayers(ctx, [{ text, alpha: 1, lift: 0 }], options);
  return seen;
};
const base = { title: "T", accent: "#D4AF37", duration: 4, cues: [{ start: 0, end: 4, action: "VINYL_RECORD", caption: "a" }] };

describe("caption fonts and size", () => {
  it("keeps the usual look when nothing is chosen", () => {
    expect(fontsUsed({})[0]).toBe("700 40px system-ui, -apple-system, sans-serif");
    expect(fontsUsed({ style: "lyric" }).at(-1)).toBe("800 76px system-ui, -apple-system, sans-serif");
    expect(captionScale(undefined)).toBe(1);
  });

  it("draws box and lyric captions in the chosen face and size", () => {
    expect(fontsUsed({ font: "anton", scale: 1.5 })[0]).toBe('400 60px "Anton", system-ui, -apple-system, sans-serif');
    expect(fontsUsed({ style: "lyric", font: "montserrat", scale: 0.5 }).at(-1)).toBe('800 38px "Montserrat", system-ui, -apple-system, sans-serif');
    expect(fontsUsed({ style: "lyric", scale: 1.5, frame: WIDE }).at(-1)).toMatch(/ 91\.2/);
  });

  it("still shows the chosen size on a long paragraph", () => {
    const long = "word ".repeat(30);
    const px = (scale) => Number(/ ([\d.]+)px/.exec(fontsUsed({ style: "lyric", scale }, long).at(-1))[1]);
    expect(px(1.5) / px(1)).toBeCloseTo(1.5);
  });

  it("limits the size to 60 to 160 percent", () => {
    expect(captionScale(500)).toBe(1.6);
    expect(captionScale(10)).toBe(0.6);
    expect(fontOf("nope").id).toBe("standard");
  });

  it("is read from the sheet, warning about a font it does not have", () => {
    const ok = validateCueSheet(JSON.stringify({ ...base, captionFont: "bebas", captionSize: 120 }));
    expect(ok.sheet).toMatchObject({ captionFont: "bebas", captionSize: 120 });
    const bad = validateCueSheet(JSON.stringify({ ...base, captionFont: "comic" }));
    expect(bad.sheet.captionFont).toBeUndefined();
    expect(JSON.stringify(bad)).toContain("Unknown captionFont");
  });

  it("is written by the panel and removed again for the default", () => {
    let text = JSON.stringify(base, null, 2);
    text = applySheetField(text, "captionFont", "anton").text;
    text = applySheetField(text, "captionSize", 130).text;
    expect(JSON.parse(text)).toMatchObject({ captionFont: "anton", captionSize: 130 });
    text = applySheetField(text, "captionFont", "standard").text;
    text = applySheetField(text, "captionSize", null).text;
    expect(Object.keys(JSON.parse(text))).not.toContain("captionFont");
    expect(Object.keys(JSON.parse(text))).not.toContain("captionSize");
    expect(applySheetField(text, "captionFont", "comic").error).toBeTruthy();
  });

  it("ships every face with its files and notice", async () => {
    const main = readFileSync("src/main.js", "utf8");
    for (const f of CAPTION_FONTS.filter((x) => x.face)) {
      const slug = f.face.toLowerCase().replaceAll(" ", "-");
      for (const w of new Set([f.box, f.lyric])) expect(main).toContain(`@fontsource/${slug}/${w}.css`);
      expect(existsSync(`public/font-licences/${slug}.txt`)).toBe(true);
    }
    expect(FONT_IDS).toContain("standard");
    await expect(loadFont("anton")).resolves.toBeUndefined();
  });

  it("is loaded before an export draws", () => {
    expect(readFileSync("src/studio/exporter.js", "utf8")).toContain("await loadFont(cueSheet.captionFont");
  });
});
