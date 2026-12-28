import { describe, expect, it } from "vitest";
import { DEFAULT_SETS, buildSong, heardWords, parseSong, sectionKind, splitLine, timeLines } from "../src/studio/songBuild.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { ACTION_REGISTRY } from "../src/studio/actions.js";

const LYRICS = `[Intro]
[Verse 1]
walking through the morning light
carry every word I write
[Chorus]
we keep on rising higher
nothing puts out this fire
[Break]
[Verse 2]
second story starting here
[Chorus]
we keep on rising higher
nothing puts out this fire
[Outro]`;

// the recogniser's words: line start times in seconds, 0.4 s a word
const sing = (rows) => rows.flatMap(([at, text]) => text.split(" ").map((w, i) => ({ text: ` ${w}`, start: at + i * 0.4, end: at + i * 0.4 + 0.35 })));
const SUNG = [
  [8, "walking through the morning light"], [12, "carry every word I write"],
  [16, "we keep on rising higher"], [20, "nothing puts out this fire"],
  [34, "second story starting here"],
  [38, "we keep on rising higher"], [42, "nothing puts out this fire"],
];
const base = { title: "SONG", accent: "#FFC400", background: "forest", format: "16:9", cues: [{ start: 0, end: 1, action: "VINYL_RECORD" }] };
const song = parseSong(LYRICS);
const build = (heard = heardWords(sing(SUNG)), taps = []) => {
  const times = timeLines(song.lines, heard, 60, taps);
  return { times, ...buildSong(base, song, times, 60) };
};
const at = (sheet, t) => sheet.cues.find((c) => c.start <= t && t < c.end);

describe("reading the lyrics", () => {
  it("splits them into sections and lines", () => {
    expect(song.sections.map((s) => s.kind)).toEqual(["intro", "verse", "chorus", "break", "verse", "chorus", "outro"]);
    expect(song.lines).toHaveLength(7);
    expect(song.notes).toEqual([]);
    expect(["Pre-Chorus", "Hook", "Guitar solo", "Rap"].map(sectionKind)).toEqual(["prechorus", "chorus", "break", "verse"]);
  });
  it("says so when a chorus header has no words", () => {
    expect(parseSong("[Chorus]\n[Verse]\nla").notes[0]).toMatch(/\[Chorus\] has no lines/);
    expect(parseSong("no headers here").sections[0].kind).toBe("verse");
  });
  it("only names rigs that exist", () => {
    for (const id of Object.values(DEFAULT_SETS).flat()) expect(ACTION_REGISTRY[id]?.category, id).toBe("music");
  });
});

describe("timing the lines", () => {
  it("takes each line's start from the words heard", () => {
    const { times } = build();
    expect(times.map((t) => t.start)).toEqual(SUNG.map(([s]) => s));
    expect(times.every((t) => t.source === "heard")).toBe(true);
  });
  it("copes with misheard words and keeps the typed ones", () => {
    const heard = heardWords(sing([[8, "walkin threw the warning light"], ...SUNG.slice(1)]));
    const { times, sheet } = build(heard);
    expect(times[0].start).toBeCloseTo(8, 1);
    expect(at(sheet, 9).caption).toBe("WALKING THROUGH THE MORNING LIGHT");
    expect(at(sheet, 9).wordStarts.split(" ")).toHaveLength(5);
  });
  it("guesses a line nobody was heard singing, between its neighbours", () => {
    const { times, notes } = build(heardWords(sing(SUNG.filter((_, i) => i !== 1))));
    expect(times[1].source).toBe("guess");
    expect(times[1].start).toBeGreaterThan(times[0].start);
    expect(times[1].start).toBeLessThan(times[2].start);
    expect(notes.join(" ")).toMatch(/1 line has a guessed time/);
  });
  it("ignores a common word matched far from the rest of its line", () => {
    const one = parseSong("the night is ours");
    const heard = heardWords(sing([[2, "the"], [30, "night is ours"]]));
    expect(timeLines(one.lines, heard, 60)[0].start).toBeCloseTo(29.6, 1);
  });
  it("lets a tap win over what was heard", () => {
    const taps = []; taps[4] = 31;
    const { times } = build(undefined, taps);
    expect(times[4]).toMatchObject({ start: 31, source: "tap", words: null });
  });
  it("works from taps alone", () => {
    const taps = SUNG.map(([s]) => s);
    const { sheet } = build([], taps);
    expect(at(sheet, 35).caption).toBe("SECOND STORY STARTING HERE");
  });
});

