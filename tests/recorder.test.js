import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MAX_RECORD_SEC, MIN_RECORD_SEC, RecorderError, explainMicError, extensionFor,
  pickMimeType, recordingFileName, startRecording,
} from "../src/studio/recorder.js";

class FakeRecorder {
  static supported = ["audio/webm;codecs=opus", "audio/webm"];
  static isTypeSupported(t) { return FakeRecorder.supported.includes(t); }
  static last = null;
  static startThrows = false;
  constructor(stream, opts) {
    this.stream = stream; this.opts = opts; this.state = "inactive"; this.mimeType = opts?.mimeType || "";
    FakeRecorder.last = this;
  }
  start(slice) { if (FakeRecorder.startThrows) throw new Error("nope"); this.slice = slice; this.state = "recording"; }
  stop() { this.state = "inactive"; queueMicrotask(() => this.onstop()); }
  emit(bytes = 10) { this.ondataavailable({ data: new Blob([new Uint8Array(bytes)]) }); }
}
const fakeStream = () => {
  const track = { stopped: 0, stop() { this.stopped++; } };
  return { track, getTracks: () => [track] };
};
const setup = (over = {}) => {
  const stream = fakeStream();
  const mediaDevices = { getUserMedia: vi.fn(async () => stream) };
  let t = 0;
  const clock = { advance: (s) => { t += s * 1000; } };
  return {
    stream, mediaDevices, clock,
    opts: { mediaDevices, MediaRecorderCtor: FakeRecorder, now: () => t, ...over },
  };
};
afterEach(() => { FakeRecorder.supported = ["audio/webm;codecs=opus", "audio/webm"]; FakeRecorder.startThrows = false; vi.useRealTimers(); });

