import { describe, expect, it } from "vitest";
import { DURATION_RANGE, MAX_CAPTION, MAX_TITLE, applyCueField, applyCueParam, applySheetField, normalizeHex } from "../src/studio/sheetEdit.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { PALETTE_IDS } from "../src/studio/background.js";
import { PALETTES } from "../src/studio/palettes.js";

const sheet = (extra = {}, cues) => ({
  title: "T",
  accent: "#FF2975",
  duration: 12,
  ...extra,
  cues: cues || [
    { start: 0, end: 4, action: "LUKSO_NETWORK", caption: "ONE" },
    { start: 4, end: 8, action: "UP_PROFILE_HUB", caption: "TWO", params: { speed: 2, label: "UP", labels: ["A"] } },
    { start: 8, end: 12, action: "PORTAL_TUNNEL" },
  ],
});
const text = (o) => JSON.stringify(o, null, 2);
const snap = (o) => o.cues.map((c) => ({ caption: "", params: {}, ...c }));
const run = (o, field, value) => applySheetField(text(o), field, value);
const cueRun = (o, i, field, value) => applyCueField(text(o), snap(o), i, field, value);
const read = (r) => JSON.parse(r.text);

describe("normalizeHex", () => {
  it("expands short colours and upper-cases", () => {
    expect(normalizeHex("#abc")).toBe("#AABBCC");
    expect(normalizeHex(" #d4af37 ")).toBe("#D4AF37");
  });
  it("rejects anything else", () => {
    for (const v of ["red", "#12", "#12345", "#GGGGGG", "FF2975", "", null, 5]) expect(normalizeHex(v)).toBeNull();
  });
});

describe("applySheetField: title", () => {
  it("sets the title, trimmed and with spaces collapsed", () => {
    const r = run(sheet(), "title", "  Release   day ");
    expect(read(r).title).toBe("Release day");
    expect(r.message).toMatch(/Release day/);
    expect(r.unchanged).toBe(false);
  });
  it("an empty title removes the key", () => {
    const r = run(sheet(), "title", "   ");
    expect(read(r)).not.toHaveProperty("title");
  });
  it("refuses a title that is too long or not text", () => {
    expect(run(sheet(), "title", "x".repeat(MAX_TITLE + 1)).error).toMatch(/at most/);
    expect(run(sheet(), "title", 5).error).toMatch(/text/);
  });
  it("the same title is reported as unchanged", () => {
    expect(run(sheet(), "title", "T").unchanged).toBe(true);
  });
});

describe("applySheetField: accent", () => {
  it("sets a normalised hex colour", () => {
    expect(read(run(sheet(), "accent", "#3dd6f5")).accent).toBe("#3DD6F5");
    expect(read(run(sheet(), "accent", "#fa0")).accent).toBe("#FFAA00");
  });
  it("refuses a colour that is not hex, and leaves nothing changed", () => {
    const r = run(sheet(), "accent", "gold");
    expect(r.error).toMatch(/hex colour/);
    expect(r.text).toBeUndefined();
  });
});

describe("applySheetField: duration", () => {
  it("sets the clip length to 10 ms", () => {
    expect(read(run(sheet(), "duration", 15.456)).duration).toBe(15.46);
    expect(read(run(sheet(), "duration", "20")).duration).toBe(20);
  });
  it("a sheet with no duration gets one placed before the cues", () => {
    const o = sheet();
    delete o.duration;
    const r = run(o, "duration", 14);
    expect(Object.keys(read(r))).toEqual(["title", "accent", "duration", "cues"]);
  });
  it("refuses numbers outside the range, text and blanks", () => {
    const [lo, hi] = DURATION_RANGE;
    expect(run(sheet(), "duration", lo - 0.01).error).toMatch(/between/);
    expect(run(sheet(), "duration", hi + 1).error).toMatch(/between/);
    expect(run(sheet(), "duration", "abc").error).toMatch(/number/);
    expect(run(sheet(), "duration", "").error).toMatch(/number/);
    expect(run(sheet(), "duration", NaN).error).toMatch(/number/);
  });
  it("says when a shorter clip leaves cues that will not play", () => {
    const r = run(sheet(), "duration", 6);
    expect(r.message).toMatch(/One cue starts after the end/);
    expect(run(sheet(), "duration", 3).message).toMatch(/2 cues start after the end/);
    expect(run(sheet(), "duration", 12).message).not.toMatch(/after the end/);
  });
});

