import { describe, expect, it } from "vitest";
import { ACTION_REGISTRY } from "../src/studio/actions.js";
import { HAND_PICKED, MOODS, NEUTRAL, moodById, moodRigs } from "../src/studio/moods.js";
import { DEFAULT_SETS, buildSong, parseSong, timeLines } from "../src/studio/songBuild.js";
import { lookById } from "../src/studio/songLooks.js";
import { createSongDraft } from "../src/studio/songDraft.js";
import { accentStatus } from "../src/studio/looks.js";

const MUSIC = Object.keys(ACTION_REGISTRY).filter((id) => ACTION_REGISTRY[id].category === "music");

describe("moods", () => {
  it("every music rig is in a mood, and every rig named is a music rig", () => {
    const named = new Set(MOODS.flatMap(moodRigs));
    expect(MUSIC.filter((id) => !named.has(id) && !HAND_PICKED.includes(id))).toEqual([]);
    expect(HAND_PICKED.filter((id) => named.has(id))).toEqual([]);
    expect(NEUTRAL.filter((id) => !MUSIC.includes(id))).toEqual([]);
    expect([...named].filter((id) => !MUSIC.includes(id))).toEqual([]);
  });
  it("each has rigs for every kind of section and looks that read", () => {
    for (const m of MOODS) {
      expect(Object.keys(m.sets).sort(), m.id).toEqual(Object.keys(DEFAULT_SETS).sort());
      for (const list of Object.values(m.sets)) expect(list.length, m.id).toBeGreaterThan(1);
      for (const id of m.looks) {
        const look = lookById(id);
        expect(look?.group, id).toBe("Music");
        expect(accentStatus(look.background, look.accent).level, id).toBe("good");
        expect(accentStatus(look.chorus, look.accent)?.level, `${id} chorus`).not.toBe("locked");
      }
    }
  });
});

describe("the draft with a mood", () => {
  it("takes the mood's rigs and looks, keeps hand picks apart, and can go back", () => {
    const d = createSongDraft(null, () => 0.3);
    d.useSong("a.mp3", 100);
    d.setMood("hype");
    expect(moodRigs(moodById("hype"))).toEqual(expect.arrayContaining(d.sets.chorus));
    expect(moodById("hype").looks).toContain(d.look.id);
    d.shuffle();
    expect(moodById("hype").looks).toContain(d.look.id);
    d.setRig("verse", 0, "WARM_CUP");
    expect(d.sets.verse[0]).toBe("WARM_CUP");
    d.setMood("");
    expect(d.sets.verse).not.toContain("WARM_CUP");
    expect(d.spares).toBeNull();
    d.setMood("nonsense");
    expect(d.mood).toBe("");
  });
  it("a new song starts with no mood", () => {
    const d = createSongDraft(null);
    d.useSong("a.mp3", 100);
    d.setMood("joy");
    d.useSong("b.mp3", 100);
    expect(d.mood).toBe("");
  });
});

describe("a long verse", () => {
  it("does not repeat a rig outside the chorus while spares last", () => {
    const lyrics = "[Verse]\n" + Array.from({ length: 24 }, (_, i) => `line number ${i} of the verse`).join("\n") + "\n[Chorus]\nsing it\nsing it again";
    const song = parseSong(lyrics);
    const times = timeLines(song.lines, [], 120);
    const m = moodById("smooth");
    const spares = [...new Set([...moodRigs(m), ...NEUTRAL])];
    const { sheet } = buildSong({ accent: "#D4AF37" }, song, times, 120, { sets: m.sets, spares });
    const other = sheet.cues.filter((c) => c.section !== "chorus").map((c) => c.action);
    expect(other.length).toBeGreaterThan(m.sets.verse.length);
    expect(new Set(other).size).toBe(other.length);
    expect(other.some((id) => m.sets.chorus.includes(id))).toBe(false);
  });
});

describe("the end of a song", () => {
  const song = parseSong("[Verse]\nwe go all night\nand then we stop");
  const build = (audioSec, taps) => buildSong({ accent: "#D4AF37" }, song, timeLines(song.lines, [], audioSec, taps), audioSec).sheet;
  it("plays out with visuals of its own, without the last lyric", () => {
    const sheet = build(30, [1, 5]);
    const last = sheet.cues.at(-1);
    expect(sheet.duration).toBe(30);
    expect(last.section).toBe("outro");
    expect(last.caption).toBeUndefined();
    expect(last.end).toBe(30);
  });
  it("even when only a couple of seconds are left", () => {
    expect(build(10.5, [1, 5]).cues.at(-1).section).toBe("outro");
  });
});