describe("helpers", () => {
  it("pickMimeType takes the first supported, or empty", () => {
    expect(pickMimeType((t) => t === "audio/mp4")).toBe("audio/mp4");
    expect(pickMimeType((t) => t.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
    expect(pickMimeType(() => false)).toBe("");
    expect(pickMimeType(undefined)).toBe("");
    expect(pickMimeType(() => { throw new Error("x"); })).toBe("");
  });
  it("extensionFor", () => {
    expect(extensionFor("audio/mp4")).toBe("m4a");
    expect(extensionFor("audio/webm;codecs=opus")).toBe("webm");
    expect(extensionFor("audio/ogg;codecs=opus")).toBe("ogg");
    expect(extensionFor("")).toBe("webm");
  });
  it("recordingFileName uses local time and the right extension", () => {
    expect(recordingFileName(new Date(2026, 11, 1, 7, 3), "audio/mp4")).toBe("recording-2026-12-01-0703.m4a");
  });
  it("explainMicError gives a plain message for each case", () => {
    expect(explainMicError({ name: "NotAllowedError" })).toMatch(/blocked/);
    expect(explainMicError({ name: "NotFoundError" })).toMatch(/No microphone/);
    expect(explainMicError({ name: "NotReadableError" })).toMatch(/another app/);
    expect(explainMicError({ name: "SecurityError" })).toMatch(/https/);
    expect(explainMicError({ name: "Weird", message: "boom" })).toMatch(/boom/);
    expect(explainMicError(null)).toMatch(/could not be started/);
    expect(explainMicError(new RecorderError("x", "mine"))).toBe("mine");
  });
});

describe("startRecording", () => {
  it("asks for a voice-friendly stream and records with the best supported type", async () => {
    const { opts, mediaDevices } = setup();
    await startRecording(opts);
    expect(mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
    });
    expect(FakeRecorder.last.opts).toEqual({ mimeType: "audio/webm;codecs=opus" });
    expect(FakeRecorder.last.slice).toBe(1000);
  });
  it("stop returns the audio, its type and length, and releases the microphone", async () => {
    const { opts, stream, clock } = setup();
    const rec = await startRecording(opts);
    FakeRecorder.last.emit(); FakeRecorder.last.emit();
    clock.advance(2.5);
    expect(rec.elapsed()).toBeCloseTo(2.5, 5);
    const out = await rec.stop();
    expect(out.seconds).toBeCloseTo(2.5, 5);
    expect(out.mime).toBe("audio/webm;codecs=opus");
    expect(out.blob.size).toBe(20);
    expect(stream.track.stopped).toBe(1);
  });
  it("stop twice gives the same result and does not break", async () => {
    const { opts, clock } = setup();
    const rec = await startRecording(opts);
    FakeRecorder.last.emit(); clock.advance(2);
    const [a, b] = await Promise.all([rec.stop(), rec.stop()]);
    expect(a).toBe(b);
  });
  it("falls back to the browser's default type when none is on the list", async () => {
    FakeRecorder.supported = [];
    const { opts } = setup();
    await startRecording(opts);
    expect(FakeRecorder.last.opts).toBeUndefined();
  });
  it("rejects a recording that is too short or empty, and still releases the mic", async () => {
    let s = setup(); let rec = await startRecording(s.opts);
    FakeRecorder.last.emit(); s.clock.advance(MIN_RECORD_SEC - 0.1);
    await expect(rec.stop()).rejects.toMatchObject({ code: "tooShort" });
    expect(s.stream.track.stopped).toBe(1);
    s = setup(); rec = await startRecording(s.opts); s.clock.advance(3);
    await expect(rec.stop()).rejects.toMatchObject({ code: "empty" });
    expect(s.stream.track.stopped).toBe(1);
  });
  it("cancel releases the mic and produces nothing", async () => {
    const { opts, stream } = setup();
    const rec = await startRecording(opts);
    FakeRecorder.last.emit();
    rec.cancel();
    await new Promise((r) => setTimeout(r, 0));
    expect(stream.track.stopped).toBe(1);
    await expect(rec.stop()).rejects.toMatchObject({ code: "cancelled" });
  });
  it("tells the caller when the length limit is reached", async () => {
    vi.useFakeTimers();
    const onLimit = vi.fn();
    const { opts } = setup({ onLimit, setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (id) => clearTimeout(id) });
    const rec = await startRecording(opts);
    vi.advanceTimersByTime(MAX_RECORD_SEC * 1000 - 1);
    expect(onLimit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(onLimit).toHaveBeenCalledTimes(1);
    rec.cancel();
  });
  it("stopping early clears the limit timer", async () => {
    vi.useFakeTimers();
    const onLimit = vi.fn();
    const { opts, clock } = setup({ onLimit });
    const rec = await startRecording(opts);
    FakeRecorder.last.emit(); clock.advance(2);
    const p = rec.stop();
    await vi.runAllTimersAsync();
    await p;
    expect(onLimit).not.toHaveBeenCalled();
  });
  it("explains a denied microphone and does not touch MediaRecorder", async () => {
    FakeRecorder.last = null;
    const { opts } = setup({ mediaDevices: { getUserMedia: async () => { throw Object.assign(new Error("x"), { name: "NotAllowedError" }); } } });
    await expect(startRecording(opts)).rejects.toThrow(/blocked/);
    expect(FakeRecorder.last).toBeNull();
  });
  it("explains missing support", async () => {
    await expect(startRecording({ mediaDevices: undefined, MediaRecorderCtor: FakeRecorder })).rejects.toThrow(/https/);
    await expect(startRecording({ mediaDevices: { getUserMedia: async () => fakeStream() }, MediaRecorderCtor: undefined })).rejects.toThrow(/cannot record/);
  });
  it("releases the mic if the recorder cannot be created or started", async () => {
    let s = setup({ MediaRecorderCtor: class { constructor() { throw new Error("bad"); } static isTypeSupported() { return true; } } });
    await expect(startRecording(s.opts)).rejects.toThrow(/could not start recording/);
    expect(s.stream.track.stopped).toBe(1);
    FakeRecorder.startThrows = true;
    s = setup();
    await expect(startRecording(s.opts)).rejects.toThrow(/could not start recording/);
    expect(s.stream.track.stopped).toBe(1);
  });
});
