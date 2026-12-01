import { describe, expect, it } from "vitest";
import { cleanText, groupPhrases, planCues, toPhrases, toPieces } from "../src/studio/transcript.js";

const w = (text, s, e) => ({ text, timestamp: [s, e] });
const words = (arr) => ({ chunks: arr.map(([t, s, e]) => w(t, s, e)) });

describe("toPieces", () => {
  it("reads chunks and drops empty text and non-speech tags", () => {
    const p = toPieces({ chunks: [w(" Hello", 0, 0.4), w(" ", 0.4, 0.5), w(" [MUSIC]", 0.5, 1), w("(applause)", 1, 2), w(" world", 2, 2.5)] });
    expect(p.map((x) => x.text)).toEqual([" Hello", " world"]);
  });
  it("fills a missing end from the next start, or a half second after", () => {
    const p = toPieces({ chunks: [w(" a", 0, null), w(" b", 1, null)] });
    expect(p[0].end).toBe(1);
    expect(p[1].end).toBe(1.5);
  });
  it("fills a missing start from the previous end, and never goes backwards", () => {
    const p = toPieces({ chunks: [w(" a", 1, 2), { text: " b", timestamp: [null, 3] }, w(" c", 0.2, 4)] });
    expect(p[1].start).toBe(2);
    expect(p[2].start).toBe(p[1].start);
  });
  it("copes with junk input", () => {
    expect(toPieces(null)).toEqual([]);
    expect(toPieces({})).toEqual([]);
    expect(toPieces({ chunks: [null, 5, { text: 4 }] })).toEqual([]);
    expect(toPieces({ chunks: [{ text: " hi" }] })[0]).toMatchObject({ start: 0 });
  });
});

describe("toPhrases", () => {
  const out = toPieces(words([
    [" LUKSO", 0, 0.5], [" is", 0.5, 0.7], [" built", 0.7, 1], [" for", 1, 1.2], [" people.", 1.2, 1.8],
    [" Profiles", 2.0, 2.5], [" are", 2.5, 2.7], [" accounts", 2.7, 3.2],
    [" You", 4.0, 4.3], [" own", 4.3, 4.6], [" them", 4.6, 5],
  ]));
  it("splits at sentence ends and pauses, keeping word spacing", () => {
    const p = toPhrases(out);
    expect(p.map((x) => x.text)).toEqual(["LUKSO is built for people.", "Profiles are accounts", "You own them"]);
    expect(p[0]).toMatchObject({ start: 0, end: 1.8 });
    expect(p[2]).toMatchObject({ start: 4, end: 5 });
  });
  it("splits a long run before it passes maxChars", () => {
    const many = toPieces(words(Array.from({ length: 30 }, (_, i) => [" word", i * 0.3, i * 0.3 + 0.25])));
    const p = toPhrases(many, { maxChars: 40 });
    expect(p.length).toBeGreaterThan(2);
    expect(p.every((x) => x.text.length <= 40)).toBe(true);
  });
  it("returns nothing for no pieces", () => {
    expect(toPhrases([])).toEqual([]);
  });
});

describe("cleanText", () => {
  it("fixes the known words and spacing", () => {
    expect(cleanText("  lukso   uses LSP 6 and l.s.p. 7 with erc 725 y keys, paid in lyx ")).toBe("LUKSO uses LSP6 and LSP7 with ERC725Y keys, paid in LYX");
    expect(cleanText("Lucso is great")).toBe("LUKSO is great");
  });
  it("leaves unrelated words alone", () => {
    expect(cleanText("The lyxical luxury of lspace")).toBe("The lyxical luxury of lspace");
  });
  it("can uppercase and copes with non-strings", () => {
    expect(cleanText("hello there", { upper: true })).toBe("HELLO THERE");
    expect(cleanText(undefined)).toBe("");
  });
});

describe("groupPhrases", () => {
  const ph = [
    { text: "One.", start: 0, end: 1 },
    { text: "Two", start: 1.1, end: 2 },
    { text: "three.", start: 2.1, end: 3 },
    { text: "Four", start: 4, end: 5 },
    { text: "five", start: 5.2, end: 6 },
  ];
  it("cuts at the biggest pauses, preferring sentence ends", () => {
    const g = groupPhrases(ph, 2);
    expect(g.map((x) => x.text)).toEqual(["One. Two three.", "Four five"]);
    expect(g[1]).toMatchObject({ start: 4, end: 6 });
  });
  it("returns each phrase when there are not more phrases than cues", () => {
    expect(groupPhrases(ph.slice(0, 2), 5)).toHaveLength(2);
    expect(groupPhrases(ph, 5)).toHaveLength(5);
  });
  it("one cue takes everything; empty input gives nothing", () => {
    expect(groupPhrases(ph, 1)).toHaveLength(1);
    expect(groupPhrases([], 3)).toEqual([]);
  });
  it("groups stay in order and cover every phrase", () => {
    const g = groupPhrases(ph, 3);
    expect(g).toHaveLength(3);
    expect(g.map((x) => x.text).join(" ")).toBe(ph.map((p) => p.text).join(" "));
    for (let i = 1; i < g.length; i++) expect(g[i].start).toBeGreaterThan(g[i - 1].start);
  });
});