describe("applySheetField: captionStyle", () => {
  it("lyric sets it, box removes the key", () => {
    const lyric = run(sheet(), "captionStyle", "lyric");
    expect(read(lyric).captionStyle).toBe("lyric");
    const back = applySheetField(lyric.text, "captionStyle", "box");
    expect(read(back)).not.toHaveProperty("captionStyle");
  });
  it("refuses an unknown style", () => {
    expect(run(sheet(), "captionStyle", "neon").error).toMatch(/box, lyric/);
  });
});

describe("applySheetField: background", () => {
  it("writes lift and bright, ahead of the cues, and void takes the key out again", () => {
    const lift = run(sheet(), "background", "lift");
    expect(read(lift).background).toBe("lift");
    expect(Object.keys(read(lift)).indexOf("background")).toBeLessThan(Object.keys(read(lift)).indexOf("cues"));
    const bright = applySheetField(lift.text, "background", "bright");
    expect(read(bright).background).toBe("bright");
    expect(bright.text.match(/"background"/g)).toHaveLength(1);
    const back = applySheetField(bright.text, "background", "void");
    expect(read(back)).not.toHaveProperty("background");
  });
  it("refuses a background that does not exist, and lists the real ones", () => {
    expect(run(sheet(), "background", "neon").error).toMatch(/void, lift, bright, dusk/);
  });
  it("writes every palette ahead of the cues, says what it is, and the sheet validates", () => {
    for (const id of PALETTE_IDS) {
      const r = run(sheet(), "background", id);
      expect(read(r).background, id).toBe(id);
      expect(Object.keys(read(r)).indexOf("background"), id).toBeLessThan(Object.keys(read(r)).indexOf("cues"));
      expect(r.message, id).toMatch(new RegExp(`^Background: ${PALETTES[id].label}, `));
      expect(validateCueSheet(r.text).sheet.background, id).toBe(id);
    }
  });
  it("what it writes validates and comes back as the sheet's background", () => {
    const r = validateCueSheet(run(sheet(), "background", "lift").text);
    expect(r.ok).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(r.sheet.background).toBe("lift");
  });
});

describe("applySheetField: general", () => {
  it("refuses an unknown field", () => {
    expect(run(sheet(), "cues", []).error).toMatch(/cannot be changed/);
  });
  it("refuses when the editor text is not JSON, and when it is not an object", () => {
    expect(applySheetField("{nope", "title", "x").error).toMatch(/not valid JSON/);
    expect(applySheetField("[1]", "title", "x").error).toMatch(/not valid JSON/);
  });
  it("keeps every cue exactly as it was", () => {
    const o = sheet();
    expect(read(run(o, "accent", "#D4AF37")).cues).toEqual(o.cues);
  });
  it("what it writes always validates", () => {
    for (const [f, v] of [["title", "A"], ["accent", "#123456"], ["duration", 9], ["captionStyle", "lyric"]]) {
      expect(validateCueSheet(run(sheet(), f, v).text).ok).toBe(true);
    }
  });
});

describe("a sheet that already has an error", () => {
  it("is not edited further: the result must validate, so nothing is written", () => {
    const broken = sheet({}, [{ start: 0, end: 4, action: "LUKSO_NETWORK" }, { start: 6, end: 5, action: "PORTAL_TUNNEL" }]);
    const r = applySheetField(text(broken), "title", "New");
    expect(r.error).toMatch(/would leave the sheet with an error/);
    expect(r.text).toBeUndefined();
    const c = applyCueField(text(broken), snap(broken), 0, "caption", "x");
    expect(c.error).toMatch(/would leave the sheet with an error/);
  });
});

