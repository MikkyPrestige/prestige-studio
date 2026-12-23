// Speech to text, on this device. The Transformers.js library (Whisper models)
// is loaded on demand from a CDN, pinned to one version, and runs inside a Web
// Worker so the page stays responsive and a run can be cancelled by ending the
// worker. The model files come from Hugging Face's free hosting the first time
// and are then kept in the browser's cache. Nothing about the audio is uploaded.

// 4.3.2 is the version that works on laptops (captions and MP4 export checked).
// iPhone is parked: on an iPhone the browser closes the page while listening
// (4.3.2 every time; 3.0.2 finished once and was cut off another time). Notes
// and results are in the README. A newer ONNX Runtime has known memory trouble
// on Safari 26: https://github.com/microsoft/onnxruntime/issues/26827
export const LIB_VERSION = "4.3.2";
export const LIB_URL = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${LIB_VERSION}`;

import { DEFAULT_LANGUAGE, isLanguage, isScriptLanguage, modelSpec, whisperLanguage } from "./languages.js";

// The English models. Other languages have their own (see languages.js).
export const MODELS = {
  quick: modelSpec(DEFAULT_LANGUAGE, "quick"),
  better: modelSpec(DEFAULT_LANGUAGE, "better"),
};

/**
 * Should Low-memory mode start ticked? Phones and tablets that are known to
 * drop the page while the speech model runs: iPhone, iPad (also when it says
 * it is a Mac), and Android phones that report 4 GB of memory or less.
 * `env` is { userAgent, platform, maxTouchPoints, deviceMemory } from navigator.
 */
export function defaultLowMemory(env = {}) {
  const ua = String(env.userAgent || "");
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (env.platform === "MacIntel" && Number(env.maxTouchPoints) > 1) return true; // iPadOS
  const mem = Number(env.deviceMemory);
  return /Android/i.test(ua) && Number.isFinite(mem) && mem > 0 && mem <= 4;
}

export const WARN_SECONDS = 180;
export const MAX_SECONDS = 600;
const SAMPLE_RATE = 16000; // what Whisper expects

export class TranscribeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "TranscribeError";
    this.code = code;
  }
}

/** Mono, 16 kHz samples of an AudioBuffer (what the model reads). */
export async function resampleTo16k(buffer, OfflineCtx = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext) {
  if (!OfflineCtx) throw new TranscribeError("unsupported", "This browser cannot prepare audio for transcription.");
  const frames = Math.max(1, Math.ceil(buffer.duration * SAMPLE_RATE));
  const ctx = new OfflineCtx(1, frames, SAMPLE_RATE);
  const src = ctx.createBufferSource();
  src.buffer = buffer; // channels are mixed down to mono by the destination
  src.connect(ctx.destination);
  src.start();
  const rendered = await ctx.startRendering();
  return rendered.getChannelData(0).slice();
}

// Runs in the worker. Kept as a string so it can be started from a Blob.
export const WORKER_SOURCE = `
let pipe = null;
let loadedModel = null;
const post = (m) => self.postMessage(m);
self.onmessage = async (e) => {
  const { libUrl, model, audio, lowMemory, language } = e.data;
  try {
    post({ type: "progress", stage: "download", pct: 0, message: "Loading the speech library..." });
    const lib = await import(libUrl);
    const key = model + (lowMemory ? "|low" : "");
    if (!pipe || loadedModel !== key) {
      const files = {};
      pipe = await lib.pipeline("automatic-speech-recognition", model, {
        // Low memory: the smallest build of the model, on the CPU path only.
        ...(lowMemory ? { device: "wasm", dtype: "q8" } : {}),
        progress_callback: (p) => {
          if (p.status === "progress_total" && typeof p.progress === "number") {
            post({ type: "progress", stage: "download", pct: p.progress, message: "Downloading the speech model..." });
          } else if (p.status === "progress" && p.file) {
            files[p.file] = { loaded: p.loaded || 0, total: p.total || 0 };
            let l = 0, t = 0;
            for (const k in files) { l += files[k].loaded; t += files[k].total; }
            if (t > 0) post({ type: "progress", stage: "download", pct: (l / t) * 100, message: "Downloading the speech model..." });
          } else if (p.status === "ready") {
            post({ type: "progress", stage: "load", pct: 100, message: "Starting the speech model..." });
          }
        },
      });
      loadedModel = key;
    }
    post({ type: "progress", stage: "listen", pct: null, message: "Listening..." });
    // The English-only models take no language; the others are told which one to expect.
    const opts = { chunk_length_s: 30, stride_length_s: 5, ...(language ? { language, task: "transcribe" } : {}) };
    let out;
    try {
      // Word times need the model to keep extra data for every word, which is
      // what a phone may not have room for. Low memory asks for line times only.
      out = await pipe(audio, { ...opts, return_timestamps: lowMemory ? true : "word" });
    } catch (err) {
      // Some models cannot give word times; phrase times are enough.
      if (/alignment_heads|token-level|timestamp/i.test(String(err && err.message))) {
        out = await pipe(audio, { ...opts, return_timestamps: true });
      } else {
        throw err;
      }
    }
    post({ type: "result", output: { text: out.text, chunks: out.chunks || [] } });
  } catch (err) {
    post({ type: "error", message: String((err && err.message) || err) });
  }
};
`;

export function explainTranscribeError(message) {
  const m = String(message || "");
  if (/Failed to fetch|NetworkError|network|Load failed|Failed to resolve module|import/i.test(m)) {
    return "Could not download the speech model. It needs an internet connection the first time; after that it works offline. Check your connection and try again.";
  }
  if (/memory|allocation|out of/i.test(m)) {
    return "The device ran out of memory. Try the Quick model, or a shorter recording.";
  }
  return `Transcription failed: ${m || "unknown error"}`;
}

/**
 * Starts a transcription. Returns { promise, cancel }.
 * @param {object} o
 * @param {AudioBuffer} o.buffer
 * @param {"quick"|"better"} [o.model]
 * @param {string} [o.language]  a code from languages.js (default English)
 * @param {boolean} [o.lowMemory]  line times only, smallest model build (for phones)
 * @param {(p: {stage: string, pct: number|null, message: string}) => void} [o.onProgress]
 * @param {string} [o.libUrl]
 * @param {(buffer: AudioBuffer) => Promise<Float32Array>} [o.resample]
 * @param {(src: string) => Worker} [o.makeWorker]
 */
export function transcribe({
  buffer,
  model = "quick",
  language = DEFAULT_LANGUAGE,
  lowMemory = false,
  onProgress = () => {},
  libUrl = LIB_URL,
  resample = resampleTo16k,
  makeWorker = defaultMakeWorker,
}) {
  let worker = null;
  let cancelled = false;
  let rejectNow = null;

  const promise = new Promise((resolve, reject) => {
    rejectNow = reject;
    (async () => {
      if (!buffer || !(buffer.duration > 0)) throw new TranscribeError("empty", "There is no audio to transcribe.");
      if (buffer.duration > MAX_SECONDS) {
        throw new TranscribeError("tooLong", `That audio is ${Math.round(buffer.duration / 60)} minutes long. Transcribing is limited to ${MAX_SECONDS / 60} minutes.`);
      }
      if (!isLanguage(language)) throw new TranscribeError("language", "That language is not available.");
      if (isScriptLanguage(language)) throw new TranscribeError("language", "That language is captioned from a pasted script, not by listening.");
      const spec = modelSpec(language, model);
      if (!spec) throw new TranscribeError("model", "Unknown model.");
      onProgress({ stage: "prepare", pct: null, message: "Preparing the audio..." });
      const audio = await resample(buffer);
      if (cancelled) return;
      worker = makeWorker(WORKER_SOURCE);
      worker.onmessage = (e) => {
        const m = e.data || {};
        if (m.type === "progress") onProgress({ stage: m.stage, pct: m.pct, message: m.message });
        else if (m.type === "result") { cleanup(); resolve(m.output); }
        else if (m.type === "error") { cleanup(); reject(new TranscribeError("model", explainTranscribeError(m.message))); }
      };
      worker.onerror = (e) => { cleanup(); reject(new TranscribeError("worker", explainTranscribeError(e?.message || "the worker failed to start"))); };
      worker.postMessage({ libUrl, model: spec.id, audio, lowMemory: !!lowMemory, language: whisperLanguage(language) }, [audio.buffer]);
    })().catch((err) => { cleanup(); reject(err instanceof TranscribeError ? err : new TranscribeError("prepare", explainTranscribeError(err?.message))); });
  });

  function cleanup() {
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      worker = null;
    }
  }

  return {
    promise,
    cancel() {
      cancelled = true;
      cleanup();
      rejectNow?.(new TranscribeError("cancelled", "Cancelled."));
    },
  };
}

function defaultMakeWorker(source) {
  const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  const worker = new Worker(url, { type: "module" });
  const end = worker.terminate.bind(worker);
  worker.terminate = () => { end(); URL.revokeObjectURL(url); };
  return worker;
}
