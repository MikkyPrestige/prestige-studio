import { describe, expect, it } from "vitest";
import { DURATION_RANGE, MAX_CAPTION, MAX_TITLE, applyCueField, applySheetField, normalizeHex } from "../src/studio/sheetEdit.js";
import { validateCueSheet } from "../src/studio/validate.js";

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
