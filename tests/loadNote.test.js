import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RECOVERED_TAIL, UNDO_TAIL, isStarterText, loadedNote, readyNote } from "../src/studio/loadNote.js";
import { ACTION_REGISTRY } from "../src/studio/actions.js";

describe("loadedNote", () => {
  it("points at the Recovered copy only when one was really saved", () => {
    const kept = loadedNote('Loaded template "A".', true);
    expect(kept).toBe(`Loaded template "A". ${RECOVERED_TAIL}`);
    expect(kept).toMatch(/Recovered/);
  });
  it("when nothing was lost it does not mention Recovered, and still says Undo works", () => {
    const none = loadedNote('Loaded template "A".', false);
    expect(none).toBe(`Loaded template "A". ${UNDO_TAIL}`);
    expect(none).not.toMatch(/Recovered/);
    expect(none).toMatch(/Undo replace/);
  });
  it("anything that is not true counts as not kept", () => {
    expect(loadedNote("x", undefined)).not.toMatch(/Recovered/);
    expect(loadedNote("x", null)).not.toMatch(/Recovered/);
  });
});

describe("readyNote", () => {
  it("shows the count it is given", () => {
    expect(readyNote(41)).toBe("Ready — 41 rigs & voiceover sync active");
  });
  it("says 'rig' for one", () => {
    expect(readyNote(1)).toBe("Ready — 1 rig & voiceover sync active");
  });
  it("matches the real registry, whatever its size is", () => {
    const n = Object.keys(ACTION_REGISTRY).length;
    expect(readyNote(n)).toContain(`${n} rigs`);
  });
});

describe("isStarterText", () => {
  it("is true only for text that is exactly a starter", () => {
    expect(isStarterText("a", ["a", "b"])).toBe(true);
    expect(isStarterText("a ", ["a", "b"])).toBe(false);
    expect(isStarterText("c", [])).toBe(false);
  });
});

describe("the sheet library treats the default sheet as starter text", () => {
  const src = readFileSync(new URL("../src/ui/sheet-library.js", import.meta.url), "utf8");
  it("passes DEFAULT_CUE_SHEET to isStarterText", () => {
    expect(src).toMatch(/isStarterText\([\s\S]*DEFAULT_CUE_SHEET/);
  });
});

// The two strings went stale because they were typed out. Keep them from coming back.
describe("no typed-out copies of these lines", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  it("index.html has no fixed rig count", () => {
    expect(read("index.html")).not.toMatch(/\d+\s+rigs/);
  });
  it("the sheet library takes the Recovered wording from loadNote.js only", () => {
    expect(read("src/ui/sheet-library.js")).not.toMatch(/kept under My sheets/);
  });
});
