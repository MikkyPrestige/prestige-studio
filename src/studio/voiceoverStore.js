// Keeps the loaded voiceover in the browser, so it is still there after the
// page reloads (a closed tab, or a phone that dropped the page to free memory).
// It stays on this device. The key-value store is passed in, so this logic can
// be tested without a browser; idbKv() is the real one.

export const MAX_BYTES = 40 * 1024 * 1024; // bigger files are not kept
const KEY = "voiceover";

export function createVoiceoverStore(kv, { maxBytes = MAX_BYTES } = {}) {
  return {
    /** Remembers the file. Resolves false when it is too big or could not be stored. */
    async save(file) {
      if (!file || !(file.size > 0) || file.size > maxBytes) return false;
      try {
        await kv.set(KEY, { name: String(file.name || "voiceover"), type: file.type || "", lastModified: file.lastModified || 0, blob: file });
        return true;
      } catch { return false; }
    },
    /** The remembered file, or null. */
    async load() {
      try {
        const rec = await kv.get(KEY);
        if (!rec || !rec.blob || !(rec.blob.size > 0)) return null;
        return new File([rec.blob], rec.name || "voiceover", { type: rec.type || rec.blob.type || "", lastModified: rec.lastModified || 0 });
      } catch { return null; }
    },
    async clear() {
      try { await kv.del(KEY); } catch { /* nothing to clear */ }
    },
  };
}

/** A tiny key-value store on IndexedDB. */
export function idbKv(dbName = "prestige-studio", storeName = "kv", idb = globalThis.indexedDB) {
  const open = () => new Promise((resolve, reject) => {
    if (!idb) return reject(new Error("IndexedDB is not available"));
    const req = idb.open(dbName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(storeName);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const run = async (mode, fn) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const req = fn(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("aborted"));
      });
    } finally { db.close(); }
  };
  return {
    get: (k) => run("readonly", (s) => s.get(k)),
    set: (k, v) => run("readwrite", (s) => s.put(v, k)),
    del: (k) => run("readwrite", (s) => s.delete(k)),
  };
}
