import { describe, expect, it } from "vitest";
import { plainField, plainProblem } from "../src/studio/plainProblems.js";
import { formatProblem, validateCueSheet } from "../src/studio/validate.js";

describe("plainField", () => {
  it("names the sheet-level and cue-level fields", () => {
    expect(plainField("wordStarts")).toBe("Word timing");
    expect(plainField("action")).toBe("Rig");
    expect(plainField("start")).toBe("Start");
  });
  it("names a setting the way the panel does", () => {
    expect(plainField("params.speed", "PORTAL_TUNNEL")).toBe("Speed");
    expect(plainField("params.scale", "PORTAL_TUNNEL")).toBe("Size");
    expect(plainField("params.react", "PORTAL_TUNNEL")).toBe("Audio reaction");
    expect(plainField("params.transition", "PORTAL_TUNNEL")).toBe("Transition length (s)");
    expect(plainField("params.label", "LUKSO_NETWORK")).toBe("Main badge");
    expect(plainField("params.bpm", "DRUM_PAD_MATRIX")).toBe("Tempo (BPM)");
  });
  it("keeps an index after the name", () => {
    expect(plainField("params.labels[1]", "LUKSO_NETWORK")).toBe("Other badges[1]");
  });
  it("falls back to the raw text for anything it does not know", () => {
    expect(plainField("params.mystery", "PORTAL_TUNNEL")).toBe("mystery");
    expect(plainField("whatever")).toBe("whatever");
    expect(plainField("")).toBe("");
    expect(plainField(undefined)).toBe("");
  });
});

describe("plainProblem", () => {
  it("leaves the validator's message alone and changes only where it happened", () => {
    const p = { cue: 2, action: "PORTAL_TUNNEL", field: "params.speed", message: "Must be between 0.2 and 3." };
    expect(formatProblem(p)).toBe("Cue #2 (PORTAL_TUNNEL) · params.speed: Must be between 0.2 and 3.");
    expect(plainProblem(p)).toBe("Cue 2 (PORTAL_TUNNEL) · Speed: Must be between 0.2 and 3.");
  });
  it("sheet-level problems", () => {
    expect(plainProblem({ field: "duration", message: "Too long." })).toBe("Sheet · Clip length: Too long.");
    expect(plainProblem({ field: "weird", message: "x" })).toBe("Sheet · weird: x");
  });
  it("a problem with no place is just its message", () => {
    expect(plainProblem({ message: "Not JSON." })).toBe("Not JSON.");
  });
  it("works on what the validator really returns", () => {
    const r = validateCueSheet(JSON.stringify({ duration: 5, cues: [{ start: 0, end: 5, action: "PORTAL_TUNNEL", params: { speed: 99 } }] }));
    const all = [...r.errors, ...r.warnings];
    expect(all.length).toBeGreaterThan(0);
    const line = plainProblem(all[0]);
    expect(line).not.toMatch(/params\./);
    expect(line).not.toMatch(/#/);
    expect(line).toMatch(/^Cue 1 \(PORTAL_TUNNEL\)/);
  });
  it("does not throw on junk", () => {
    expect(plainProblem(null)).toBe("");
    expect(plainProblem(undefined)).toBe("");
    expect(plainProblem("text")).toBe("");
  });
});
