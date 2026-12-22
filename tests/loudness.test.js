import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  LOUDER_KEY,
  MAX_BOOST_DB,
  PEAK_CEILING_DB,
  TARGET_LUFS,
  applyGain,
  describeVoiceLevel,
  kWeighting,
  loadLouder,
  measureBuffer,
  measureLoudness,
  planVoiceGain,
  saveLouder,
} from "../src/studio/loudness.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const exporter = read("../src/studio/exporter.js");
const main = read("../src/main.js");
const html = read("../index.html");

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

// A 1 kHz sine of the given amplitude, `sec` long, at `sr`.
const sine = (amp, sec, sr = 48000, hz = 1000) => Float32Array.from({ length: Math.round(sec * sr) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / sr));
const silence = (sec, sr = 48000) => new Float32Array(Math.round(sec * sr));
const join = (...parts) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const fakeBuffer = (channels, sampleRate = 48000) => ({
  numberOfChannels: channels.length,
  sampleRate,
  length: channels[0].length,
  getChannelData: (i) => channels[i],
});

describe("the constants", () => {
  it("target -16 LUFS, peaks stop 1 dB below full scale, at most 12 dB up", () => {
    expect(TARGET_LUFS).toBe(-16);
    expect(PEAK_CEILING_DB).toBe(-1);
    expect(MAX_BOOST_DB).toBe(12);
  });
});

describe("K-weighting filters", () => {
  it("the shelf leaves low frequencies alone and the high-pass removes DC", () => {
    for (const fs of [44100, 48000]) {
      const [shelf, high] = kWeighting(fs);
      const dc = (f) => (f.b[0] + f.b[1] + f.b[2]) / (1 + f.a[0] + f.a[1]);
      expect(dc(shelf)).toBeCloseTo(1, 2);
      expect(Math.abs(dc(high))).toBeLessThan(1e-9);
    }
  });
});

describe("measureLoudness", () => {
  it("a 1 kHz sine at -20 dBFS in both channels is -20 LUFS (the reference level); one channel is 3 dB lower", () => {
    const a = sine(0.1, 5);
    expect(measureLoudness([a, a], 48000).lufs).toBeCloseTo(-20, 1);
    expect(measureLoudness([a], 48000).lufs).toBeCloseTo(-23, 1);
  });
  it("gives the same answer at 44.1 kHz and 48 kHz", () => {
    const a = sine(0.1, 5, 44100), b = sine(0.1, 5, 48000);
    expect(measureLoudness([a, a], 44100).lufs).toBeCloseTo(measureLoudness([b, b], 48000).lufs, 1);
  });
  it("is 6 dB lower for half the amplitude", () => {
    const a = sine(0.05, 5);
    expect(measureLoudness([a, a], 48000).lufs).toBeCloseTo(-26, 1);
  });
  it("pauses do not make a voice look quieter: silence and a much quieter tail are gated out", () => {
    // Only the few blocks that straddle the edge of the tone count a little less (as the standard says).
    const tone = sine(0.1, 10);
    const alone = measureLoudness([tone, tone], 48000).lufs;
    const padded = join(tone, silence(20));
    const lufs = measureLoudness([padded, padded], 48000).lufs;
    expect(lufs).toBeGreaterThan(alone - 0.15);
    expect(lufs).toBeLessThanOrEqual(alone + 0.001);
    // Averaged over the whole clip, with no gating, 20 s of silence would cost almost 5 dB.
    const tail = join(tone, sine(0.003, 10));
    const tailLufs = measureLoudness([tail, tail], 48000).lufs;
    expect(tailLufs).toBeGreaterThan(alone - 0.15);
    expect(tailLufs).toBeLessThanOrEqual(alone + 0.001);
  });
  it("reports the sample peak in dBFS", () => {
    const a = sine(0.5, 2);
    expect(measureLoudness([a, a], 48000).peakDb).toBeCloseTo(-6.02, 1);
  });
  it("silence and clips shorter than one block have no loudness", () => {
    expect(measureLoudness([silence(3)], 48000).lufs).toBe(-Infinity);
    expect(measureLoudness([sine(0.1, 0.3)], 48000).lufs).toBe(-Infinity);
    expect(measureLoudness([], 48000).lufs).toBe(-Infinity);
  });
  it("only looks at the first two channels, and measureBuffer can stop after a number of seconds", () => {
    const a = sine(0.1, 4);
    expect(measureLoudness([a, a, sine(0.9, 4)], 48000).lufs).toBeCloseTo(-20, 1);
    const long = join(sine(0.1, 2), sine(0.4, 6));
    const buf = fakeBuffer([long, long]);
    expect(measureBuffer(buf, 2).lufs).toBeCloseTo(-20, 1);
    expect(measureBuffer(buf).lufs).toBeGreaterThan(-12);
  });
});