describe("applyCueField: action", () => {
  it("switches the rig and keeps the shared settings", () => {
    const r = cueRun(sheet(), 1, "action", "PORTAL_TUNNEL");
    expect(read(r).cues[1]).toMatchObject({ action: "PORTAL_TUNNEL", params: { speed: 2 } });
  });
  it("drops badge labels when the new rig is not a LUKSO rig, and says so", () => {
    const r = cueRun(sheet(), 1, "action", "PORTAL_TUNNEL");
    expect(read(r).cues[1].params).toEqual({ speed: 2 });
    expect(r.message).toMatch(/Removed settings it does not use: label, labels/);
  });
  it("keeps badge labels when the new rig is another LUKSO rig", () => {
    const r = cueRun(sheet(), 1, "action", "KEY_MANAGER_GATE");
    expect(read(r).cues[1].params).toEqual({ speed: 2, label: "UP", labels: ["A"] });
    expect(r.message).not.toMatch(/Removed/);
  });
  it("keeps a setting that the new rig reads itself (bpm on a music rig) and drops it elsewhere", () => {
    const o = sheet({}, [{ start: 0, end: 12, action: "DRUM_PAD_MATRIX", params: { bpm: 120, speed: 1 } }]);
    expect(read(cueRun(o, 0, "action", "CHORD_PRISM")).cues[0].params).toEqual({ bpm: 120, speed: 1 });
    expect(read(cueRun(o, 0, "action", "PORTAL_TUNNEL")).cues[0].params).toEqual({ speed: 1 });
  });
  it("leaves a cue with no params without params", () => {
    expect(read(cueRun(sheet(), 0, "action", "PORTAL_TUNNEL")).cues[0]).not.toHaveProperty("params");
  });
  it("the same rig is reported as unchanged", () => {
    const r = cueRun(sheet(), 0, "action", "LUKSO_NETWORK");
    expect(r.unchanged).toBe(true);
  });
  it("refuses a rig that does not exist", () => {
    expect(cueRun(sheet(), 0, "action", "NOPE").error).toMatch(/listed rigs/);
    expect(cueRun(sheet(), 0, "action", 5).error).toMatch(/listed rigs/);
    expect(cueRun(sheet(), 0, "action", "toString").error).toMatch(/listed rigs/);
  });
  it("only touches the chosen cue", () => {
    const o = sheet();
    const out = read(cueRun(o, 1, "action", "PORTAL_TUNNEL"));
    expect(out.cues[0]).toEqual(o.cues[0]);
    expect(out.cues[2]).toEqual(o.cues[2]);
    expect(out.cues[1]).toMatchObject({ start: 4, end: 8, caption: "TWO" });
  });
});

describe("applyCueField: caption", () => {
  it("sets the caption, trimmed", () => {
    const r = cueRun(sheet(), 0, "caption", "  Hello world ");
    expect(read(r).cues[0].caption).toBe("Hello world");
    expect(r.message).toBe("Cue 1 caption updated.");
  });
  it("an empty caption removes the key", () => {
    const r = cueRun(sheet(), 0, "caption", "");
    expect(read(r).cues[0]).not.toHaveProperty("caption");
    expect(r.message).toMatch(/no caption/);
  });
  it("refuses a caption that is too long or not text", () => {
    expect(cueRun(sheet(), 0, "caption", "x".repeat(MAX_CAPTION + 1)).error).toMatch(/at most/);
    expect(cueRun(sheet(), 0, "caption", null).error).toMatch(/text/);
  });
  it("a caption that is only whitespace counts as empty", () => {
    expect(read(cueRun(sheet(), 0, "caption", "   ")).cues[0]).not.toHaveProperty("caption");
  });
  it("keeps word timing and warns when it no longer matches the words", () => {
    const o = sheet({}, [{ start: 0, end: 12, action: "LUKSO_NETWORK", caption: "ONE TWO", wordStarts: [0.1, 0.5] }]);
    const same = cueRun(o, 0, "caption", "UNO DOS");
    expect(read(same).cues[0].wordStarts).toEqual([0.1, 0.5]);
    expect(same.message).not.toMatch(/word timing/);
    const diff = cueRun(o, 0, "caption", "ONE TWO THREE");
    expect(read(diff).cues[0].wordStarts).toEqual([0.1, 0.5]);
    expect(diff.message).toMatch(/word timing no longer matches/);
  });
});

