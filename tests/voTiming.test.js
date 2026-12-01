import { describe, expect, it } from "vitest";
import {
  LEAD_SEC, MIN_CUE_SEC, applyStarts, detectPauses, durationFor, frameLevels,
  normalizeStarts, proposeStarts, startsFromTaps, waveformPeaks,
} from "../src/studio/voTiming.js";

// A fake AudioBuffer: a tone during each [from, to) span, silence elsewhere.
function fakeBuffer(spans, seconds, sampleRate = 8000, amp = 0.5) {
  const length = Math.round(seconds * sampleRate);
  const data = new Float32Array(length);
  for (const [a, b] of spans) {
    for (let i = Math.round(a * sampleRate); i < Math.min(length, Math.round(b * sampleRate)); i++) {
      data[i] = amp * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
    }
  }
  return { sampleRate, length, numberOfChannels: 1, duration: seconds, getChannelData: () => data };
}
const detect = (spans, seconds, opts) => detectPauses(frameLevels(fakeBuffer(spans, seconds)), 0.02, opts);

describe("detectPauses", () => {
  it("finds the gaps between spoken parts and ignores lead-in and tail silence", () => {
    const r = detect([[0.5, 2], [2.6, 5], [5.5, 8]], 9);
    expect(r.pauses).toHaveLength(2);
    expect(r.pauses[0].start).toBeCloseTo(2, 1);
    expect(r.pauses[0].end).toBeCloseTo(2.6, 1);
    expect(r.pauses[1].length).toBeCloseTo(0.5, 1);
    expect(r.speechStart).toBeCloseTo(0.5, 1);
    expect(r.speechEnd).toBeCloseTo(8, 1);
  });
  it("ignores gaps shorter than the minimum (breaths)", () => {
    expect(detect([[0, 2], [2.1, 4]], 4).pauses).toEqual([]);
    expect(detect([[0, 2], [2.1, 4]], 4, { minPause: 0.05 }).pauses).toHaveLength(1);
  });
  it("returns nothing for silence, empty or missing audio", () => {
    expect(detect([], 3).pauses).toEqual([]);
    expect(detectPauses(new Float32Array(0)).speechStart).toBeNull();
    expect(detectPauses(null).pauses).toEqual([]);
  });
  it("works the same for quiet and loud recordings", () => {
    const quiet = detectPauses(frameLevels(fakeBuffer([[0, 2], [3, 5]], 5, 8000, 0.02)));
    const loud = detectPauses(frameLevels(fakeBuffer([[0, 2], [3, 5]], 5, 8000, 0.9)));
    expect(quiet.pauses).toHaveLength(1);
    expect(loud.pauses).toHaveLength(1);
  });
  it("is not fooled by one loud burst when judging what counts as silence", () => {
    // mostly moderate speech with a short very loud hit
    const b = fakeBuffer([[0, 3], [3.5, 6]], 6, 8000, 0.3);
    const d = b.getChannelData(0);
    for (let i = 0; i < 800; i++) d[i] = 1; // 0.1 s clipping burst
    expect(detectPauses(frameLevels(b)).pauses).toHaveLength(1);
  });
});

describe("proposeStarts", () => {
  const pauses = [
    { start: 2, end: 2.6, length: 0.6 },
    { start: 4, end: 4.3, length: 0.3 },
    { start: 6, end: 7, length: 1.0 },
  ];
  it("uses the longest pauses, in time order, starting a little before the next line", () => {
    const r = proposeStarts(pauses, 3, 9);
    expect(r.starts).toEqual([0, +(2.6 - LEAD_SEC).toFixed(2), +(7 - LEAD_SEC).toFixed(2)]);
    expect(r).toMatchObject({ found: 2, filled: 0 });
  });
  it("a single cue starts at 0 and needs no pauses", () => {
    expect(proposeStarts(pauses, 1, 9)).toEqual({ starts: [0], found: 0, filled: 0 });
  });
  it("fills missing boundaries by splitting the longest stretch, and says how many", () => {
    const r = proposeStarts([], 4, 12);
    expect(r.starts).toEqual([0, 3, 6, 9]);
    expect(r).toMatchObject({ found: 0, filled: 3 });
    const mixed = proposeStarts([{ start: 5, end: 6, length: 1 }], 3, 12);
    expect(mixed.found).toBe(1);
    expect(mixed.filled).toBe(1);
    expect(mixed.starts).toHaveLength(3);
    expect(mixed.starts[0]).toBe(0);
    expect(mixed.starts[1]).toBeGreaterThan(0);
  });
  it("never yields starts that are out of order or too close", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ start: i + 0.5, end: i + 0.75, length: 0.25 }));
    const { starts } = proposeStarts(many, 8, 21);
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(MIN_CUE_SEC - 1e-9);
  });
});

