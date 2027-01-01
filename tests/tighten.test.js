import { describe, expect, it } from "vitest";
import { analyseSong, halfBeatLater } from "../src/studio/beatGrid.js";
import { tighten } from "../src/studio/tighten.js";

const RATE = 22050;
// a kick on every beat from `first`, over `seconds`
function clicks(bpm, first, seconds, gain = () => 1) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let t = first; t < seconds; t += 60 / bpm) {
    const at = Math.round(t * RATE);
    for (let i = 0; i < 2000 && at + i < out.length; i++) out[at + i] = gain(t) * Math.sin((2 * Math.PI * 80 * i) / RATE) * Math.exp(-i / 500);
  }
  return out;
}

describe("finding the beat", () => {
  it("reads the tempo and where the beat falls", () => {
    const song = analyseSong(clicks(100, 0.25, 40), RATE);
    expect(song.bpm).toBeCloseTo(100, 0);
    expect(song.phase).toBeCloseTo(0.25, 1);
    expect(song.clear).toEqual([[0, 40]]);
  });

  it("follows a song that creeps faster as it goes", () => {
    const out = new Float32Array(RATE * 80);
    const beats = [];
    for (let t = 0.2; t < 80; t += 60 / (100 + t / 40)) beats.push(t);
    for (const t of beats) {
      const at = Math.round(t * RATE);
      for (let i = 0; i < 2000 && at + i < out.length; i++) out[at + i] = Math.sin((2 * Math.PI * 80 * i) / RATE) * Math.exp(-i / 500);
    }
    const song = analyseSong(out, RATE);
    for (const t of [beats[5], beats[60], beats.at(-6)]) expect(Math.abs(song.beatNear(t) - t)).toBeLessThan(0.08);
  });

  it("does not read a fast song as two thirds of its speed", () => {
    expect(analyseSong(clicks(122, 0.1, 60), RATE).bpm).toBeCloseTo(122, 0);
  });

  it("trusts no beat in scattered hits", () => {
    let x = 7;
    const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
    const out = new Float32Array(RATE * 60);
    for (let t = 0; t < 59; t += 0.1 + rnd() * 0.9) {
      const at = Math.round(t * RATE);
      for (let i = 0; i < 2000; i++) out[at + i] = Math.sin(i * 0.02) * Math.exp(-i / 500) * (0.3 + rnd() * 0.7);
    }
    expect(analyseSong(out, RATE).clear).toEqual([]);
  });

  it("can move the beat by half", () => {
    const song = analyseSong(clicks(100, 0.3, 30), RATE);
    expect(Math.abs(halfBeatLater(song).beatNear(3) - song.beatNear(3))).toBeCloseTo(0.3, 2);
  });

  it("trusts nothing in silence", () => {
    expect(analyseSong(new Float32Array(RATE * 10), RATE).clear).toEqual([]);
  });

  it("hears a jump in loudness", () => {
    const song = analyseSong(clicks(100, 0, 20, (t) => (t < 10 ? 0.2 : 1)), RATE);
    expect(song.loudness(10, 12)).toBeGreaterThan(song.loudness(8, 10) * 3);
  });
});

const grid = { clear: [[0, 20]], loudness: () => 1, beatNear: (t) => Math.round(t / 0.5) * 0.5, periodAt: () => 0.5 };
const sheet = (...cues) => ({ cues: cues.map(([start, end, extra]) => ({ start, end, action: "VAULT_LOCK", ...extra })) });

describe("moving cuts onto the beat", () => {
  it("moves a cut and the end of the cue before it", () => {
    const r = tighten(sheet([0, 2.2], [2.2, 4]), grid, { transitions: false });
    expect(r.sheet.cues.map((c) => [c.start, c.end])).toEqual([[0, 2], [2, 4]]);
    expect(r.moved).toEqual([{ cue: 2, from: 2.2, to: 2 }]);
  });

  it("never lands after the line's first word", () => {
    const r = tighten(sheet([0, 2.3], [2.3, 4, { wordStarts: "2.35 3" }]), grid, { transitions: false });
    expect(r.sheet.cues[1].start).toBe(2); // 2.5 is nearer but the word has begun
  });

  it("leaves a cut that would swallow a word of the cue before", () => {
    const r = tighten(sheet([0, 2.2, { wordStarts: "0.1 2.1" }], [2.2, 4]), grid, { transitions: false });
    expect(r.moved).toEqual([]);
  });

  it("leaves cuts where the beat is unclear, counting them", () => {
    const r = tighten(sheet([0, 2.2], [2.2, 4]), { ...grid, clear: [] });
    expect([r.moved.length, r.unclear]).toEqual([0, 1]);
  });

  it("counts from where the sheet starts in the song", () => {
    const r = tighten({ audioStart: 0.3, ...sheet([0, 2], [2, 4]) }, grid, { transitions: false });
    expect(r.sheet.cues[1].start).toBe(1.7);
  });

  it("does not touch the sheet it was given", () => {
    const given = sheet([0, 2.2], [2.2, 4]);
    tighten(given, grid);
    expect(given.cues[1].start).toBe(2.2);
  });
});

describe("transitions follow the loudness", () => {
  const loud = { ...grid, loudness: (from) => (from >= 4 && from < 8 ? 2 : 1) };
  const three = sheet([0, 4], [4, 8], [8, 12]);

  it("hits where the song jumps and stays soft where it drops", () => {
    const r = tighten({ ...three, transitionStyle: "slide" }, loud, { cuts: false });
    expect(r.sheet.cues.map((c) => c.transitionStyle)).toEqual([undefined, "flash", "fade"]);
  });

  it("keeps a transition that already suits", () => {
    const r = tighten(sheet([0, 4], [4, 8, { transitionStyle: "confetti" }], [8, 12]), loud, { cuts: false });
    expect(r.styled).toEqual([]);
  });
});
