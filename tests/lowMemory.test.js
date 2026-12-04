import { describe, expect, it } from "vitest";
import { WORKER_SOURCE, defaultLowMemory, transcribe } from "../src/studio/transcribe.js";

// Runs the real worker code against a stand-in speech library, so we can see
// what it asks the library for with and without Low-memory mode.
function makeWorkerHarness() {
  const calls = { pipeline: [], run: [] };
  const posted = [];
  const self = { postMessage: (m) => posted.push(m) };
  const lib = {
    pipeline: async (task, model, opts) => {
      calls.pipeline.push({ task, model, opts });
      return async (_audio, o) => { calls.run.push(o); return { text: "hi", chunks: [{ text: "hi", timestamp: [0, 1] }] }; };
    },
  };
  new Function("self", "FAKE_LIB", WORKER_SOURCE.replace("await import(libUrl)", "await FAKE_LIB()"))(self, () => lib);
  const send = (extra = {}) => self.onmessage({ data: { libUrl: "x", model: "Xenova/test", audio: new Float32Array(16), ...extra } });
  return { calls, posted, send };
}

describe("worker: Low-memory mode", () => {
  it("normal mode asks for word times and leaves the device and size to the library", async () => {
    const w = makeWorkerHarness();
    await w.send({});
    expect(w.calls.run[0].return_timestamps).toBe("word");
    expect(w.calls.pipeline[0].opts.device).toBeUndefined();
    expect(w.calls.pipeline[0].opts.dtype).toBeUndefined();
  });

  it("low memory asks for line times only, on the CPU path, in the smallest build", async () => {
    const w = makeWorkerHarness();
    await w.send({ lowMemory: true });
    expect(w.calls.run[0].return_timestamps).toBe(true);
    expect(w.calls.pipeline[0].opts.device).toBe("wasm");
    expect(w.calls.pipeline[0].opts.dtype).toBe("q8");
    expect(w.posted.at(-1).type).toBe("result");
  });

  it("reloads the model when the mode changes, and reuses it when it does not", async () => {
    const w = makeWorkerHarness();
    await w.send({});
    await w.send({});
    expect(w.calls.pipeline).toHaveLength(1);
    await w.send({ lowMemory: true });
    expect(w.calls.pipeline).toHaveLength(2);
    await w.send({ lowMemory: true });
    expect(w.calls.pipeline).toHaveLength(2);
  });
});

describe("transcribe() passes the mode on", () => {
  const make = () => {
    const w = { posted: null, terminate() {}, postMessage(m) { this.posted = m; queueMicrotask(() => w.onmessage({ data: { type: "result", output: { text: "", chunks: [] } } })); } };
    return w;
  };
  const buf = { duration: 2 };
  const resample = async () => new Float32Array(32);

  it.each([[true, true], [false, false], [undefined, false]])("lowMemory %s is sent as %s", async (given, sent) => {
    const w = make();
    await transcribe({ buffer: buf, resample, makeWorker: () => w, ...(given === undefined ? {} : { lowMemory: given }) }).promise;
    expect(w.posted.lowMemory).toBe(sent);
  });
});

describe("which devices start with Low-memory mode on", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const iphoneChrome = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1";
  const samsung = (mem) => ({ userAgent: "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36", platform: "Linux armv8l", maxTouchPoints: 5, deviceMemory: mem });

  it("iPhone in Safari and in Chrome", () => {
    expect(defaultLowMemory({ userAgent: iphone })).toBe(true);
    expect(defaultLowMemory({ userAgent: iphoneChrome })).toBe(true);
  });
  it("iPad, including one that says it is a Mac", () => {
    expect(defaultLowMemory({ userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)" })).toBe(true);
    expect(defaultLowMemory({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 5 })).toBe(true);
  });
  it("an Android phone with 4 GB or less, but not one with more or one that does not say", () => {
    expect(defaultLowMemory(samsung(4))).toBe(true);
    expect(defaultLowMemory(samsung(2))).toBe(true);
    expect(defaultLowMemory(samsung(8))).toBe(false);
    expect(defaultLowMemory(samsung(undefined))).toBe(false);
    expect(defaultLowMemory(samsung(0))).toBe(false); // 0 is "unknown", not "no memory"
  });
  it("laptops and desktops stay off, even a Mac or a 4 GB laptop", () => {
    expect(defaultLowMemory({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 0 })).toBe(false);
    expect(defaultLowMemory({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0", platform: "Win32", maxTouchPoints: 0, deviceMemory: 4 })).toBe(false);
  });
  it("copes with nothing at all", () => {
    expect(defaultLowMemory()).toBe(false);
    expect(defaultLowMemory({})).toBe(false);
  });
});
