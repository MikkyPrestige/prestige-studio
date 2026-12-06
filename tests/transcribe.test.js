import { describe, expect, it, vi } from "vitest";
import { LIB_URL, LIB_VERSION, MAX_SECONDS, MODELS, WORKER_SOURCE, explainTranscribeError, resampleTo16k, transcribe } from "../src/studio/transcribe.js";

const buf = (duration = 5) => ({ duration, numberOfChannels: 1, sampleRate: 44100 });
const okResample = async () => new Float32Array(16000);

function fakeWorkerFactory(script) {
  const made = [];
  const make = () => {
    const w = {
      terminated: 0, posted: null,
      terminate() { this.terminated++; },
      postMessage(msg) { this.posted = msg; queueMicrotask(() => script(w, msg)); },
    };
    made.push(w);
    return w;
  };
  return { make, made };
}

describe("transcribe", () => {
  it("resamples, hands the audio and the model to the worker, reports progress and returns the result", async () => {
    const out = { text: "hi", chunks: [{ text: " hi", timestamp: [0, 1] }] };
    const f = fakeWorkerFactory((w) => {
      w.onmessage({ data: { type: "progress", stage: "download", pct: 40, message: "Downloading" } });
      w.onmessage({ data: { type: "result", output: out } });
    });
    const seen = [];
    const t = transcribe({ buffer: buf(), model: "better", libUrl: "https://x/lib", resample: okResample, makeWorker: f.make, onProgress: (p) => seen.push(p) });
    await expect(t.promise).resolves.toBe(out);
    expect(f.made[0].posted.model).toBe(MODELS.better.id);
    expect(f.made[0].posted.libUrl).toBe("https://x/lib");
    expect(f.made[0].posted.audio).toBeInstanceOf(Float32Array);
    expect(seen.map((p) => p.stage)).toEqual(["prepare", "download"]);
    expect(f.made[0].terminated).toBe(1);
  });
  it("turns a worker error into a plain message and stops the worker", async () => {
    const f = fakeWorkerFactory((w) => w.onmessage({ data: { type: "error", message: "TypeError: Failed to fetch" } }));
    const t = transcribe({ buffer: buf(), resample: okResample, makeWorker: f.make });
    await expect(t.promise).rejects.toThrow(/internet connection/);
    expect(f.made[0].terminated).toBe(1);
  });
  it("reports a worker that fails to start", async () => {
    const f = fakeWorkerFactory((w) => w.onerror({ message: "blocked" }));
    await expect(transcribe({ buffer: buf(), resample: okResample, makeWorker: f.make }).promise).rejects.toMatchObject({ code: "worker" });
  });
  it("cancel ends the worker and rejects with 'cancelled'", async () => {
    const f = fakeWorkerFactory(() => {}); // never answers
    const t = transcribe({ buffer: buf(), resample: okResample, makeWorker: f.make });
    await new Promise((r) => setTimeout(r, 0));
    t.cancel();
    await expect(t.promise).rejects.toMatchObject({ code: "cancelled" });
    expect(f.made[0].terminated).toBe(1);
  });
  it("cancel during preparation never starts a worker", async () => {
    const f = fakeWorkerFactory(() => {});
    let release;
    const slow = () => new Promise((r) => { release = () => r(new Float32Array(10)); });
    const t = transcribe({ buffer: buf(), resample: slow, makeWorker: f.make });
    await new Promise((r) => setTimeout(r, 0));
    t.cancel();
    release();
    await expect(t.promise).rejects.toMatchObject({ code: "cancelled" });
    await new Promise((r) => setTimeout(r, 0));
    expect(f.made).toHaveLength(0);
  });
  it("refuses empty and too-long audio before doing any work", async () => {
    const resample = vi.fn(okResample);
    await expect(transcribe({ buffer: null, resample }).promise).rejects.toMatchObject({ code: "empty" });
    await expect(transcribe({ buffer: buf(0), resample }).promise).rejects.toMatchObject({ code: "empty" });
    await expect(transcribe({ buffer: buf(MAX_SECONDS + 1), resample }).promise).rejects.toMatchObject({ code: "tooLong" });
    await expect(transcribe({ buffer: buf(), model: "nope", resample }).promise).rejects.toMatchObject({ code: "model" });
    expect(resample).not.toHaveBeenCalled();
  });
  it("wraps a resampling failure", async () => {
    const t = transcribe({ buffer: buf(), resample: async () => { throw new Error("boom"); }, makeWorker: () => { throw new Error("no worker"); } });
    await expect(t.promise).rejects.toThrow(/boom/);
  });
});

describe("resampleTo16k", () => {
  it("renders a mono 16 kHz buffer of the right length", async () => {
    let args;
    class FakeCtx {
      constructor(...a) { args = a; this.destination = {}; }
      createBufferSource() { return { connect() {}, start() {} }; }
      async startRendering() { return { getChannelData: () => new Float32Array(args[1]) }; }
    }
    const out = await resampleTo16k({ duration: 2.5 }, FakeCtx);
    expect(args).toEqual([1, 40000, 16000]);
    expect(out).toBeInstanceOf(Float32Array);
    expect(out.length).toBe(40000);
  });
  it("explains when the browser cannot do it", async () => {
    await expect(resampleTo16k({ duration: 1 }, undefined)).rejects.toMatchObject({ code: "unsupported" });
  });
});

describe("explainTranscribeError", () => {
  it("maps known failures", () => {
    expect(explainTranscribeError("Failed to fetch dynamically imported module")).toMatch(/internet connection/);
    expect(explainTranscribeError("std::bad_alloc: out of memory")).toMatch(/ran out of memory/);
    expect(explainTranscribeError("odd")).toBe("Transcription failed: odd");
    expect(explainTranscribeError("")).toMatch(/unknown/);
  });
});

describe("worker source", () => {
  it("is valid JavaScript and asks for word times, with a phrase-time fallback", () => {
    expect(() => new Function(WORKER_SOURCE.replace(/await import\(libUrl\)/, "null"))).not.toThrow();
    expect(WORKER_SOURCE).toContain('"word"');
    expect(WORKER_SOURCE).toContain("return_timestamps: true");
    expect(WORKER_SOURCE).toContain("progress_total");
  });
});

describe("speech library version", () => {
  it("stays on 4.3.2, the version checked on laptops; test any other one on a device first", () => {
    expect(LIB_VERSION).toBe("4.3.2");
    expect(LIB_URL).toBe("https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2");
  });
});
