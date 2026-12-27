// Pure helpers for exporting several saved sheets in one go.

export const MAX_BATCH = 25;
import { fileSuffix } from "./exportSize.js";

export const SUFFIX = fileSuffix(false);

const slug = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "clip";

/** One distinct file name per name, in order (sized by the matching entry of `formats`): "a-1080x1920.mp4", "a-2-1080x1920.mp4" (or "...-small.mp4" for smaller files). */
export function fileNames(names, smaller = false, formats = []) {
  // `smaller` is one switch for all, or a function of the format.
  const used = new Set();
  return names.map((n, index) => {
    const suffix = fileSuffix(typeof smaller === "function" ? smaller(formats[index]) : smaller, formats[index]);
    const base = slug(n);
    let candidate = `${base}${suffix}`;
    for (let i = 2; used.has(candidate); i++) candidate = `${base}-${i}${suffix}`;
    used.add(candidate);
    return candidate;
  });
}

export function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return "?";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** "2 of 5 · Name": what the progress line says. */
export const progressLabel = (index, total, name) => `${index + 1} of ${total} · ${name}`;

/**
 * Runs `exportOne(item, hooks)` for each item in order. A failure is recorded
 * and the run continues; an abort stops everything (the item in progress is
 * recorded as cancelled, later ones as not started).
 * @param {object[]} items  { id, name, sheet }
 * @param {(item: object, hooks: {onProgress: (p:number)=>void}) => Promise<Blob>} exportOne
 * @param {{ signal?: AbortSignal, onItem?: (i:number, state:string, extra?:any) => void }} [o]
 * @returns {Promise<{ id, name, status: "done"|"failed"|"cancelled"|"skipped", blob?: Blob, error?: string }[]>}
 */
export async function runBatch(items, exportOne, { signal, onItem = () => {}, onProgress = () => {} } = {}) {
  const results = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (signal?.aborted) {
      results.push({ id: item.id, name: item.name, status: "skipped" });
      onItem(i, "skipped");
      continue;
    }
    onItem(i, "running");
    try {
      const blob = await exportOne(item, { onProgress: (p) => onProgress(i, p) });
      results.push({ id: item.id, name: item.name, status: "done", blob });
      onItem(i, "done", blob);
    } catch (err) {
      if (err?.name === "AbortError" || signal?.aborted) {
        results.push({ id: item.id, name: item.name, status: "cancelled" });
        onItem(i, "cancelled");
      } else {
        results.push({ id: item.id, name: item.name, status: "failed", error: String(err?.message || err) });
        onItem(i, "failed", err);
      }
    }
  }
  return results;
}
