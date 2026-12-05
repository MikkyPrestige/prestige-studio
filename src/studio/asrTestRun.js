// Notes for the Auto-captions test page (asr-test.html). The page writes down
// how far a run got, so that if the browser kills the page we can still say
// at which step it died. No DOM; storage is passed in.

export const KEY = "prestige-studio/asr-test-run";

/** Start a record for a run. */
export function startRun(storage, options, now = Date.now) {
  write(storage, { state: "running", options, stage: "start", pct: null, message: "Starting", at: now() });
}

/** Update the step a run has reached. */
export function noteStage(storage, { stage, pct, message }, now = Date.now) {
  const rec = read(storage);
  if (!rec || rec.state !== "running") return;
  write(storage, { ...rec, stage, pct: Number.isFinite(pct) ? Math.round(pct) : null, message: message || rec.message, at: now() });
}

/** Mark the run as ended in some normal way ("finished" or "failed"). */
export function endRun(storage, state, detail = "", now = Date.now) {
  const rec = read(storage);
  if (!rec) return;
  write(storage, { ...rec, state, detail, at: now() });
}

/** The record of the last run, or null. */
export function lastRun(storage) {
  return read(storage);
}

/**
 * One plain sentence about the last run, for the top of the page.
 * A run that is still marked "running" when the page loads was cut off.
 */
export function describeLastRun(rec) {
  if (!rec) return "No earlier run on this device.";
  const where = rec.message ? `"${rec.message}"${rec.pct !== null && rec.pct !== undefined ? ` (${rec.pct}%)` : ""}` : rec.stage;
  const opts = rec.options ? ` Settings: ${rec.options.lowMemory ? "low-memory on" : "low-memory off"}, ${rec.options.model} model, library ${rec.options.lib}.` : "";
  if (rec.state === "running") return `The last run was CUT OFF: the page was closed by the browser while it was at ${where}.${opts}`;
  if (rec.state === "finished") return `The last run finished.${rec.detail ? " " + rec.detail : ""}${opts}`;
  if (rec.state === "failed") return `The last run stopped with an error: ${rec.detail || "unknown"}. It was at ${where}.${opts}`;
  return "No earlier run on this device.";
}

/** Plain wording for a failed decode: the file type, not the speech code, is the likely cause. */
export function decodeFailureNote(fileName = "") {
  const video = /\.(mov|mp4|m4v|webm)$/i.test(fileName);
  return video
    ? "This browser could not read the sound inside that video file. That is a file problem, not the speech test. Try an audio file instead (.mp3, .m4a or .wav)."
    : "This browser could not read that audio file. Try a .mp3, .m4a or .wav file.";
}

function read(storage) {
  try { const raw = storage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function write(storage, rec) {
  try { storage.setItem(KEY, JSON.stringify(rec)); } catch { /* storage unavailable */ }
}
