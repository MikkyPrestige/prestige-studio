// Auto-captions test page: runs the same speech code as the studio, with no
// 3D preview on the page, and records how far each run got.
import { LIB_URL, LIB_VERSION, MODELS, transcribe } from "./studio/transcribe.js";
import { decodeFailureNote, describeLastRun, endRun, lastRun, noteStage, startRun } from "./studio/asrTestRun.js";

const $ = (id) => document.getElementById(id);
let storage;
try { storage = window.localStorage; } catch { storage = null; }
const safe = storage || { getItem: () => null, setItem: () => {} };

const libChoices = [
  [`${LIB_VERSION} (what the studio uses)`, LIB_URL],
  ["4.3.2 (newer; closes the page on iPhone)", "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2"],
  ["3.7.6", "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6"],
];
for (const [label, url] of libChoices) $("lib").append(new Option(label, url));
// ?lib=<address> adds and selects another build of the library (used by tests).
const raw = new URLSearchParams(location.search).get("lib");
const custom = raw ? new URL(raw, location.href).href : ""; // a worker cannot resolve relative addresses
if (custom) { $("lib").append(new Option(custom, custom)); $("lib").value = custom; }
for (const [key, m] of Object.entries(MODELS)) $("model").append(new Option(m.label, key));

const log = (line) => { $("log").textContent += line + "\n"; $("log").scrollTop = $("log").scrollHeight; };
$("last").textContent = describeLastRun(lastRun(safe));

let job = null;
$("start").addEventListener("click", async () => {
  const file = $("file").files[0];
  if (!file) { log("Choose an audio file first."); return; }
  const libUrl = $("lib").value;
  const options = { model: $("model").value, lowMemory: $("low").checked, lib: $("lib").selectedOptions[0].textContent };
  $("log").textContent = "";
  $("start").disabled = true;
  startRun(safe, options);
  const t0 = performance.now();
  try {
    log("Reading the audio file...");
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    let buffer;
    try { buffer = await ctx.decodeAudioData(await file.arrayBuffer()); }
    catch { throw new Error(decodeFailureNote(file.name)); }
    ctx.close?.();
    log(`Audio: ${buffer.duration.toFixed(1)} seconds.`);
    job = transcribe({
      buffer, model: options.model, lowMemory: options.lowMemory, libUrl,
      onProgress: (p) => { noteStage(safe, p); log(`${((performance.now() - t0) / 1000).toFixed(1)}s  ${p.message}${Number.isFinite(p.pct) ? " " + Math.round(p.pct) + "%" : ""}`); },
    });
    const out = await job.promise;
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    const detail = `${out.chunks.length} pieces in ${secs}s.`;
    endRun(safe, "finished", detail);
    log(`\nFINISHED. ${detail}\n\n${out.text}`);
  } catch (err) {
    endRun(safe, "failed", err?.message || String(err));
    log(`\nERROR: ${err?.message || err}`);
  } finally {
    $("start").disabled = false;
    job = null;
    $("last").textContent = describeLastRun(lastRun(safe));
  }
});
