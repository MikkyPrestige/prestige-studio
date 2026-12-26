import { describe, expect, it, vi } from "vitest";
import { FORMATS, VERTICAL, WIDE, formatOf } from "../src/studio/format.js";
import { fileSuffix } from "../src/studio/exportSize.js";
import { fileNames } from "../src/studio/batch.js";
import { PrestigeStage } from "../src/studio/stage.js";
import { drawCaptionLayers } from "../src/studio/captions.js";

const can = vi.hoisted(() => ({ audio: vi.fn() }));
vi.mock("mediabunny", async (real) => ({ ...(await real()), canEncodeAudio: can.audio }));
const { pickAudioBitrate } = await import("../src/studio/exporter.js");

describe("formats", () => {
  it("vertical is 1080x1920 and wide is 1920x1080", () => {
    expect([VERTICAL.width, VERTICAL.height]).toEqual([1080, 1920]);
    expect([WIDE.width, WIDE.height]).toEqual([1920, 1080]);
    expect(Object.keys(FORMATS)).toEqual(["9:16", "16:9"]);
  });
  it("anything unknown is vertical", () => {
    for (const id of [undefined, null, "", "1:1", "toString"]) expect(formatOf(id)).toBe(VERTICAL);
    expect(formatOf("16:9")).toBe(WIDE);
  });
  it("names files by size, and wide has no smaller file", () => {
    expect(fileSuffix(false, WIDE)).toBe("-1920x1080.mp4");
    expect(fileSuffix(true, WIDE)).toBe("-1920x1080.mp4");
    expect(fileNames(["a"], true, WIDE)).toEqual(["a-1920x1080.mp4"]);
  });
});

describe("audio bitrate", () => {
  const buf = { numberOfChannels: 2, sampleRate: 48000 };
  const accepts = (max) => can.audio.mockImplementation(async (_c, o) => o.quality._toAudioBitrate("aac", 2) <= max);

  it("wide takes 384 kbps, else 192, else 128", async () => {
    for (const max of [384_000, 192_000, 128_000]) {
      accepts(max);
      expect(await pickAudioBitrate(buf, WIDE)).toBe(max);
    }
  });
  it("vertical stays at 128 kbps", async () => {
    accepts(384_000);
    expect(await pickAudioBitrate(buf, VERTICAL)).toBe(128_000);
  });
  it("says so when AAC cannot be encoded at all", async () => {
    accepts(0);
    await expect(pickAudioBitrate(buf, WIDE)).rejects.toThrow(/cannot encode AAC/);
  });
});

// A stage without WebGL: the buffers and camera are stand-ins that note what they are told.
function fakeStage() {
  const sizes = () => {
    const o = { size: [1080, 1920] };
    o.setSize = (w, h) => { o.size = [w, h]; };
    return o;
  };
  const s = Object.create(PrestigeStage.prototype);
  s.format = VERTICAL; s.width = 1080; s.height = 1920;
  s.renderer = sizes(); s.composer = sizes(); s.outgoingTarget = sizes();
  s.camera = { aspect: 1080 / 1920, updates: 0, updateProjectionMatrix() { this.updates++; } };
  return s;
}
const all = (s) => [s.renderer, s.composer, s.outgoingTarget];

describe("stage shape", () => {
  it("resizes every buffer and the camera, and goes back", () => {
    const s = fakeStage();
    s.setFormat("16:9");
    for (const b of all(s)) expect(b.size).toEqual([1920, 1080]);
    expect(s.camera.aspect).toBeCloseTo(16 / 9);
    expect(s.camera.updates).toBe(1);
    s.setFormat("9:16");
    for (const b of all(s)) expect(b.size).toEqual([1080, 1920]);
    expect(s.camera.aspect).toBeCloseTo(9 / 16);
  });
  it("does nothing when the shape is already right", () => {
    const s = fakeStage();
    s.setFormat(undefined);
    expect(s.camera.updates).toBe(0);
  });
  it("leaves the buffers small while asleep and wakes at the new shape", () => {
    const s = fakeStage();
    s.sleep = PrestigeStage.prototype.sleep;
    s.sleep();
    s.setFormat("16:9");
    for (const b of all(s)) expect(b.size).toEqual([16, 16]);
    expect([s.width, s.height]).toEqual([1920, 1080]);
  });
});

describe("wide captions", () => {
  it("places captions inside the frame it is given", () => {
    for (const style of ["box", "lyric"]) {
      const at = [];
      const ctx = {
        save() {}, restore() {}, fillRect() {}, strokeText() {},
        measureText: (t) => ({ width: t.length * 20 }),
        fillText: (_t, x, y) => at.push([x, y]),
      };
      drawCaptionLayers(ctx, [{ text: "HELLO", alpha: 1, lift: 0 }], { style, frame: WIDE });
      expect(at[0][0]).toBeGreaterThan(800);
      expect(at[0][1]).toBeGreaterThan(700);
      expect(at[0][1]).toBeLessThan(1080);
    }
  });
});