describe("applyCueField: safety", () => {
  it("refuses when the editor no longer matches the timeline", () => {
    const o = sheet();
    const stale = snap(o);
    const changed = sheet({}, [...o.cues, { start: 12, end: 14, action: "PORTAL_TUNNEL" }]);
    expect(applyCueField(text(changed), stale, 0, "caption", "x").error).toMatch(/no longer matches/);
    const moved = sheet({}, o.cues.map((c, i) => (i === 1 ? { ...c, start: 5 } : c)));
    expect(applyCueField(text(moved), stale, 1, "caption", "x").error).toMatch(/no longer matches/);
  });
  it("refuses a cue index that is not there", () => {
    expect(cueRun(sheet(), 7, "caption", "x").error).toBeTruthy();
    expect(cueRun(sheet(), -1, "caption", "x").error).toBeTruthy();
    expect(cueRun(sheet(), 1.5, "caption", "x").error).toBeTruthy();
  });
  it("refuses an unknown field and invalid JSON", () => {
    expect(cueRun(sheet(), 0, "start", 1).error).toMatch(/cannot be changed/);
    expect(applyCueField("{nope", [], 0, "caption", "x").error).toMatch(/not valid JSON/);
  });
  it("does not change the cue's timing or other keys", () => {
    const o = sheet();
    const out = read(cueRun(o, 1, "caption", "NEW"));
    expect(out.cues[1]).toEqual({ ...o.cues[1], caption: "NEW" });
  });
  it("what it writes always validates", () => {
    expect(validateCueSheet(cueRun(sheet(), 1, "action", "PORTAL_TUNNEL").text).ok).toBe(true);
    expect(validateCueSheet(cueRun(sheet(), 1, "caption", "x").text).ok).toBe(true);
  });
});

// ---- applyCueParam ----
const pSheet = () => ({
  title: "T",
  accent: "#FF2975",
  duration: 20,
  cues: [
    { start: 0, end: 4, action: "LUKSO_NETWORK", caption: "ONE", params: { speed: 2, labels: ["A", "B"] } },
    { start: 4, end: 8, action: "PORTAL_TUNNEL" },
    { start: 8, end: 12, action: "DRUM_PAD_MATRIX", params: { bpm: 120 } },
    { start: 12, end: 16, action: "MONOLITH_RISE" },
    { start: 16, end: 20, action: "VINYL_RECORD", params: {} },
  ],
});
const prun = (i, key, value, o = pSheet()) => applyCueParam(text(o), snap(o), i, key, value);

describe("applyCueParam: numbers", () => {
  it("sets a shared setting, rounded to 10 ms", () => {
    const r = prun(1, "speed", 1.2345);
    expect(read(r).cues[1].params).toEqual({ speed: 1.23 });
    expect(r.message).toBe("Cue 2: Speed set to 1.23.");
  });
  it("creates params on a cue that had none, and keeps the other settings on one that had", () => {
    expect(read(prun(1, "scale", 1.5)).cues[1].params).toEqual({ scale: 1.5 });
    expect(read(prun(0, "intensity", 2)).cues[0].params).toEqual({ speed: 2, labels: ["A", "B"], intensity: 2 });
  });
  it("accepts a number typed as text", () => {
    expect(read(prun(1, "react", "0.5")).cues[1].params.react).toBe(0.5);
  });
  it("refuses a value outside the range and says the range", () => {
    expect(prun(1, "speed", 0.05).error).toMatch(/Speed must be between 0\.1 and 5/);
    expect(prun(1, "speed", 6).error).toMatch(/between 0\.1 and 5/);
    expect(prun(1, "react", -1).error).toMatch(/between 0 and 3/);
  });
  it("accepts the ends of the range, and react 0", () => {
    expect(read(prun(1, "react", 0)).cues[1].params.react).toBe(0);
    expect(read(prun(1, "speed", 5)).cues[1].params.speed).toBe(5);
    expect(read(prun(1, "speed", 0.1)).cues[1].params.speed).toBe(0.1);
  });
  it("refuses text and blanks that are not numbers", () => {
    expect(prun(1, "speed", "fast").error).toMatch(/must be a number/);
    expect(prun(1, "speed", "").error).toMatch(/must be a number/);
    expect(prun(1, "speed", NaN).error).toMatch(/must be a number/);
    expect(prun(1, "speed", true).error).toMatch(/must be a number/);
  });
  it("a value equal to the default is still written (the sheet may set a different default)", () => {
    expect(read(prun(1, "transition", 0.5)).cues[1].params.transition).toBe(0.5);
  });
});

