import { describe, expect, it } from "vitest";
import { applyWordSpread, applyWordTime } from "../src/studio/sheetEdit.js";
import { cueWordStarts } from "../src/studio/captions.js";
import { validateCueSheet } from "../src/studio/validate.js";

const sheet = (cues) => ({ title: "T", accent: "#FF2975", duration: 12, cues });
const text = (o) => JSON.stringify(o, null, 2);
const snap = (o) => o.cues.map((c) => ({ caption: "", params: {}, ...c }));
const time = (o, i, w, v) => applyWordTime(text(o), snap(o), i, w, v);
const spread = (o, i) => applyWordSpread(text(o), snap(o), i);
const read = (r) => JSON.parse(r.text);

const timed = (stored = "4.2 4.8 5.6") =>
  sheet([
    { start: 0, end: 4, action: "LUKSO_NETWORK", caption: "ONE" },
    { start: 4, end: 8, action: "PORTAL_TUNNEL", caption: "hold the line", wordStarts: stored },
  ]);

describe("applyWordTime", () => {
  it("moves one word and leaves the others", () => {
    const r = time(timed(), 1, 1, 5.0);
    expect(read(r).cues[1].wordStarts).toBe("4.2 5 5.6");
    expect(r.message).toMatch(/"the" now starts at 5s/);
    expect(r.unchanged).toBe(false);
  });
  it("keeps a list a list and a string a string", () => {
    expect(read(time(timed([4.2, 4.8, 5.6]), 1, 2, 6)).cues[1].wordStarts).toEqual([4.2, 4.8, 6]);
    expect(typeof read(time(timed(), 1, 2, 6)).cues[1].wordStarts).toBe("string");
  });
  it("rounds to hundredths and accepts typed text", () => {
    expect(read(time(timed(), 1, 1, "4.8149")).cues[1].wordStarts).toBe("4.2 4.81 5.6");
  });
  it("the result is a sheet the highlight can use", () => {
    const out = read(time(timed(), 1, 0, 4.5));
    expect(validateCueSheet(text(out)).ok).toBe(true);
    const cue = validateCueSheet(text(out)).sheet.cues[1];
    expect(cueWordStarts(cue)).toEqual([4.5, 4.8, 5.6]);
  });
  it("same value is reported unchanged", () => {
    expect(time(timed(), 1, 1, 4.8).unchanged).toBe(true);
  });

  describe("refusals (nothing is moved or clamped)", () => {
    it("before the word before it", () => {
      const r = time(timed(), 1, 1, 4.1);
      expect(r.error).toMatch(/"the" must start between 4.2s and 5.6s/);
      expect(r.text).toBeUndefined();
    });
    it("after the word after it", () => {
      expect(time(timed(), 1, 1, 5.7).error).toMatch(/must start between/);
    });
    it("the first word cannot start before the cue", () => {
      expect(time(timed(), 1, 0, 3.9).error).toMatch(/"hold" must start between 4s and 4.8s/);
    });
    it("the last word must start before the cue ends", () => {
      expect(time(timed(), 1, 2, 8).error).toMatch(/"line" must start between 4.8s and 7.99s/);
      expect(time(timed(), 1, 2, 7.99).error).toBeUndefined();
    });
    it("not a number", () => {
      expect(time(timed(), 1, 1, "soon").error).toMatch(/number of seconds/);
      expect(time(timed(), 1, 1, NaN).error).toMatch(/number of seconds/);
      expect(time(timed(), 1, 1, "").error).toMatch(/number of seconds/);
    });
    it("a word that is not there", () => {
      expect(time(timed(), 1, 3, 5).error).toMatch(/not in the caption/);
      expect(time(timed(), 1, -1, 5).error).toMatch(/not in the caption/);
      expect(time(timed(), 1, 0.5, 5).error).toMatch(/not in the caption/);
    });
    it("a cue with no timing, or timing that no longer fits, points at Spread evenly", () => {
      expect(time(timed(), 0, 0, 1).error).toMatch(/Spread evenly/);
      expect(time(timed("4.2 4.8"), 1, 0, 4.3).error).toMatch(/Spread evenly/);
      expect(time(timed("5 4 6"), 1, 0, 4.3).error).toMatch(/Spread evenly/);
    });
    it("text that no longer matches the timeline", () => {
      const o = timed();
      const stale = snap(o);
      stale[1].end = 9;
      expect(applyWordTime(text(o), stale, 1, 1, 5).error).toMatch(/no longer matches/);
    });
    it("text that is not JSON", () => {
      expect(applyWordTime("{", [], 0, 0, 1).error).toMatch(/not valid JSON/);
    });
  });
});

