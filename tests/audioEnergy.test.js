import { describe, expect, it } from "vitest";
import { computeEnergyEnvelope } from "../src/studio/audioEnergy.js";

const SR = 8000;

// AudioBuffer-like object built from per-channel Float32Arrays.
function makeBuffer(channels, sampleRate = SR) {
  return {
    sampleRate,
    length: channels[0].length,
    numberOfChannels: channels.length,
    getChannelData: (ch) => channels[ch],
  };
}

// `silentSec` of silence followed by `toneSec` of a 220 Hz sine at `amp`.
function burst({ silentSec = 1, toneSec = 1, amp = 0.5, tailSec = 0 } = {}) {
  const total = Math.round((silentSec + toneSec + tailSec) * SR);
  const data = new Float32Array(total);
  const from = Math.round(silentSec * SR);
  const to = Math.round((silentSec + toneSec) * SR);
  for (let i = from; i < to; i++) {
    data[i] = amp * Math.sin((2 * Math.PI * 220 * i) / SR);
  }
  return data;
}

describe("computeEnergyEnvelope", () => {
  it("is zero everywhere for silence", () => {
    const env = computeEnergyEnvelope(makeBuffer([new Float32Array(SR * 2)]));
    for (const t of [0, 0.5, 1, 1.9]) expect(env.energyAt(t)).toBe(0);
  });

  it("does not amplify a very quiet noise floor into full scale", () => {
    const noise = new Float32Array(SR * 2).map((_, i) => 1e-6 * Math.sin(i));
    const env = computeEnergyEnvelope(makeBuffer([noise]));
    expect(env.energyAt(1)).toBe(0);
  });

  it("tracks a burst: quiet before, loud during, zero after the end", () => {
    const env = computeEnergyEnvelope(makeBuffer([burst()]));
    expect(env.energyAt(0.5)).toBeLessThan(0.05);
    expect(env.energyAt(1.6)).toBeGreaterThan(0.85);
    expect(env.energyAt(10)).toBe(0);
  });

  it("stays within 0..1", () => {
    const env = computeEnergyEnvelope(makeBuffer([burst({ amp: 1 })]));
    for (const v of env.values) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it("is independent of overall loudness", () => {
    const loud = computeEnergyEnvelope(makeBuffer([burst({ amp: 0.8 })]));
    const quiet = computeEnergyEnvelope(makeBuffer([burst({ amp: 0.08 })]));
    for (const t of [0.4, 0.95, 1.05, 1.5, 1.95]) {
      expect(quiet.energyAt(t)).toBeCloseTo(loud.energyAt(t), 2);
    }
  });

  it("attacks faster than it releases", () => {
    const env = computeEnergyEnvelope(
      makeBuffer([burst({ silentSec: 1, toneSec: 1, tailSec: 1 })]),
    );
    const rise = env.energyAt(1.05); // 50 ms after onset
    const fall = env.energyAt(2.05); // 50 ms after the tone stops
    expect(rise).toBeGreaterThan(0.6); // already near full
    expect(fall).toBeGreaterThan(0.05); // still decaying
    expect(fall).toBeLessThan(rise);
  });

  it("is deterministic", () => {
    const a = computeEnergyEnvelope(makeBuffer([burst()]));
    const b = computeEnergyEnvelope(makeBuffer([burst()]));
    expect(Array.from(a.values)).toEqual(Array.from(b.values));
    expect(a.energyAt(1.234)).toBe(b.energyAt(1.234));
  });

  it("treats stereo like the mix of both channels", () => {
    const mono = computeEnergyEnvelope(makeBuffer([burst()]));
    const stereo = computeEnergyEnvelope(makeBuffer([burst(), burst()]));
    expect(stereo.energyAt(1.5)).toBeCloseTo(mono.energyAt(1.5), 3);
  });

  it("returns 0 for invalid times", () => {
    const env = computeEnergyEnvelope(makeBuffer([burst()]));
    for (const t of [-1, NaN, Infinity, undefined, "x"]) {
      expect(env.energyAt(t)).toBe(0);
    }
  });

  it("interpolates between envelope points", () => {
    const env = computeEnergyEnvelope(makeBuffer([burst()]));
    const hop = env.hopSec;
    const a = env.energyAt(1.2 * 1);
    const mid = env.energyAt(1.2 + hop / 2);
    const b = env.energyAt(1.2 + hop);
    expect(mid).toBeGreaterThanOrEqual(Math.min(a, b) - 1e-6);
    expect(mid).toBeLessThanOrEqual(Math.max(a, b) + 1e-6);
  });
});