describe("applyCueParam: whole numbers and choices", () => {
  it("sets bpm within 40 to 200 and refuses outside or fractions", () => {
    expect(read(prun(2, "bpm", 140)).cues[2].params.bpm).toBe(140);
    expect(prun(2, "bpm", 39).error).toMatch(/between 40 and 200/);
    expect(prun(2, "bpm", 201).error).toMatch(/between 40 and 200/);
    expect(prun(2, "bpm", 100.5).error).toMatch(/whole number/);
  });
  it("count is 1 to 5 on the monolith", () => {
    expect(read(prun(3, "count", 5)).cues[3].params.count).toBe(5);
    expect(prun(3, "count", 6).error).toMatch(/between 1 and 5/);
    expect(prun(3, "count", 0).error).toMatch(/between 1 and 5/);
  });
  it("shape must be one this rig knows", () => {
    expect(read(prun(3, "shape", "blade")).cues[3].params.shape).toBe("blade");
    expect(prun(3, "shape", "sphere").error).toMatch(/must be one of: slab, pillar, hexagon, blade/);
  });
  it("style is vinyl or disc", () => {
    expect(read(prun(4, "style", "disc")).cues[4].params).toEqual({ style: "disc" });
    expect(prun(4, "style", "cd").error).toMatch(/vinyl, disc/);
  });
});

describe("applyCueParam: badge text", () => {
  it("sets the main badge, tidied", () => {
    const r = prun(0, "label", "  My   badge ");
    expect(read(r).cues[0].params.label).toBe("My badge");
    expect(r.message).toBe('Cue 1: Main badge set to "My badge".');
  });
  it("an empty main badge removes it", () => {
    const o = pSheet();
    o.cues[0].params.label = "X";
    expect(read(prun(0, "label", "   ", o)).cues[0].params).not.toHaveProperty("label");
  });
  it("sets the other badges in order, keeping a blank in the middle as the default", () => {
    const r = prun(0, "labels", ["ONE", "", "THREE"]);
    expect(read(r).cues[0].params.labels).toEqual(["ONE", "", "THREE"]);
    expect(r.message).toBe('Cue 1: Other badges set to "ONE", default, "THREE".');
  });
  it("drops blanks at the end, and removes the key when nothing is left", () => {
    expect(read(prun(0, "labels", ["ONE", "", ""])).cues[0].params.labels).toEqual(["ONE"]);
    expect(read(prun(0, "labels", ["", "  "])).cues[0].params).not.toHaveProperty("labels");
  });
  it("refuses more badges than the rig has, text that is too long, and the wrong types", () => {
    expect(prun(0, "labels", ["a", "b", "c", "d"]).error).toMatch(/only 3 other badges/);
    expect(prun(0, "label", "x".repeat(41)).error).toMatch(/at most 40/);
    expect(prun(0, "labels", ["x".repeat(41)]).error).toMatch(/at most 40/);
    expect(prun(0, "labels", "A").error).toMatch(/list of text/);
    expect(prun(0, "labels", [1]).error).toMatch(/list of text/);
    expect(prun(0, "label", 5).error).toMatch(/must be text/);
  });
  it("a rig with no other badges refuses 'labels', and a non-LUKSO rig refuses both", () => {
    const o = pSheet();
    o.cues[1] = { start: 4, end: 8, action: "SOCIAL_GRAPH_LINK" };
    expect(prun(1, "labels", ["A"], o).error).toMatch(/does not use "labels"/);
    expect(read(prun(1, "label", "A", o)).cues[1].params.label).toBe("A");
    expect(prun(2, "label", "A").error).toMatch(/does not use "label"/);
  });
});