describe("applyWordSpread", () => {
  it("gives a cue with no timing one start per word, inside the cue, going up", () => {
    const o = sheet([{ start: 4, end: 8, action: "PORTAL_TUNNEL", caption: "hold the line" }]);
    const r = spread(o, 0);
    const got = read(r).cues[0];
    const times = got.wordStarts.split(" ").map(Number);
    expect(times).toHaveLength(3);
    expect(times[0]).toBe(4);
    expect(times.every((t, i) => t >= 4 && t < 8 && (i === 0 || t >= times[i - 1]))).toBe(true);
    expect(validateCueSheet(r.text).ok).toBe(true);
    expect(cueWordStarts(validateCueSheet(r.text).sheet.cues[0])).toEqual(times);
    expect(r.message).toMatch(/3 words spread evenly/);
    expect(r.message).not.toMatch(/Undo/);
  });
  it("puts wordStarts right after the caption", () => {
    const o = sheet([{ start: 0, end: 4, action: "PORTAL_TUNNEL", caption: "a b", params: { speed: 2 } }]);
    expect(Object.keys(read(spread(o, 0)).cues[0])).toEqual(["start", "end", "action", "caption", "wordStarts", "params"]);
  });
  it("replaces a timing that no longer fits the words, and says Undo brings the old one back", () => {
    const r = spread(timed("4.2 4.8"), 1);
    expect(read(r).cues[1].wordStarts.split(" ")).toHaveLength(3);
    expect(r.message).toMatch(/Undo replace/);
  });
  it("replaces a good timing too", () => {
    const r = spread(timed(), 1);
    expect(r.unchanged).toBe(false);
    expect(read(r).cues[1].wordStarts).not.toBe("4.2 4.8 5.6");
  });
  it("keeps a list a list", () => {
    expect(Array.isArray(read(spread(timed([4.2, 4.8, 5.6]), 1)).cues[1].wordStarts)).toBe(true);
  });
  it("a one-word caption is timed at the cue start", () => {
    const o = sheet([{ start: 2, end: 3, action: "PORTAL_TUNNEL", caption: "go" }]);
    expect(read(spread(o, 0)).cues[0].wordStarts).toBe("2");
    expect(spread(o, 0).message).toMatch(/1 word spread/);
  });
  it("a very short cue still keeps every time inside it", () => {
    const o = sheet([{ start: 2, end: 2.02, action: "PORTAL_TUNNEL", caption: "a b c d" }]);
    const times = read(spread(o, 0)).cues[0].wordStarts.split(" ").map(Number);
    expect(times.every((t) => t >= 2 && t < 2.02)).toBe(true);
  });
  it("no caption, or only spaces, is refused", () => {
    expect(spread(timed(), 0).error).toBeUndefined();
    const o = sheet([{ start: 0, end: 4, action: "PORTAL_TUNNEL" }, { start: 4, end: 8, action: "PORTAL_TUNNEL", caption: "   " }]);
    expect(spread(o, 0).error).toMatch(/Add a caption first/);
    expect(spread(o, 1).error).toMatch(/Add a caption first/);
  });
  it("stale text is refused", () => {
    const o = timed();
    const stale = snap(o);
    stale.pop();
    expect(applyWordSpread(text(o), stale, 1).error).toMatch(/no longer matches/);
  });
});
