import { describe, expect, it } from "vitest";
import { pace, samePace } from "../src/studio/pace.js";
import { PUNCH_ZOOM, ZOOM_ANCHOR, shotAt, shotLift } from "../src/studio/shot.js";
import { validateCueSheet } from "../src/studio/validate.js";

// a song at `bpm` whose level over each four seconds is given by `levels`
const song = (levels, bpm = 120) => ({
  beatNear: (t) => Math.round(t / (60 / bpm)) * (60 / bpm), periodAt: () => 60 / bpm, clear: [[0, levels.length * 4]],
  loudness: (from, to) => levels[Math.floor((from + to) / 2 / 4)] ?? 0,
});
const sheet = (n, extra = () => ({})) => ({
  cues: Array.from({ length: n }, (_, i) => ({ start: i * 4, end: i * 4 + 4, action: "VINYL_RECORD", ...extra(i) })),
});

describe("pacing by loudness", () => {
  it("punches loud cues on a beat and drifts on quiet ones", () => {
    const r = pace(sheet(5), song([0.2, 1, 1, 2, 2]), { secondRig: false });
    expect(r.punched).toEqual([{ cue: 4, at: 14 }, { cue: 5, at: 18 }]);
    expect(r.drifted).toEqual([{ cue: 1 }]);
  });

  it("judges each song against its own level, quiet or loud and at any tempo", () => {
    for (const [scale, bpm] of [[0.01, 72], [1, 100], [40, 174]]) {
      const r = pace(sheet(4), song([1, 1, 1, 2].map((v) => v * scale), bpm), { secondRig: false });
      expect(r.punched.map((p) => p.cue)).toEqual([4]);
    }
  });

  it("gives the last chorus second rigs the sheet does not already use", () => {
    const r = pace(sheet(5, (i) => (i > 2 ? { section: "chorus" } : {})), song([1, 1, 1, 1, 1]));
    expect(r.swapped.map((s) => s.cue)).toEqual([4, 5]);
    expect(new Set(r.swapped.map((s) => s.rig)).size).toBe(2);
    expect(r.swapped.map((s) => s.rig)).not.toContain("VINYL_RECORD");
  });

  it("knows an unmarked chorus by its lines coming back, however loud it is", () => {
    const words = ["intro", "hook one", "hook two", "hook three", "verse", "hook one", "Hook two!", "hook three", "oh", "oh"];
    const r = pace(sheet(10, (i) => ({ caption: words[i] })), song(Array(10).fill(1)));
    expect(r.punched.map((p) => p.cue)).toEqual([2, 3, 4, 6, 7, 8]);
    expect(r.swapped.map((p) => p.cue)).toEqual([6, 7, 8]);
  });

  it("leaves a video that is not a music one on its own rigs", () => {
    const r = pace(sheet(3, () => ({ section: "chorus", action: "MONOLITH_RISE" })), song([1, 1, 1]));
    expect(r.swapped).toEqual([]);
  });

  it("replaces what it set before, and nothing when there is no beat", () => {
    const old = sheet(2, () => ({ punch: 1, drift: true }));
    const r = pace(old, { ...song([1, 1]), clear: [] });
    expect(r.sheet.cues.every((c) => c.punch === undefined && c.drift === undefined)).toBe(true);
  });
});

describe("what a cue shows", () => {
  const cue = { start: 4, end: 8, action: "VINYL_RECORD", punch: 6 };

  it("moves closer at the punch, or changes rig", () => {
    expect(shotAt(cue, 5.9).zoom).toBe(1);
    expect(shotAt(cue, 6).zoom).toBe(PUNCH_ZOOM);
    const swapped = shotAt({ ...cue, punchRig: "DRUM_KIT" }, 7);
    expect([swapped.cue.action, swapped.cue.start, swapped.zoom]).toEqual(["DRUM_KIT", 6, 1]);
  });

  it("zooms about the top of the lyrics, so a closer rig does not grow into them", () => {
    const at = (p, zoom) => 0.5 + p * zoom - shotLift(zoom);
    expect(at(ZOOM_ANCHOR, PUNCH_ZOOM)).toBeCloseTo(0.5 + ZOOM_ANCHOR, 6);
  });

  it("keeps the keys through the validator and drops a punch outside its cue", () => {
    const base = { title: "t", duration: 8, cues: [{ start: 0, end: 8, action: "VINYL_RECORD", punch: 4, punchRig: "DRUM_KIT", drift: true }] };
    expect(validateCueSheet(base).sheet.cues[0]).toMatchObject({ punch: 4, punchRig: "DRUM_KIT", drift: true });
    base.cues[0].punch = 9;
    expect(validateCueSheet(base).sheet.cues[0].punch).toBeUndefined();
  });
});

describe("pacing that is already on a sheet", () => {
  it("is told apart from a change", () => {
    const cue = { start: 0, end: 8, action: "VINYL_RECORD" };
    expect(samePace({ cues: [{ ...cue, punch: 4 }] }, { cues: [{ ...cue, punch: 4 }] })).toBe(true);
    expect(samePace({ cues: [cue] }, { cues: [{ ...cue, punch: 4 }] })).toBe(false);
    expect(samePace({ cues: [{ ...cue, drift: true }] }, { cues: [cue] })).toBe(false);
  });
});
