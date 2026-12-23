// Hand-off between the studio and the Auto-captions page (captions.html).
// On phones the studio page is too heavy to keep open while the speech model
// runs (the browser closes it), so the listening happens on a plain page and
// the result is brought back here. The job (what to run) goes through browser
// storage and the result comes back through the key-value store. No DOM:
// both stores are passed in so every case can be tested.

import { DEFAULT_LANGUAGE, isLanguage } from "./languages.js";

export const JOB_KEY = "prestige-studio/captions-job";
export const RESULT_KEY = "captions-result";
export const JOB_MAX_AGE_MS = 10 * 60 * 1000; // a job nobody picked up is not for a later visit
export const RESULT_MAX_AGE_MS = 60 * 60 * 1000;

/** Leave a job for the captions page. Resolves false when storage refuses it. */
export function queueJob(storage, { model, language = DEFAULT_LANGUAGE, lowMemory = false, libUrl = "" }, now = Date.now) {
  if (typeof model !== "string" || !model) return false;
  try {
    storage.setItem(JOB_KEY, JSON.stringify({ model, language: isLanguage(language) ? language : DEFAULT_LANGUAGE, lowMemory: !!lowMemory, libUrl: String(libUrl || ""), at: now() }));
    return true;
  } catch { return false; }
}

/** Take the waiting job (and remove it, so a reload never runs it twice). */
export function takeJob(storage, now = Date.now) {
  let raw = null;
  try {
    raw = storage.getItem(JOB_KEY);
    if (raw !== null) storage.removeItem(JOB_KEY);
  } catch { return null; }
  if (raw === null) return null;
  let job;
  try { job = JSON.parse(raw); } catch { return null; }
  if (!job || typeof job !== "object" || typeof job.model !== "string" || !job.model) return null;
  const age = now() - Number(job.at);
  if (!Number.isFinite(age) || age < 0 || age > JOB_MAX_AGE_MS) return null;
  return { model: job.model, language: isLanguage(job.language) ? job.language : DEFAULT_LANGUAGE, lowMemory: job.lowMemory === true, libUrl: typeof job.libUrl === "string" ? job.libUrl : "" };
}

/** Store what the run came to: { ok: true, output } or { ok: false, message }. */
export async function saveResult(kv, outcome, now = Date.now) {
  const rec = outcome?.ok
    ? { ok: true, output: { text: String(outcome.output?.text ?? ""), chunks: Array.isArray(outcome.output?.chunks) ? outcome.output.chunks : [] }, at: now() }
    : { ok: false, message: String(outcome?.message || "Auto-captions did not finish."), at: now() };
  try { await kv.set(RESULT_KEY, rec); return true; } catch { return false; }
}

/** Take the stored result (and remove it), or null when there is none or it is old. */
export async function takeResult(kv, now = Date.now) {
  let rec;
  try {
    rec = await kv.get(RESULT_KEY);
    if (rec !== undefined && rec !== null) await kv.del(RESULT_KEY);
  } catch { return null; }
  if (!rec || typeof rec !== "object") return null;
  const age = now() - Number(rec.at);
  if (!Number.isFinite(age) || age < 0 || age > RESULT_MAX_AGE_MS) return null;
  if (rec.ok === true && rec.output && typeof rec.output.text === "string" && Array.isArray(rec.output.chunks)) {
    return { ok: true, output: { text: rec.output.text, chunks: rec.output.chunks } };
  }
  if (rec.ok === false && typeof rec.message === "string") return { ok: false, message: rec.message };
  return null;
}
