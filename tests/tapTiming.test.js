import { describe, expect, it } from "vitest";
import { snapTap } from "../src/studio/tapTiming.js";
import { timeLines } from "../src/studio/songBuild.js";
import { createSongDraft } from "../src/studio/songDraft.js";

// 100 BPM from 0.2 s, clear between 10 s and 20 s only
const song = {
  clear: [[10, 20]],
  periodAt: () => 0.6,
  beatNear: (t) => 0.2 + Math.round((t - 0.2) / 0.6) * 0.6,
};

describe("snapping a tap to the beat", () => {
  it("moves a small slip onto the beat or the point between beats", () => {
    expect(snapTap(song, 12.67)).toBe(12.67);
    expect(snapTap(song, 12.55)).toBeCloseTo(12.5, 5);
    expect(snapTap(song, 12.86)).toBeCloseTo(12.8, 5);
  });
  it("leaves a line sung well off the beat, or where the beat is unclear", () => {
    expect(snapTap(song, 12.65)).toBe(12.65);
    expect(snapTap(song, 30.25)).toBe(30.25);
    expect(snapTap(null, 12.55)).toBe(12.55);
  });
});

describe("word times for tapped lines", () => {
  const lines = [{ text: "one two three" }, { text: "four five" }, { text: "not tapped" }];
  it("are spread from the tap, stopping short of a long pause", () => {
    const [a, b, c] = timeLines(lines, [], 60, [5, 20, null], { estimateWords: true });
    expect(a.words[0]).toBe(5);
    expect(a.words).toHaveLength(3);
    expect(a.words.at(-1)).toBeLessThan(5 + 3 * 0.6);
    expect(b.words).toHaveLength(2);
    expect(c.words).toBeNull();
  });
  it("stay inside a quick line and are off unless asked for", () => {
    const [a] = timeLines(lines, [], 60, [5, 6], { estimateWords: true });
    expect(a.words.every((t) => t < 6)).toBe(true);
    expect(timeLines(lines, [], 60, [5, 6])[0].words).toBeNull();
  });
});

describe("taking back a tap", () => {
  it("restores what was there before", () => {
    const d = createSongDraft(null);
    d.setLyrics("one\ntwo");
    d.tap(1, 12);
    expect(d.tapAt(1)).toBe(12);
    d.tap(1, undefined);
    expect(d.tapAt(1)).toBeUndefined();
  });
});
