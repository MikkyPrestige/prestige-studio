import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KEY, decodeFailureNote, describeLastRun, endRun, lastRun, noteStage, startRun } from "../src/studio/asrTestRun.js";

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const broken = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); } };
const opts = { model: "quick", lowMemory: true, lib: "4.3.2" };

describe("test page run notes", () => {
  it("a run that was never ended reads as cut off, with the step it reached", () => {
    const s = mem();
    startRun(s, opts, () => 1);
    noteStage(s, { stage: "download", pct: 41.6, message: "Downloading the speech model..." }, () => 2);
    noteStage(s, { stage: "listen", pct: null, message: "Listening..." }, () => 3);
    const text = describeLastRun(lastRun(s));
    expect(text).toMatch(/CUT OFF/);
    expect(text).toMatch(/Listening/);
    expect(text).toMatch(/low-memory on/);
    expect(text).toMatch(/library 4\.3\.2/);
  });

  it("shows the percentage when there is one", () => {
    const s = mem();
    startRun(s, opts);
    noteStage(s, { stage: "download", pct: 41.6, message: "Downloading the speech model..." });
    expect(describeLastRun(lastRun(s))).toMatch(/Downloading the speech model\.\.\.\" \(42%\)/);
  });

  it("a finished run says so and does not read as cut off", () => {
    const s = mem();
    startRun(s, opts);
    endRun(s, "finished", "12 pieces in 20.1s.");
    const text = describeLastRun(lastRun(s));
    expect(text).toMatch(/finished/);
    expect(text).toMatch(/12 pieces in 20\.1s/);
    expect(text).not.toMatch(/CUT OFF/);
  });

  it("a failed run gives the error and the step", () => {
    const s = mem();
    startRun(s, opts);
    noteStage(s, { stage: "load", pct: 100, message: "Starting the speech model..." });
    endRun(s, "failed", "out of memory");
    const text = describeLastRun(lastRun(s));
    expect(text).toMatch(/error: out of memory/);
    expect(text).toMatch(/Starting the speech model/);
  });

  it("updates after the run has ended are ignored", () => {
    const s = mem();
    startRun(s, opts);
    endRun(s, "finished");
    noteStage(s, { stage: "listen", message: "late" });
    expect(lastRun(s).state).toBe("finished");
    expect(lastRun(s).message).not.toBe("late");
  });

  it("a new run replaces the old record", () => {
    const s = mem();
    startRun(s, opts);
    endRun(s, "failed", "old");
    startRun(s, { ...opts, lowMemory: false });
    expect(lastRun(s).state).toBe("running");
    expect(describeLastRun(lastRun(s))).toMatch(/low-memory off/);
  });

  it("says there was no earlier run when nothing is stored or the note is damaged", () => {
    expect(describeLastRun(lastRun(mem()))).toMatch(/No earlier run/);
    const s = mem(); s.setItem(KEY, "{not json");
    expect(describeLastRun(lastRun(s))).toMatch(/No earlier run/);
    expect(describeLastRun({ state: "weird" })).toMatch(/No earlier run/);
  });

  it("blocked storage never throws", () => {
    expect(() => startRun(broken, opts)).not.toThrow();
    expect(() => noteStage(broken, { stage: "x" })).not.toThrow();
    expect(() => endRun(broken, "finished")).not.toThrow();
    expect(lastRun(broken)).toBeNull();
  });

  it("explains a failed decode in plain words, differently for video and audio", () => {
    expect(decodeFailureNote("ScreenRecording_1.MOV")).toMatch(/video file/);
    expect(decodeFailureNote("clip.mp4")).toMatch(/video file/);
    expect(decodeFailureNote("voice.mp3")).toMatch(/audio file/);
    expect(decodeFailureNote("voice.mp3")).not.toMatch(/video/);
    expect(decodeFailureNote()).toMatch(/audio file/);
  });

  it("the test page lets you pick mp3 and the other common sound files", () => {
    const html = readFileSync(new URL("../asr-test.html", import.meta.url), "utf8");
    const accept = html.match(/id="file"[^>]*accept="([^"]+)"/)[1];
    for (const ext of [".mp3", ".wav", ".m4a", ".aac", ".mov"]) expect(accept).toContain(ext);
  });
});
