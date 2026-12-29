import { describe, expect, it } from "vitest";
import { createSongDraft } from "../src/studio/songDraft.js";
import { DEFAULT_SETS } from "../src/studio/songBuild.js";

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

describe("the Song builder draft", () => {
  it("survives a reload: lyrics, taps and rigs", () => {
    const s = store();
    const a = createSongDraft(s);
    a.useSong("x.wav", 60);
    a.setLyrics("[Verse]\none line\ntwo line");
    a.tap(1, 12.345);
    a.setRig("chorus", 0, "METRONOME");
    const b = createSongDraft(s);
    b.useSong("x.wav", 60);
    expect(b.lyrics).toContain("two line");
    expect(b.timed(60).times[1]).toMatchObject({ start: 12.35, source: "tap" });
    expect(b.sets.chorus[0]).toBe("METRONOME");
    expect([...b.sets.verse].sort()).toEqual([...DEFAULT_SETS.verse].sort());
    expect(b.sets).toEqual(a.sets);
  });
  it("drops the times for another recording but keeps the lyrics", () => {
    const d = createSongDraft(store());
    d.useSong("x.wav", 60);
    d.setLyrics("one line\ntwo line");
    d.setHeard([{ w: "one", start: 5, end: 5.3 }, { w: "line", start: 5.4, end: 5.8 }]);
    expect(d.hasHeard()).toBe(true);
    d.tap(1, 12);
    d.useSong("y.wav", 60);
    expect(d.hasHeard()).toBe(false);
    expect(d.timed(60).times.every((t) => t.source === "guess")).toBe(true);
    expect(d.lyrics).toContain("one line");
  });
  it("keeps a tap when a different line is edited", () => {
    const d = createSongDraft(store());
    d.setLyrics("one\ntwo");
    d.tap(1, 12);
    d.setLyrics("won\ntwo");
    expect(d.timed(60).times[1].source).toBe("tap");
  });
  it("works with no storage and with junk in it", () => {
    expect(createSongDraft(null).lyrics).toBe("");
    expect(createSongDraft({ getItem: () => "{oops", setItem() { throw new Error("full"); } }).sets.intro).toEqual(DEFAULT_SETS.intro);
  });
});
