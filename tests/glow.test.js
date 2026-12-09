import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXPOSURE, GLOW_AUDIO, GLOW_BASE, glowStrength } from "../src/studio/glow.js";

describe("glowStrength", () => {
  it("is the base at default settings with no audio", () => {
    expect(glowStrength(0, 1, 1)).toBeCloseTo(GLOW_BASE, 10);
  });
  it("audio adds up to GLOW_AUDIO at full energy", () => {
    expect(glowStrength(1, 1, 1)).toBeCloseTo(GLOW_BASE + GLOW_AUDIO, 10);
    expect(glowStrength(0.5, 1, 1)).toBeCloseTo(GLOW_BASE + GLOW_AUDIO / 2, 10);
  });
  it("react 0 ignores the audio, react 2 doubles its share", () => {
    expect(glowStrength(1, 0, 1)).toBeCloseTo(GLOW_BASE, 10);
    expect(glowStrength(1, 2, 1)).toBeCloseTo(GLOW_BASE + 2 * GLOW_AUDIO, 10);
  });
  it("intensity scales the whole thing", () => {
    expect(glowStrength(0.4, 1, 2)).toBeCloseTo(2 * glowStrength(0.4, 1, 1), 10);
    expect(glowStrength(0.4, 1, 0.5)).toBeCloseTo(0.5 * glowStrength(0.4, 1, 1), 10);
  });
});

describe("the chosen level", () => {
  it("peak glow with a loud song is at most 0.7 (it was 0.95 and washed colours to white)", () => {
    expect(glowStrength(1, 1, 1)).toBeLessThanOrEqual(0.7);
    expect(glowStrength(1, 1, 1)).toBeGreaterThan(0.5); // and not so low the glow disappears
  });
  it("exposure is not above 1", () => {
    expect(EXPOSURE).toBeLessThanOrEqual(1);
    expect(EXPOSURE).toBeGreaterThan(0.8);
  });
});

describe("stage.js takes its numbers from glow.js only", () => {
  const src = readFileSync(new URL("../src/studio/stage.js", import.meta.url), "utf8");
  it("uses glowStrength, EXPOSURE and GLOW_BASE", () => {
    expect(src).toMatch(/glowStrength\(energy, react, intensity\)/);
    expect(src).toMatch(/toneMappingExposure = EXPOSURE/);
    expect(src).toMatch(/GLOW_BASE,\s*\n\s*0\.4/);
  });
  it("has no typed-out 0.55 or 1.08 left", () => {
    expect(src).not.toMatch(/\b0\.55\b/);
    expect(src).not.toMatch(/\b1\.08\b/);
  });
});