describe("building the sheet", () => {
  const { sheet } = build();
  it("is a valid sheet covering the whole song, keeping the look", () => {
    const res = validateCueSheet(sheet);
    expect(res.errors ?? []).toEqual([]);
    expect(res.warnings ?? []).toEqual([]);
    expect(sheet).toMatchObject({ title: "SONG", background: "forest", format: "16:9", captionStyle: "lyric", duration: 60 });
    expect(sheet.cues[0].start).toBe(0);
    sheet.cues.forEach((c, i) => expect(c.end).toBe(sheet.cues[i + 1]?.start ?? 60));
  });
  it("cuts the silent parts every 4 to 6 seconds, with that section's rigs", () => {
    for (const [t, kind] of [[1, "intro"], [28, "break"], [55, "outro"]]) {
      const cue = at(sheet, t);
      expect(cue.caption).toBeUndefined();
      expect(DEFAULT_SETS[kind]).toContain(cue.action);
    }
    for (const c of sheet.cues.filter((c) => !c.caption)) expect(c.end - c.start).toBeLessThanOrEqual(7.5);
  });
  it("brings the same rigs back for every chorus, and moves on through the verses", () => {
    expect([at(sheet, 38).action, at(sheet, 42).action]).toEqual([at(sheet, 16).action, at(sheet, 20).action]);
    expect(at(sheet, 16).action).toBe(DEFAULT_SETS.chorus[0]);
    expect(at(sheet, 34).action).toBe(DEFAULT_SETS.verse[2]);
  });
  it("uses the rigs picked for a section", () => {
    const times = timeLines(song.lines, heardWords(sing(SUNG)), 60);
    const picked = buildSong(base, song, times, 60, { sets: { ...DEFAULT_SETS, chorus: ["METRONOME"] }, upper: false }).sheet;
    expect(at(picked, 16)).toMatchObject({ action: "METRONOME", caption: "we keep on rising higher" });
  });
  it("puts two quick lines in one cue", () => {
    const two = parseSong("[Verse]\none two\nthree four");
    const times = timeLines(two.lines, heardWords(sing([[1, "one two"], [2, "three four"]])), 4);
    const out = buildSong(base, two, times, 4).sheet;
    expect(out.cues).toHaveLength(1);
    expect(out.cues[0].caption).toBe("ONE TWO THREE FOUR");
  });
});

describe("long pasted rows", () => {
  const paragraph = "Back when the lights were low, we wrote the first line of it, made the whole room think. Nobody came to watch, but we played it through until the morning — this is where it starts!";

  it("splits at the punctuation without changing a word", () => {
    const parts = splitLine(paragraph);
    expect(parts.length).toBeGreaterThan(3);
    expect(parts.join(" ")).toBe(paragraph);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(56);
    expect(parts.at(-1)).toBe("this is where it starts!");
    expect(parts[0].endsWith(",")).toBe(true);
  });

  it("cuts between words when there is no punctuation", () => {
    const row = "one two three four five six seven eight nine ten ".repeat(3).trim();
    const parts = splitLine(row);
    expect(parts.join(" ")).toBe(row);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(56);
  });

  it("leaves a short row as typed", () => {
    expect(splitLine("yeah, yeah. okay!")).toEqual(["yeah, yeah. okay!"]);
  });

  it("puts every part in the row's section and says so", () => {
    const song = parseSong(`[Verse]\n${paragraph}\n[Chorus]\nshort one`);
    expect(song.sections[0].lines.length).toBe(splitLine(paragraph).length);
    expect(song.sections[1].lines).toEqual([song.lines.length - 1]);
    expect(song.notes.join(" ")).toMatch(/split at the punctuation/);
  });
});