describe("planVoiceGain", () => {
  it("raises a quiet voice to the target: the -20.8 LUFS voice with a -6.6 dB peak gets about 4.8 dB", () => {
    const p = planVoiceGain({ lufs: -20.84, peakDb: -6.58 });
    expect(p.reason).toBe("boost");
    expect(p.gainDb).toBeCloseTo(4.84, 2);
    expect(p.limitedBy).toBeNull();
    expect(p.gain).toBeCloseTo(10 ** (4.84 / 20), 3);
  });
  it("never makes anything quieter: a voice at or above the target is left alone", () => {
    for (const lufs of [-16, -15.7, -12, -8]) {
      const p = planVoiceGain({ lufs, peakDb: -3 });
      expect(p.gain, String(lufs)).toBe(1);
      expect(p.reason).toBe("loud-enough");
    }
  });
  it("stops at the peak ceiling so it cannot clip, and says so", () => {
    const p = planVoiceGain({ lufs: -25, peakDb: -3 });
    expect(p.gainDb).toBeCloseTo(2, 5);
    expect(p.limitedBy).toBe("peak");
    expect(p.peakDb + p.gainDb).toBeCloseTo(PEAK_CEILING_DB, 5);
  });
  it("never raises more than 12 dB", () => {
    const p = planVoiceGain({ lufs: -45, peakDb: -40 });
    expect(p.gainDb).toBe(12);
    expect(p.limitedBy).toBe("max");
  });
  it("does nothing when there is no room, or the voice is silent", () => {
    expect(planVoiceGain({ lufs: -24, peakDb: -1 })).toMatchObject({ gain: 1, reason: "no-room" });
    expect(planVoiceGain({ lufs: -24, peakDb: -0.2 })).toMatchObject({ gain: 1, reason: "no-room" });
    expect(planVoiceGain({ lufs: -Infinity, peakDb: -Infinity })).toMatchObject({ gain: 1, reason: "silent" });
  });
  it("a raise under half a dB is not worth it", () => {
    expect(planVoiceGain({ lufs: -16.3, peakDb: -10 }).gain).toBe(1);
  });
  it("the gain is always at least 1", () => {
    for (let lufs = -50; lufs <= -5; lufs += 2.5) for (const peakDb of [-30, -10, -3, -1, 0]) {
      expect(planVoiceGain({ lufs, peakDb }).gain, `${lufs} ${peakDb}`).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("applying it", () => {
  it("applyGain multiplies every sample of every channel in place, and leaves gain 1 alone", () => {
    const l = Float32Array.from([0.1, -0.2, 0.3]), r = Float32Array.from([0.05, 0.5, -0.5]);
    const buf = fakeBuffer([l, r]);
    expect(applyGain(buf, 2)).toBe(buf);
    expect(Array.from(l).map((x) => +x.toFixed(4))).toEqual([0.2, -0.4, 0.6]);
    expect(Array.from(r).map((x) => +x.toFixed(4))).toEqual([0.1, 1, -1]);
    const untouched = fakeBuffer([Float32Array.from([0.25])]);
    applyGain(untouched, 1);
    expect(untouched.getChannelData(0)[0]).toBe(0.25);
  });
  // A tone that swells and falls over 6 s, the same in both channels; `spike` adds one loud sample.
  const voice = (amp, spike = 0) => {
    const sr = 48000;
    const x = Float32Array.from({ length: 6 * sr }, (_, i) => amp * Math.sin((Math.PI * i) / (6 * sr)) ** 2 * Math.sin((2 * Math.PI * 440 * i) / sr));
    if (spike) x[3 * sr + 7] = spike;
    return fakeBuffer([x, Float32Array.from(x)]);
  };
  it("end to end: a quiet voice comes out at -16 LUFS with its peak under -1 dB", () => {
    const buf = voice(0.12);
    const before = measureBuffer(buf);
    expect(before.lufs).toBeLessThan(-20);
    const plan = planVoiceGain(before);
    expect(plan.reason).toBe("boost");
    expect(plan.limitedBy).toBeNull();
    applyGain(buf, plan.gain);
    const after = measureBuffer(buf);
    expect(after.lufs).toBeCloseTo(TARGET_LUFS, 1);
    expect(after.peakDb).toBeLessThanOrEqual(PEAK_CEILING_DB);
  });
  it("end to end: a voice with a high peak is raised only as far as the peak allows, and never clips", () => {
    const buf = voice(0.12, 0.8);
    const before = measureBuffer(buf);
    const plan = planVoiceGain(before);
    expect(plan.limitedBy).toBe("peak");
    applyGain(buf, plan.gain);
    const after = measureBuffer(buf);
    expect(after.peakDb).toBeCloseTo(PEAK_CEILING_DB, 2);
    expect(after.peakDb).toBeLessThanOrEqual(PEAK_CEILING_DB + 0.001);
    expect(after.lufs).toBeLessThan(TARGET_LUFS);
    expect(after.lufs).toBeGreaterThan(before.lufs);
  });
});

describe("what it says on screen", () => {
  it("names the level and what the export does", () => {
    expect(describeVoiceLevel(planVoiceGain({ lufs: -20.84, peakDb: -6.58 }), true)).toBe("Voice -20.8 LUFS: the export is 4.8 dB louder.");
    expect(describeVoiceLevel(planVoiceGain({ lufs: -14, peakDb: -3 }), true)).toBe("Voice -14.0 LUFS: already loud enough, left as it is.");
    expect(describeVoiceLevel(planVoiceGain({ lufs: -25, peakDb: -3 }), true)).toMatch(/2\.0 dB louder \(stopped by its peaks\)/);
    expect(describeVoiceLevel(planVoiceGain({ lufs: -45, peakDb: -40 }), true)).toMatch(/12\.0 dB louder \(the most it will raise\)/);
    expect(describeVoiceLevel(planVoiceGain({ lufs: -24, peakDb: -1 }), true)).toMatch(/no room/);
    expect(describeVoiceLevel(planVoiceGain({ lufs: -20.84, peakDb: -6.58 }), false)).toBe("Voice -20.8 LUFS. Louder voice is off.");
    expect(describeVoiceLevel(planVoiceGain({ lufs: -Infinity, peakDb: -Infinity }), true)).toBe("Voice: no sound found.");
    expect(describeVoiceLevel(null, true)).toBe("");
  });
});

describe("the switch is on until someone turns it off, and that is remembered", () => {
  it("is on with nothing saved, with no storage, and when storage throws", () => {
    expect(loadLouder(memory())).toBe(true);
    expect(loadLouder(undefined)).toBe(true);
    expect(loadLouder({ getItem() { throw new Error("blocked"); } })).toBe(true);
  });
  it("turning it off is saved and read back, turning it on again clears it", () => {
    const s = memory();
    saveLouder(s, false);
    expect(s.m.get(LOUDER_KEY)).toBe("0");
    expect(loadLouder(s)).toBe(false);
    saveLouder(s, true);
    expect(s.m.has(LOUDER_KEY)).toBe(false);
    expect(loadLouder(s)).toBe(true);
  });
  it("blocked storage does not break saving", () => {
    const broken = { setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
    expect(() => saveLouder(broken, false)).not.toThrow();
    expect(() => saveLouder(broken, true)).not.toThrow();
  });
});

describe("wiring", () => {
  it("the exporter raises the voice only when asked, on its own copy, from what it measures there", () => {
    expect(exporter).toMatch(/louderVoice = false/);
    expect(exporter).toMatch(/if \(audioBuffer && louderVoice\) applyGain\(audioBuffer, planVoiceGain\(measureBuffer\(audioBuffer\)\)\.gain\)/);
    const fit = exporter.indexOf("const audioBuffer = decoded ? fitAudioToDuration");
    const boost = exporter.indexOf("applyGain(audioBuffer");
    expect(fit).toBeGreaterThan(0);
    expect(boost).toBeGreaterThan(fit);
  });
  it("both exports (single and batch) pass the switch, and it is locked while they run", () => {
    expect(main.match(/louderVoice: louderEl\.checked/g)).toHaveLength(1);
    expect(main).toMatch(/const louderVoice = louderEl\.checked;[\s\S]*?louderVoice,\n/);
    expect(main.match(/louderEl\.disabled = true/g)).toHaveLength(2);
    expect(main.match(/louderEl\.disabled = false/g)).toHaveLength(2);
  });
  it("the switch is in the page, ticked by default, next to Smaller file", () => {
    expect(html).toMatch(/<input id="louder-voice" type="checkbox" checked \/>/);
    expect(html.indexOf('id="louder-voice"')).toBeGreaterThan(html.indexOf('id="smaller-file"'));
    expect(html.indexOf('id="louder-voice"')).toBeLessThan(html.indexOf('id="btn-cancel"'));
  });
  it("what the voice measured and the choice are shown in the status line, and cleared with the voiceover", () => {
    expect(main).toMatch(/voicePlan = planVoiceGain\(measureBuffer\(decoded, 120\)\)/);
    expect(main).toMatch(/\$\{audioFitNote\(\)\}\$\{voiceLevelNote\(\)\}/);
    expect(main).toMatch(/clearData: \(\) => \{ audioBuffer = null; audioEnv = null; voicePlan = null; \}/);
  });
});