describe("applyCueParam: back to default", () => {
  it("null takes the key out and leaves the rest", () => {
    const r = prun(0, "speed", null);
    expect(read(r).cues[0].params).toEqual({ labels: ["A", "B"] });
    expect(r.message).toBe("Cue 1: Speed is back to its default.");
  });
  it("on a cue with no params it is unchanged and does not create an empty params object", () => {
    const r = prun(1, "speed", null);
    expect(r.unchanged).toBe(true);
    expect(read(r).cues[1]).not.toHaveProperty("params");
  });
  it("on a cue that never had that key it is unchanged", () => {
    expect(prun(0, "intensity", null).unchanged).toBe(true);
  });
  it("undefined works like null", () => {
    expect(read(prun(0, "speed", undefined)).cues[0].params).not.toHaveProperty("speed");
  });
});

describe("applyCueParam: safety", () => {
  it("refuses a key the rig does not use, and unknown keys", () => {
    expect(prun(1, "bpm", 100).error).toMatch(/PORTAL_TUNNEL does not use "bpm"/);
    expect(prun(0, "nope", 1).error).toMatch(/does not use "nope"/);
    expect(prun(0, "constructor", 1).error).toMatch(/does not use/);
  });
  it("refuses when the editor no longer matches the timeline, a bad index, or invalid JSON", () => {
    const o = pSheet();
    const stale = snap(o);
    const changed = { ...o, cues: o.cues.slice(0, 4) };
    expect(applyCueParam(text(changed), stale, 0, "speed", 1).error).toMatch(/no longer matches/);
    expect(prun(9, "speed", 1).error).toBeTruthy();
    expect(prun(-1, "speed", 1).error).toBeTruthy();
    expect(applyCueParam("{nope", [], 0, "speed", 1).error).toMatch(/not valid JSON/);
  });
  it("changes nothing else about the cue or sheet", () => {
    const o = pSheet();
    const out = read(prun(0, "speed", 3, o));
    expect(out.cues[0]).toEqual({ ...o.cues[0], params: { ...o.cues[0].params, speed: 3 } });
    expect(out.cues.slice(1)).toEqual(o.cues.slice(1));
    expect(out.title).toBe("T");
  });
  it("what it writes validates with no new warnings about that setting", () => {
    for (const [i, k, v] of [[0, "speed", 2.5], [2, "bpm", 90], [3, "count", 2], [3, "shape", "pillar"], [4, "style", "disc"], [0, "labels", ["A", "", "C"]]]) {
      const r = prun(i, k, v);
      const check = validateCueSheet(r.text);
      expect(check.ok).toBe(true);
      expect(check.warnings.filter((w) => w.field === `params.${k}`)).toEqual([]);
    }
  });
});

describe("caption height", () => {
  const base = text(sheet());
  const edit = (value, from = base) => applySheetField(from, "captionY", value);
  it("writes, clamps, rounds and clears captionY", () => {
    const read = (r) => JSON.parse(r.text).captionY;
    expect(read(edit(70.4))).toBe(70);
    expect(read(edit(10))).toBe(50);
    expect(read(edit(99))).toBe(92);
    expect(read(edit(null, edit(70).text))).toBeUndefined();
    expect(edit("low").error).toBeTruthy();
  });
  it("warns only for a vertical sheet set below the safe height", () => {
    expect(edit(90).message).toMatch(/draw over/);
    expect(edit(86).message).not.toMatch(/draw over/);
    expect(edit(90, text(sheet({ format: "16:9" }))).message).not.toMatch(/draw over/);
  });
});
