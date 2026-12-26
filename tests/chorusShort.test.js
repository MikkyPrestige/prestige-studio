import { describe, expect, it } from "vitest";
import { buildSong, cutClip, heardWords, parseSong, timeLines } from "../src/studio/songBuild.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { shiftEnvelope } from "../src/studio/audioEnergy.js";
import { fitAudioToDuration } from "../src/studio/exporter.js";
import { VoiceoverSync } from "../src/studio/audioSync.js";

const song = parseSong("[Verse]\nalpha bravo charlie\n[Chorus]\ndelta echo foxtrot\ngolf hotel india november oscar papa\n[Verse]\njuliet kilo lima");
const sing = (rows) => rows.flatMap(([at, t]) => t.split(" ").map((w, i) => ({ text: w, start: at + i * 0.4, end: at + i * 0.4 + 0.35 })));
const heard = heardWords(sing([[1, "alpha bravo charlie"], [5, "delta echo foxtrot"], [9, "golf hotel india november oscar papa"], [20, "juliet kilo lima"]]));
const base = { title: "S", accent: "#FFC400", format: "16:9", cues: [] };
const built = buildSong(base, song, timeLines(song.lines, heard, 30), 30);
const span = built.spans.find((s) => s.kind === "chorus");

describe("the chorus Short", () => {
  const clip = cutClip(built.sheet, span.start, span.end);
  it("is a valid vertical sheet of just the chorus, starting partway into the song", () => {
    expect(validateCueSheet(clip).errors ?? []).toEqual([]);
    expect(validateCueSheet(clip).warnings ?? []).toEqual([]);
    expect(validateCueSheet(clip).sheet.audioStart).toBe(4.9);
    expect(clip.format).toBeUndefined();
    expect(clip.cues.map((c) => c.caption)).toEqual(["DELTA ECHO FOXTROT", "GOLF HOTEL INDIA NOVEMBER OSCAR PAPA"]);
    expect(clip.cues[0]).toMatchObject({ start: 0, wordStarts: "0.1 0.5 0.9" });
    expect(clip.cues.at(-1).end).toBe(clip.duration);
  });
  it("keeps rigs and words changed by hand in the full video", () => {
    const edited = structuredClone(built.sheet);
    const cue = edited.cues.find((c) => c.caption?.startsWith("DELTA"));
    Object.assign(cue, { action: "METRONOME", caption: "DELTA ECHO!" });
    expect(cutClip(edited, span.start, span.end).cues[0]).toMatchObject({ action: "METRONOME", caption: "DELTA ECHO!" });
  });
  it("is dropped again when the whole song is rebuilt over it", () => {
    expect(buildSong(clip, song, timeLines(song.lines, heard, 30), 30).sheet.audioStart).toBeUndefined();
  });
  it("warns about a bad audioStart and plays from the start", () => {
    const res = validateCueSheet({ ...clip, audioStart: -3 });
    expect(res.sheet.audioStart).toBe(0);
    expect(res.warnings).toHaveLength(1);
  });
});

describe("audio that starts partway in", () => {
  it("shifts the loudness the rigs see", () => {
    const env = { energyAt: (t) => t };
    expect(shiftEnvelope(env, 5).energyAt(1)).toBe(6);
    expect(shiftEnvelope(env, 0)).toBe(env);
    expect(shiftEnvelope(null, 5)).toBeNull();
  });
  it("exports that stretch, faded at the cuts", () => {
    globalThis.AudioBuffer = class {
      constructor({ length, numberOfChannels, sampleRate }) {
        Object.assign(this, { length, numberOfChannels, sampleRate, data: Array.from({ length: numberOfChannels }, () => new Float32Array(length)) });
      }
      getChannelData(c) { return this.data[c]; }
      copyToChannel(src, c) { this.data[c].set(src); }
    };
    const source = new AudioBuffer({ length: 1000, numberOfChannels: 1, sampleRate: 100 });
    source.data[0].forEach((_, i) => { source.data[0][i] = i < 200 ? 0.1 : 0.5; });
    const out = fitAudioToDuration(source, 3, 2).getChannelData(0);
    expect(out).toHaveLength(300);
    expect(out[0]).toBe(0);
    expect(out[10]).toBeCloseTo(0.5);
    expect(out[299]).toBe(0);
    expect(fitAudioToDuration(source, 3).getChannelData(0)[0]).toBeCloseTo(0.1);
  });
  it("plays the preview from there and reports the sheet's own time", () => {
    const fake = { currentTime: 0 };
    const sync = Object.assign(Object.create(VoiceoverSync.prototype), { audio: fake, objectUrl: "x", offset: 0 });
    sync.seek(2);
    sync.setOffset(40);
    expect(fake.currentTime).toBe(42);
    expect(sync.getCurrentTime()).toBe(2);
    sync.seek(0);
    expect(fake.currentTime).toBe(40);
    sync.setOffset(undefined);
    expect(fake.currentTime).toBe(0);
  });
});
