import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BITRATES, SMALLER_KEY, bitrateFor, fileSuffix, loadSmaller, saveSmaller } from "../src/studio/exportSize.js";
import { WIDE } from "../src/studio/format.js";
import { SUFFIX, fileNames } from "../src/studio/batch.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const exporter = read("../src/studio/exporter.js");
const main = read("../src/main.js");
const html = read("../index.html");
const css = read("../src/style.css");
const batchDialog = read("../src/ui/batch-dialog.js");

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

describe("smaller file: bitrate and names", () => {
  it("standard stays at 8 Mbps; smaller is 5 Mbps, lower but not tiny", () => {
    expect(BITRATES.standard).toBe(8_000_000);
    expect(BITRATES.small).toBe(5_000_000);
    expect(bitrateFor(false)).toBe(8_000_000);
    expect(bitrateFor(true)).toBe(5_000_000);
    expect(bitrateFor(undefined)).toBe(8_000_000);
    expect(BITRATES.small).toBeLessThan(BITRATES.standard);
    expect(BITRATES.small).toBeGreaterThanOrEqual(3_000_000);
  });
  it("a smaller export is named with -small, a normal one as before", () => {
    expect(fileSuffix(false)).toBe("-1080x1920.mp4");
    expect(fileSuffix(true)).toBe("-1080x1920-small.mp4");
    expect(SUFFIX).toBe("-1080x1920.mp4");
  });
  it("batch file names follow the setting and stay distinct", () => {
    expect(fileNames(["My Clip", "my clip"], true)).toEqual(["my-clip-1080x1920-small.mp4", "my-clip-2-1080x1920-small.mp4"]);
    expect(fileNames(["My Clip"], false)).toEqual(["my-clip-1080x1920.mp4"]);
    expect(fileNames(["a"])).toEqual(["a-1080x1920.mp4"]);
  });
});

describe("smaller file: remembering the switch", () => {
  it("is off until it is turned on, then comes back on, and off again", () => {
    const s = memory();
    expect(loadSmaller(s)).toBe(false);
    saveSmaller(s, true);
    expect(s.m.get(SMALLER_KEY)).toBe("1");
    expect(loadSmaller(s)).toBe(true);
    saveSmaller(s, false);
    expect(s.m.has(SMALLER_KEY)).toBe(false);
    expect(loadSmaller(s)).toBe(false);
  });
  it("copes with no storage and with storage that throws", () => {
    const boom = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
    expect(loadSmaller(null)).toBe(false);
    expect(loadSmaller(boom)).toBe(false);
    expect(() => saveSmaller(boom, true)).not.toThrow();
    expect(() => saveSmaller(null, true)).not.toThrow();
  });
  it("remembers vertical and wide apart, so wide starts off", () => {
    const m = new Map();
    const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
    saveSmaller(s, true);
    expect(loadSmaller(s, WIDE)).toBe(false);
    saveSmaller(s, true, WIDE);
    saveSmaller(s, false);
    expect([loadSmaller(s), loadSmaller(s, WIDE)]).toEqual([false, true]);
  });
  it("only the stored value 1 counts as on", () => {
    const s = memory();
    s.setItem(SMALLER_KEY, "true");
    expect(loadSmaller(s)).toBe(false);
  });
});

describe("smaller file: wired into the page and the exporter", () => {
  it("the exporter takes smaller, picks the bitrate from it for the check and the encoder, and has no fixed bitrate left", () => {
    expect(exporter).not.toMatch(/VIDEO_BITRATE/);
    expect(exporter).toMatch(/smaller = false/);
    expect(exporter).toMatch(/const bitrate = bitrateFor\(smaller\)/);
    expect(exporter).toMatch(/pickVideoCodecString\(bitrate, frameFormat\)/);
    expect(exporter.match(/new Quality\(\{ bitrate \}\)/g)?.length).toBe(3); // video check, video, audio check
  });
  it("the page has the switch, main.js remembers it, and both exports use it", () => {
    expect(html).toMatch(/<input id="smaller-file" type="checkbox"/);
    expect(html).toMatch(/Smaller file/);
    expect(main).toMatch(/smallerEl\.checked = loadSmaller\(storage, format\)/);
    expect(main).toMatch(/saveSmaller\(storage, smallerEl\.checked, formatOf\(cueSheet\.format\)\)/);
    expect(main).toMatch(/smaller: format === shownFormat \? smallerEl\.checked : loadSmaller\(storage, format\),/); // batch
    expect(main).toMatch(/const smaller = smallerEl\.checked;/); // single
    expect(main).toMatch(/\n      smaller,\n/);
    expect(main).toMatch(/fileSuffix\(smaller, format\)/);
    expect(main).toMatch(/getSmaller: \(format\) => \(format === shownFormat \? smallerEl\.checked : loadSmaller\(storage, format\)\)/);
  });
  it("the switch is locked while an export or a batch runs, and unlocked after", () => {
    expect(main.match(/smallerEl\.disabled = true/g)?.length).toBe(2);
    expect(main.match(/smallerEl\.disabled = false/g)?.length).toBe(2);
  });
  it("it has styles for off, on and locked", () => {
    expect(css).toMatch(/\.smaller-toggle \{/);
    expect(css).toMatch(/\.smaller-toggle:has\(input:checked\)/);
    expect(css).toMatch(/\.smaller-toggle:has\(input:disabled\)/);
  });
});

describe("smaller file: the Batch export dialog", () => {
  it("names its files from the switch, tells you when it is on, and defaults to off", () => {
    expect(batchDialog).toMatch(/getSmaller = \(\) => false/);
    expect(batchDialog).toMatch(/fileNames\(items\.map\(\(i\) => i\.name\), getSmaller, /);
    expect(batchDialog).toMatch(/sizeNote\.hidden = on\.length === 0/);
    expect(batchDialog).toMatch(/Smaller file is on for/);
  });
});
