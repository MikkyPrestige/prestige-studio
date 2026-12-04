import { describe, expect, it } from "vitest";
import { cleanText, planCues, spreadWordStarts } from "../src/studio/transcript.js";
import { captionWords } from "../src/studio/captions.js";
import { validateCueSheet } from "../src/studio/validate.js";

const sheet = (n = 1) => ({
  title: "T", accent: "#FF2975", duration: 12,
  cues: Array.from({ length: n }, (_, i) => ({ start: i * 4, end: i * 4 + 4, action: "LUKSO_NETWORK", params: {} })),
});

describe("spreadWordStarts", () => {
  it("keeps the first time, stays in order and ends before the phrase ends", () => {
    const t = spreadWordStarts(["THE", "LUKSO", "BLOCKCHAIN", "BUILT"], 1, 4);
    expect(t[0]).toBe(1);
    for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
    expect(t.at(-1)).toBeLessThan(4);
  });
  it("gives longer words more time", () => {
    const [a, b, c] = spreadWordStarts(["A", "EXTRAORDINARY", "B"], 0, 10);
    expect(c - b).toBeLessThan(b - a === 0 ? 1 : 100); // sanity: finite
    expect(b - a).toBeLessThan(c - b); // A is short (its slot is small), EXTRAORDINARY is long
  });
  it("copes with no words, a one-word caption and a zero-length span", () => {
    expect(spreadWordStarts([], 0, 5)).toEqual([]);
    expect(spreadWordStarts(["HI"], 2, 5)).toEqual([2]);
    const t = spreadWordStarts(["A", "B"], 3, 3);
    expect(t[1]).toBeGreaterThan(t[0]);
  });
});

describe("a caption you edited keeps a highlight", () => {
  // Your real case: the model heard 14 words, you corrected the line to 13.
  const heard = "There looks to block change for the creative economy of the world in 2026.";
  const wordStarts = [0.4, 0.6, 0.9, 1.1, 1.4, 1.7, 1.9, 2.1, 2.5, 2.9, 3.0, 3.2, 3.5, 3.8];
  const edited = "The LUKSO blockchain built for the creative economy of the world in 2026.";

  it("the heard text has one time per word (the setup is realistic)", () => {
    expect(captionWords(heard)).toHaveLength(wordStarts.length);
  });

  it("an edited line with fewer words still gets a valid, in-order highlight", () => {
    const r = planCues(sheet(), [{ text: edited, start: 0.4, end: 4, wordStarts }], { mode: "fit", upper: true });
    const c = r.sheet.cues[0];
    const t = c.wordStarts.split(" ").map(Number);
    expect(t).toHaveLength(captionWords(c.caption).length);
    expect(t).toHaveLength(13);
    expect(t.every((x, i) => x >= c.start && x < c.end && (i === 0 || x >= t[i - 1]))).toBe(true);
    expect(t[0]).toBeCloseTo(0.4, 5);
    expect(validateCueSheet(r.sheet).ok).toBe(true);
    expect(r.notes.join(" ")).toMatch(/1 caption uses estimated word timing/);
  });

  it("an edited line with MORE words also works", () => {
    const r = planCues(sheet(), [{ text: "One two three four five six", start: 0, end: 3, wordStarts: [0, 1] }], { mode: "fit" });
    expect(r.sheet.cues[0].wordStarts.split(" ")).toHaveLength(6);
  });

  it("an untouched caption keeps its exact heard times and no note", () => {
    const r = planCues(sheet(), [{ text: "One two three", start: 0.5, end: 3, wordStarts: [0.5, 1.2, 2.0] }], { mode: "fit" });
    expect(r.sheet.cues[0].wordStarts).toBe("0.5 1.2 2");
    expect(r.notes.join(" ")).not.toMatch(/estimated/);
  });

  it("counts several estimated captions in one note", () => {
    const two = [
      { text: "a b c", start: 0, end: 2, wordStarts: [0, 1] },
      { text: "d e f", start: 4, end: 6, wordStarts: [4, 5] },
    ];
    const r = planCues(sheet(2), two, { mode: "fit" });
    expect(r.notes.join(" ")).toMatch(/2 captions use estimated/);
  });

  it("a caption emptied to nothing gets no highlight at all, not an empty one", () => {
    const r = planCues(sheet(), [{ text: "   ", start: 0, end: 2, wordStarts: [0, 1] }], { mode: "fit" });
    expect("wordStarts" in r.sheet.cues[0]).toBe(false);
  });

  it("a phrase with no heard times at all still gets no highlight", () => {
    const r = planCues(sheet(), [{ text: "No times here", start: 0, end: 2 }], { mode: "fit" });
    expect("wordStarts" in r.sheet.cues[0]).toBe(false);
  });
});

describe("brand word mishearings", () => {
  it.each(["luxu", "Luxu", "LUXO", "lukso", "luksu", "lucsu", "lucso"])("%s becomes LUKSO", (w) => {
    expect(cleanText(`Welcome to ${w} today`)).toBe("Welcome to LUKSO today");
  });
  it("does not touch ordinary words that look similar", () => {
    expect(cleanText("luxury lux lucky looks")).toBe("luxury lux lucky looks");
  });
});