describe("normalizeStarts", () => {
  it("sorts out order, spacing, the first at 0 and the last inside the clip", () => {
    expect(normalizeStarts([5, 3, 3.1, 99], 10)).toEqual([0, 3, 3.3, 9.7]);
  });
  it("keeps valid input unchanged apart from rounding", () => {
    expect(normalizeStarts([0, 2.004, 6], 10)).toEqual([0, 2, 6]);
  });
  it("spreads evenly when the clip cannot hold them", () => {
    expect(normalizeStarts([0, 0.1, 0.2, 0.3], 0.8)).toEqual([0, 0.2, 0.4, 0.6]);
  });
  it("copes with NaN and empty input", () => {
    expect(normalizeStarts([0, NaN, 5], 10)).toEqual([0, 0.3, 5]);
    expect(normalizeStarts([], 10)).toEqual([]);
  });
});

describe("startsFromTaps", () => {
  it("first cue at 0, each tap starts the next, untapped cues are NaN", () => {
    const r = startsFromTaps([2.5, 6], 4, 12);
    expect(r.slice(0, 3)).toEqual([0, 2.5, 6]);
    expect(Number.isNaN(r[3])).toBe(true);
    expect(startsFromTaps([], 1, 5)).toEqual([0]);
  });
  it("ignores extra taps and fixes taps that are too close together", () => {
    expect(startsFromTaps([1, 1.05, 4, 5], 3, 10)).toEqual([0, 1, 1.3]);
  });
});

describe("durationFor", () => {
  it("rounds up to 0.1 s", () => {
    expect(durationFor(7.9)).toBe(7.9);
    expect(durationFor(7.91)).toBe(8);
    expect(durationFor(0)).toBe(0.1);
  });
});

describe("applyStarts", () => {
  const sheet = {
    title: "T", accent: "#FF2975", duration: 12, transition: 0.4,
    cues: [
      { start: 0, end: 3, action: "A", caption: "one", params: { x: 1 } },
      { start: 3, end: 12, action: "B" },
    ],
  };
  it("sets starts, ends and duration and keeps everything else", () => {
    const r = applyStarts(sheet, [0, 4.567], 9.4);
    expect(r.duration).toBe(9.4);
    expect(r.cues).toEqual([
      { start: 0, end: 4.57, action: "A", caption: "one", params: { x: 1 } },
      { start: 4.57, end: 9.4, action: "B" },
    ]);
    expect(r.title).toBe("T");
    expect(r.transition).toBe(0.4);
  });
  it("does not change the original", () => {
    applyStarts(sheet, [0, 5], 10);
    expect(sheet.cues[1].start).toBe(3);
  });
  it("refuses a mismatched or malformed sheet", () => {
    expect(applyStarts(sheet, [0], 10)).toBeNull();
    expect(applyStarts({ cues: "no" }, [0], 10)).toBeNull();
    expect(applyStarts(null, [0], 10)).toBeNull();
  });
});

describe("waveformPeaks", () => {
  it("is normalised to 0..1 and low where the audio is silent", () => {
    const p = waveformPeaks(fakeBuffer([[0, 1], [3, 4]], 4), 4);
    expect(Math.max(...p)).toBeCloseTo(1, 5);
    expect(p[1]).toBe(0);
    expect(p[0]).toBeGreaterThan(0.9);
  });
  it("handles all-silent audio and tiny buffers", () => {
    expect([...waveformPeaks(fakeBuffer([], 1), 3)]).toEqual([0, 0, 0]);
    expect(waveformPeaks(fakeBuffer([[0, 0.001]], 0.001), 10)).toHaveLength(10);
  });
});
