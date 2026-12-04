// Notices when Auto-captions did not finish. A phone can close the page's
// process without any message (it ran out of memory), and the page then
// reloads blank. We leave a note in browser storage while transcribing and
// remove it when the run ends any normal way. If the note is still there on
// the next start, the run was cut off. No DOM; storage is passed in.

export const KEY = "prestige-studio/auto-captions-running";
export const STALE_MS = 60 * 60 * 1000; // an older note is not about the last run

/** Call when a run starts. */
export function markStart(storage, now = Date.now) {
  try { storage.setItem(KEY, String(now())); } catch { /* storage unavailable: no crash note */ }
}

/** Call when a run ends: finished, failed, cancelled or the dialog closed. */
export function markDone(storage) {
  try { storage.removeItem(KEY); } catch { /* nothing to remove */ }
}

/**
 * At start-up: was the last run cut off? Reads the note and removes it, so
 * the message shows once. Returns { ageSec } or null.
 */
export function takeInterrupted(storage, now = Date.now) {
  let raw = null;
  try {
    raw = storage.getItem(KEY);
    if (raw !== null) storage.removeItem(KEY);
  } catch { return null; }
  if (raw === null) return null;
  const started = Number(raw);
  const age = now() - started;
  if (!Number.isFinite(started) || age < 0 || age > STALE_MS) return null;
  return { ageSec: Math.round(age / 1000) };
}

export const INTERRUPTED_MESSAGE =
  "Auto-captions did not finish last time. If the page went blank on its own, the device most likely ran out of memory. " +
  "Your cue sheet and voiceover are back. Try Auto-captions on a computer, or with a shorter recording.";