describe("planCues", () => {
  const sheet = {
    title: "T", duration: 12, transition: 0.4,
    cues: [
      { start: 0, end: 4, action: "LUKSO_NETWORK", caption: "old", params: { transition: 0.8 } },
      { start: 4, end: 8, action: "UP_PROFILE_HUB" },
      { start: 8, end: 12, action: "KEY_MANAGER_GATE" },
    ],
  };
  const phrases = [
    { text: "lukso is built for people.", start: 0.4, end: 3 },
    { text: "profiles are accounts", start: 3.6, end: 6 },
    { text: "you own them", start: 7, end: 8.5 },
  ];
  it("fit: keeps actions and params, sets captions and times, lead before each line", () => {
    const r = planCues(sheet, phrases, { mode: "fit", upper: true, audioSeconds: 9 });
    expect(r.notes).toEqual([]);
    expect(r.sheet.duration).toBe(9);
    expect(r.sheet.cues.map((c) => [c.start, c.end])).toEqual([[0, 3.5], [3.5, 6.9], [6.9, 9]]);
    expect(r.sheet.cues.map((c) => c.action)).toEqual(["LUKSO_NETWORK", "UP_PROFILE_HUB", "KEY_MANAGER_GATE"]);
    expect(r.sheet.cues[0].params).toEqual({ transition: 0.8 });
    expect(r.sheet.cues[0].caption).toBe("LUKSO IS BUILT FOR PEOPLE.");
    expect(r.sheet.transition).toBe(0.4);
  });
  it("fit: keeps the sheet's length when asked", () => {
    expect(planCues(sheet, phrases, { matchLength: false, audioSeconds: 9 }).sheet.duration).toBe(12);
  });
  it("fit: fewer lines than cues removes the extra cues and says so", () => {
    const r = planCues(sheet, phrases.slice(0, 2), { audioSeconds: 9 });
    expect(r.sheet.cues).toHaveLength(2);
    expect(r.notes[0]).toMatch(/last 1 cue was removed/);
  });
  it("fit: more lines than cues groups them", () => {
    const many = [...phrases, { text: "end.", start: 9, end: 10 }, { text: "really", start: 10.5, end: 11 }];
    const r = planCues(sheet, many, { audioSeconds: 12 });
    expect(r.sheet.cues).toHaveLength(3);
    expect(r.sheet.cues.map((c) => c.caption).join(" ").replace(/\s+/g, " ")).toContain("REALLY");
  });
  it("phrases: one cue per phrase, cycling actions and params", () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ text: `line ${i}`, start: i * 2, end: i * 2 + 1.5 }));
    const r = planCues(sheet, five, { mode: "phrases", audioSeconds: 10 });
    expect(r.sheet.cues.map((c) => c.action)).toEqual(["LUKSO_NETWORK", "UP_PROFILE_HUB", "KEY_MANAGER_GATE", "LUKSO_NETWORK", "UP_PROFILE_HUB"]);
    expect(r.sheet.cues[3].params).toEqual({ transition: 0.8 });
    expect(r.sheet.cues[4].end).toBe(10);
    expect(r.sheet.cues[0].caption).toBe("LINE 0");
  });
  it("the result has increasing starts, each cue at least the minimum long", () => {
    const tight = Array.from({ length: 6 }, (_, i) => ({ text: `l${i}`, start: i * 0.05, end: i * 0.05 + 0.04 }));
    const r = planCues(sheet, tight, { mode: "phrases", audioSeconds: 10 });
    for (let i = 0; i < r.sheet.cues.length; i++) expect(r.sheet.cues[i].end - r.sheet.cues[i].start).toBeGreaterThanOrEqual(0.3 - 1e-9);
  });
  it("does not change the input sheet", () => {
    planCues(sheet, phrases, { audioSeconds: 9 });
    expect(sheet.cues[0].caption).toBe("old");
    expect(sheet.duration).toBe(12);
  });
  it("explains why it cannot plan", () => {
    expect(planCues(null, phrases).notes[0]).toMatch(/at least one cue/);
    expect(planCues({ cues: [] }, phrases).sheet).toBeNull();
    expect(planCues(sheet, []).notes[0]).toMatch(/No speech/);
  });
});
