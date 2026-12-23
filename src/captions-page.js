// The Auto-captions page. No 3D preview here, so the speech model has the
// device's memory to itself. Reads the job the studio left, listens to the
// stored voiceover, leaves the result for the studio and goes back to it.
import { MODELS, MAX_SECONDS, LIB_URL, transcribe } from "./studio/transcribe.js";
import { markDone, markStart } from "./studio/crashGuard.js";
import { saveResult, takeJob } from "./studio/captionsHandoff.js";
import { createVoiceoverStore, idbKv } from "./studio/voiceoverStore.js";
import { decodeFailureNote } from "./studio/asrTestRun.js";

const $ = (id) => document.getElementById(id);
let storage = null;
try { storage = window.localStorage; } catch { storage = null; }
const kv = idbKv();
const backToStudio = () => location.replace("./");

(async () => {
  const job = storage ? takeJob(storage) : null;
  // No job: opened by hand, or reloaded after the browser cut a run off. Go back;
  // the studio reports a cut-off run from the note that was left.
  if (!job) return backToStudio();

  const libUrl = (() => {
    try { const u = new URL(job.libUrl, location.href); return job.libUrl && u.origin === location.origin ? u.href : LIB_URL; } catch { return LIB_URL; }
  })();
  const model = MODELS[job.model] ? job.model : "quick";
  const language = job.language;
  let running = null;
  let cancelled = false;
  $("cancel").addEventListener("click", () => {
    cancelled = true;
    running?.cancel();
    if (storage) markDone(storage);
    backToStudio();
  });

  const fail = async (message) => {
    await saveResult(kv, { ok: false, message });
    if (storage) markDone(storage);
    backToStudio();
  };

  if (storage) markStart(storage);
  try {
    $("status").textContent = "Reading the voiceover...";
    const file = await createVoiceoverStore(kv).load();
    if (!file) return fail("The voiceover was not found on this device. Load it again and retry.");
    let buffer;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      buffer = await ctx.decodeAudioData(await file.arrayBuffer());
      ctx.close?.();
    } catch { return fail(decodeFailureNote(file.name)); }
    if (buffer.duration > MAX_SECONDS) return fail(`Auto-captions works on audio up to ${MAX_SECONDS / 60} minutes.`);
    if (cancelled) return;

    running = transcribe({
      buffer, model, language, lowMemory: job.lowMemory, libUrl,
      onProgress: (p) => {
        $("status").textContent = p.message;
        if (Number.isFinite(p.pct)) $("bar").value = Math.max(0, Math.min(100, p.pct)); else $("bar").removeAttribute("value");
      },
    });
    const output = await running.promise;
    if (cancelled) return;
    await saveResult(kv, { ok: true, output });
    if (storage) markDone(storage);
    backToStudio();
  } catch (err) {
    if (cancelled || err?.code === "cancelled") return;
    fail(err?.message || "Transcription failed.");
  }
})();
