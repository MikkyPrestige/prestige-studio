import { describe, expect, it } from "vitest";
import { MAX_LINE_CHARS, MAX_SCRIPT_LINES, scriptLines, scriptPhrases } from "../src/studio/scriptCaptions.js";
import { LEAD_SEC, proposeStarts } from "../src/studio/voTiming.js";
import { planCues } from "../src/studio/transcript.js";

const pause = (start, end) => ({ start, end, length: end - start });
const sheet = (n) => ({ title: "T", accent: "#FF2975", duration: 10, cues: Array.from({ length: n }, (_, i) => ({ start: i * 5, end: (i + 1) * 5, action: "RELAY_GASLESS", caption: "x" })) });

describe("scriptLines", () => {
  it("keeps the non-empty lines in order, trimmed, with spaces collapsed", () => {
    expect(scriptLines("  Ẹ káàbọ̀  sí   Ìbàdàn \n\n\r\n  Ọ dị mma\r\n   \nỤlọ anyị")).toEqual(["Ẹ káàbọ̀ sí Ìbàdàn", "Ọ dị mma", "Ụlọ anyị"]);
  });

  it("returns nothing for empty, blank or missing text", () => {
    expect(scriptLines("")).toEqual([]);
    expect(scriptLines(" \n \r\n\t")).toEqual([]);
    expect(scriptLines(null)).toEqual([]);
    expect(scriptLines(undefined)).toEqual([]);
  });

  it("stops at the line limit and cuts a line at the character limit without splitting a letter", () => {
    const many = Array.from({ length: MAX_SCRIPT_LINES + 5 }, (_, i) => `line ${i}`).join("\n");
    expect(scriptLines(many)).toHaveLength(MAX_SCRIPT_LINES);
    const long = scriptLines("ọ".repeat(MAX_LINE_CHARS + 50))[0];
    expect(Array.from(long)).toHaveLength(MAX_LINE_CHARS);
    expect(long).toBe("ọ".repeat(MAX_LINE_CHARS));
  });
});

describe("scriptPhrases", () => {
  it("places each later line just after a pause, at the same point proposeStarts picks", () => {
    const pauses = [pause(2.0, 2.6), pause(5.0, 5.5)];
    const r = scriptPhrases(["a", "b", "c"], pauses, 8);
    expect(r.found).toBe(2);
    expect(r.filled).toBe(0);
    const starts = proposeStarts(pauses, 3, 8).starts;
    expect(r.phrases.map((p) => p.start)).toEqual([0, ...starts.slice(1).map((t) => Math.round((t + LEAD_SEC) * 100) / 100)]);
    expect(r.phrases[0].start).toBe(0);
    expect(r.phrases[1].end).toBe(r.phrases[2].start);
    expect(r.phrases[2].end).toBe(8);
    expect(r.phrases.map((p) => p.text)).toEqual(["a", "b", "c"]);
  });

  it("uses the longest pauses when the audio has more than it needs", () => {
    const r = scriptPhrases(["a", "b"], [pause(1, 1.3), pause(3, 4), pause(6, 6.4)], 9);
    expect(r.found).toBe(1);
    expect(r.phrases[1].start).toBeGreaterThan(3.9);
    expect(r.phrases[1].start).toBeLessThan(4.2);
  });

  it("spreads the lines that have no pause to land on, and says how many", () => {
    const r = scriptPhrases(["a", "b", "c", "d"], [pause(4, 5)], 12);
    expect(r.found).toBe(1);
    expect(r.filled).toBe(2);
    const t = r.phrases.map((p) => p.start);
    expect(t).toEqual([...t].sort((a, b) => a - b));
    expect(new Set(t).size).toBe(4);
  });

  it("ignores a pause too close to the end of the clip", () => {
    const r = scriptPhrases(["a", "b"], [pause(7.9, 8.4)], 8.2);
    expect(r.found).toBe(0);
    expect(r.filled).toBe(1);
  });

  it("starts a single line at zero and covers the whole clip; no lines gives nothing", () => {
    expect(scriptPhrases(["only"], [pause(1, 2)], 6).phrases).toEqual([{ text: "only", start: 0, end: 6 }]);
    expect(scriptPhrases([], [pause(1, 2)], 6)).toEqual({ phrases: [], found: 0, filled: 0 });
  });

  it("gives phrases with no word times, so the captions show without the word highlight", () => {
    expect(scriptPhrases(["a", "b"], [pause(2, 3)], 6).phrases.every((p) => p.wordStarts === undefined)).toBe(true);
  });
});

describe("script phrases through planCues", () => {
  it("lands each cue where proposeStarts put it, upper-cases the lines and sets no word times", () => {
    const pauses = [pause(2.0, 2.6), pause(5.0, 5.5)];
    const { phrases } = scriptPhrases(["ọ dị mma", "ẹ káàbọ̀", "ụlọ anyị"], pauses, 8);
    const plan = planCues(sheet(3), phrases, { mode: "fit", upper: true, glossary: false, matchLength: true, audioSeconds: 8 });
    expect(plan.sheet.cues.map((c) => c.caption)).toEqual(["Ọ DỊ MMA", "Ẹ KÁÀBỌ̀", "ỤLỌ ANYỊ"]);
    expect(plan.sheet.cues.map((c) => c.start)).toEqual(proposeStarts(pauses, 3, 8).starts);
    expect(plan.sheet.cues.every((c) => c.wordStarts === undefined)).toBe(true);
    expect(plan.sheet.duration).toBe(8);
  });
});
