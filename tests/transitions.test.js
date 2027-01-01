import { describe, expect, it } from "vitest";
import { STYLE_IDS, resolveStyle } from "../src/studio/transitions.js";
import { buildTimeline } from "../src/studio/timeline.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { applyCueField, applySheetField } from "../src/studio/sheetEdit.js";
import { readFileSync } from "node:fs";

const cues = [
  { start: 0, end: 4, action: "VINYL_RECORD", caption: "ONE" },
  { start: 4, end: 8, action: "RADIO_DIAL", caption: "TWO" },
  { start: 8, end: 12, action: "VU_NEEDLE", caption: "THREE" },
];
const sheet = (extra = {}, list = cues) => JSON.stringify({ title: "T", duration: 12, ...extra, cues: list });
const read = (r) => JSON.parse(r.text);

describe("resolveStyle", () => {
  it("takes the cue's choice, then the sheet's, then a crossfade", () => {
    expect(resolveStyle({ transitionStyle: "wipe" }, "slide")).toBe("wipe");
    expect(resolveStyle({ transitionStyle: "nope" }, "slide")).toBe("slide");
    expect(resolveStyle({}, undefined)).toBe("fade");
    expect(resolveStyle({}, "nope")).toBe("fade");
  });
  it("auto follows song sections, and takes turns without them", () => {
    expect(["verse", "chorus", "break", "prechorus", "bridge"].map((section) => resolveStyle({ section }, "auto"))).toEqual(["fade", "zoom", "whip", "wipe", "pixelate"]);
    expect(["verse", "chorus", "break", "prechorus"].map((section) => resolveStyle({ section }, "auto", 1))).toEqual(["slide", "flash", "glitch", "iris"]);
    expect([1, 2, 3, 4, 5, 6].map((i) => resolveStyle({}, "auto", i))).toEqual(["fade", "slide", "wipe", "zoom", "black", "iris"]);
    expect(new Set(Array.from({ length: STYLE_IDS.length - 1 }, (_, i) => resolveStyle({}, "auto", i + 1)))).toEqual(new Set(STYLE_IDS.filter((id) => id !== "cut")));
  });
});

describe("timeline", () => {
  const load = (extra, list) => validateCueSheet(sheet(extra, list)).sheet;
  const tl = (extra, list) => { const s = load(extra, list); return buildTimeline(s.cues, { defaultStyle: s.transitionStyle ?? extra?.transitionStyle }); };
  it("names the style in the blend, and leaves a crossfade as it was", () => {
    expect(tl().blendAt(4.1)).not.toHaveProperty("style");
    expect(tl({ transitionStyle: "slide" }).blendAt(4.1).style).toBe("slide");
  });
  it("a cut has no blend and no camera ease, and its caption swaps at once", () => {
    const t = tl({ transitionStyle: "cut" });
    expect(t.blendAt(4.01)).toBeNull();
    expect(t.captionsAt(4.01)).toEqual([{ text: "TWO", alpha: 1, lift: 0 }]);
  });
  it("a cue's own choice wins, through validation", () => {
    const list = [cues[0], { ...cues[1], transitionStyle: "black" }, cues[2]];
    const s = load({}, list);
    expect(buildTimeline(s.cues).blendAt(4.1).style).toBe("black");
  });
  it("warns about an unknown style", () => {
    const fields = (text) => validateCueSheet(text).warnings.map((w) => w.field);
    expect(fields(sheet({ transitionStyle: "nope" }))).toContain("transitionStyle");
    expect(fields(sheet({}, [{ ...cues[0], transitionStyle: "auto" }]))).toContain("transitionStyle");
    for (const id of [...STYLE_IDS, "auto"]) expect(fields(sheet({ transitionStyle: id }))).not.toContain("transitionStyle");
  });
});

describe("editing", () => {
  it("writes the sheet's choice and removes it for a crossfade", () => {
    const on = applySheetField(sheet(), "transitionStyle", "auto");
    expect(read(on).transitionStyle).toBe("auto");
    expect(read(applySheetField(on.text, "transitionStyle", "fade"))).not.toHaveProperty("transitionStyle");
    expect(applySheetField(sheet(), "transitionStyle", "nope").error).toBeTruthy();
  });
  it("writes a cue's choice and clears it", () => {
    const snapshot = cues.map((c) => ({ ...c, params: {} }));
    const on = applyCueField(sheet(), snapshot, 1, "transitionStyle", "zoom");
    expect(read(on).cues[1].transitionStyle).toBe("zoom");
    expect(read(applyCueField(on.text, snapshot, 1, "transitionStyle", ""))).toEqual(JSON.parse(sheet()));
    expect(applyCueField(sheet(), snapshot, 1, "transitionStyle", "auto").error).toBeTruthy();
  });
});

describe("wiring", () => {
  const file = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  it("preview and export pass the sheet's style, and the stage has a branch per style", () => {
    expect(file("main.js")).toMatch(/defaultStyle: sheet\.transitionStyle/);
    expect(file("studio/exporter.js")).toMatch(/defaultStyle: cueSheet\.transitionStyle/);
    const stage = file("studio/stage.js");
    for (const [id, mode] of [["black", 1], ["slide", 2], ["zoom", 3], ["wipe", 4], ["flash", 5], ["iris", 6], ["glitch", 7], ["pixelate", 8], ["whip", 9], ["blinds", 10], ["doors", 11], ["flip", 12], ["spin", 13], ["ripple", 14], ["clock", 15], ["zoomin", 16], ["confetti", 17], ["tilt", 18], ["ink", 19], ["leak", 20], ["bloom", 21]]) {
      expect(stage).toContain(`${id}: ${mode}`);
      expect(stage).toContain(`uMode == ${mode}`);
    }
  });
});

describe("transition length", () => {
  const two = [{ start: 0, end: 4, action: "VU_NEEDLE" }, { start: 4, end: 8, action: "METRONOME" }];
  const run = (opts) => buildTimeline(two, opts);

  it("gives styled changes longer than the crossfade unless a length is set", () => {
    expect(run({}).segments[1].duration).toBe(0.5);
    expect(run({ defaultStyle: "slide" }).segments[1].duration).toBe(0.8);
    expect(run({ defaultStyle: "slide", defaultTransition: 1.5 }).segments[1].duration).toBe(1.5);
    expect(run({ defaultStyle: "cut", defaultTransition: 1.5 }).segments[1].duration).toBe(0);
  });

  it("moves a styled change in even steps: no frame jumps far ahead", () => {
    const tl = run({ defaultStyle: "slide" });
    let last = 0;
    let biggest = 0;
    for (let f = 0; f <= 24; f++) {
      const k = tl.blendAt(4 + f / 30)?.k ?? 1;
      expect(k).toBeGreaterThanOrEqual(last);
      biggest = Math.max(biggest, k - last);
      last = k;
    }
    expect(biggest).toBeLessThan(0.07); // the crossfade's curve at 0.5 s peaks near 0.2
  });

  it("the sheet field is written, clamped and removed", () => {
    const on = applySheetField(sheet(), "transition", "1.24");
    expect(read(on).transition).toBe(1.2);
    expect(read(applySheetField(sheet(), "transition", 9)).transition).toBe(3);
    expect(read(applySheetField(on.text, "transition", null))).not.toHaveProperty("transition");
    expect(applySheetField(sheet(), "transition", "slow").error).toBeTruthy();
  });

  it("the flash swaps gradually", () => {
    expect(readFileSync(new URL("../src/studio/stage.js", import.meta.url), "utf8")).toMatch(/smoothstep\(0\.3, 0\.7, uMix\)/);
  });
});
