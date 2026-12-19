// Saved cue sheets: a small library kept in browser storage, the autosaved
// draft, and the import/export file format.
//
// Nothing here touches the DOM or the real localStorage. The caller passes in a
// storage object (getItem / setItem / removeItem / key / length, which is what
// localStorage is), so every failure mode can be tested: quota errors, blocked
// storage, corrupt entries. Functions return { ok, ... } and never throw.

import { describeJsonError, formatProblem, validateCueSheet } from "./validate.js";
import { TABS, resolveTab } from "./templateList.js";

export const FORMAT = "prestige-studio";
export const FORMAT_VERSION = 1;

export const MAX_NAME = 60;
export const MAX_TEXT = 200_000; // one sheet, in characters
export const MAX_IMPORT_FILE = 2_000_000;
export const MAX_IMPORT_SHEETS = 200;
export const MAX_RECOVERED = 5; // auto-kept copies of work that was replaced

const SHEET_PREFIX = "prestige-studio/sheet/";
const DRAFT_KEY = "prestige-studio/draft";
const HIDDEN_KEY = "prestige-studio/hidden-templates";
const TEMPLATES_TAB_KEY = "prestige-studio/templates-tab";

const fail = (error) => ({ ok: false, error });
const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// ---- small pure helpers ----------------------------------------------------

/** Trims, collapses whitespace and limits length. Returns null if nothing is left. */
export function cleanName(name) {
  if (typeof name !== "string") return null;
  const s = name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME).trim();
  return s || null;
}

/** `base`, or `base (2)`, `base (3)`... not clashing (case-insensitively) with `taken`. */
export function uniqueName(base, taken) {
  const used = new Set([...taken].map((n) => n.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = base.slice(0, MAX_NAME - suffix.length).trimEnd() + suffix;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", or the date for anything older. */
export function formatAgo(now, then) {
  const sec = Math.max(0, Math.round((now - then) / 1000));
  if (sec < 45) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(then).toISOString().slice(0, 10);
}

/** A safe file name stem: "My sheet!" -> "my-sheet". */
export function fileSlug(name) {
  const s = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return s || "sheet";
}

/** Title, length and cue count of a sheet's text, plus how many errors it has. */
export function summarizeText(text) {
  const info = { title: null, duration: null, cueCount: null, errors: 0 };
  try {
    const parsed = JSON.parse(text);
    if (isPlainObject(parsed)) {
      if (typeof parsed.title === "string") info.title = parsed.title;
      if (typeof parsed.duration === "number") info.duration = parsed.duration;
      if (Array.isArray(parsed.cues)) info.cueCount = parsed.cues.length;
    }
  } catch {
    // Not JSON (a work in progress): leave the fields empty.
  }
  info.errors = validateCueSheet(text).errors.length;
  return info;
}

/**
 * The cues of a sheet's text as [{ action, length }] for a small preview strip.
 * Reads defensively: a saved sheet may be half-finished, so anything that is not
 * a cue with a name and a positive length is left out. Never throws.
 */
export function previewCues(text, max = 40) {
  try {
    const parsed = JSON.parse(text);
    if (!isPlainObject(parsed) || !Array.isArray(parsed.cues)) return [];
    const out = [];
    for (const c of parsed.cues) {
      if (!isPlainObject(c) || typeof c.action !== "string") continue;
      const length = Number(c.end) - Number(c.start);
      if (!Number.isFinite(length) || length <= 0) continue;
      out.push({ action: c.action, length });
      if (out.length >= max) break;
    }
    return out;
  } catch {
    return [];
  }
}

function defaultMakeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** A storage that lives only in memory, for when the browser's is unavailable. */
export function createMemoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

/**
 * The browser's localStorage if it really works (it can be missing, blocked or
 * full), otherwise a memory storage. `persistent` says which one you got.
 */
export function pickStorage(candidate) {
  try {
    const probe = "prestige-studio/probe";
    candidate.setItem(probe, "1");
    candidate.removeItem(probe);
    return { storage: candidate, persistent: true };
  } catch {
    return { storage: createMemoryStorage(), persistent: false };
  }
}

// ---- import / export -------------------------------------------------------

/**
 * Builds a file containing the given records ({ name, text }). Sheets whose
 * text is valid JSON are embedded as objects so the file is readable; anything
 * else is kept as text so nothing is lost.
 */
export function buildExport(records, { now = Date.now } = {}) {
  const sheets = records.map(({ name, text, template }) => {
    const flag = template === true ? { template: true } : {};
    try {
      const parsed = JSON.parse(text);
      if (isPlainObject(parsed)) return { name, ...flag, sheet: parsed };
    } catch {
      // fall through: keep the raw text
    }
    return { name, ...flag, text };
  });
  const body = {
    format: FORMAT,
    version: FORMAT_VERSION,
    exportedAt: new Date(now()).toISOString(),
    sheets,
  };
  const single = records.length === 1;
  return {
    fileName: single ? `${fileSlug(records[0].name)}.cuesheet.json` : "prestige-studio-sheets.json",
    mime: "application/json",
    text: JSON.stringify(body, null, 2),
  };
}

/**
 * Reads an exported file, or a bare cue sheet (an object with a "cues" list),
 * into [{ name, text, template }]. Anything that is JSON and shaped like a sheet is
 * accepted, even with validation errors: the editor shows what to fix, and
 * refusing would lose the person's work.
 * @returns {{ ok: true, sheets: {name:string,text:string,template:boolean}[], skipped: {name:string,reason:string}[] } | { ok: false, error: string }}
 */
export function parseImport(text, { fileName = "" } = {}) {
  if (typeof text !== "string") return fail("That file could not be read.");
  if (text.length > MAX_IMPORT_FILE) return fail("That file is too large to be a cue sheet.");

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return fail(`That file is not valid JSON: ${describeJsonError(err, text)}`);
  }
  if (!isPlainObject(data)) return fail("That file is not a Prestige Studio cue sheet.");

  const stem = String(fileName).replace(/\.cuesheet\.json$|\.json$/i, "");
  const skipped = [];
  const sheets = [];

  const take = (rawName, sheetValue, index, template = false) => {
    const label = cleanName(rawName) || `Imported sheet ${index + 1}`;
    if (!isPlainObject(sheetValue) || !Array.isArray(sheetValue.cues)) {
      skipped.push({ name: label, reason: 'it has no "cues" list' });
      return;
    }
    const body = JSON.stringify(sheetValue, null, 2);
    if (body.length > MAX_TEXT) {
      skipped.push({ name: label, reason: "it is too large" });
      return;
    }
    sheets.push({ name: label, text: body, template });
  };

  if (data.format === FORMAT) {
    if (typeof data.version !== "number" || data.version > FORMAT_VERSION) {
      return fail("That file was made by a newer version of Prestige Studio.");
    }
    if (!Array.isArray(data.sheets) || data.sheets.length === 0) {
      return fail("That file does not contain any sheets.");
    }
    if (data.sheets.length > MAX_IMPORT_SHEETS) {
      return fail(`That file has more than ${MAX_IMPORT_SHEETS} sheets.`);
    }
    data.sheets.forEach((item, i) => {
      if (!isPlainObject(item)) {
        skipped.push({ name: `Imported sheet ${i + 1}`, reason: "it is not a sheet" });
      } else if (typeof item.text === "string" && item.sheet === undefined) {
        // A sheet that was saved while it was not valid JSON.
        let parsed = null;
        try { parsed = JSON.parse(item.text); } catch { /* reported below */ }
        take(item.name, parsed, i, item.template === true);
      } else {
        take(item.name, item.sheet, i, item.template === true);
      }
    });
  } else if (Array.isArray(data.cues)) {
    take(cleanName(data.title) || cleanName(stem), data, 0);
  } else {
    return fail("That file is not a Prestige Studio cue sheet.");
  }

  if (sheets.length === 0) {
    const why = skipped[0] ? ` (${skipped[0].name}: ${skipped[0].reason})` : "";
    return fail(`Nothing in that file can be used as a cue sheet${why}.`);
  }
  return { ok: true, sheets, skipped };
}

// ---- the library -----------------------------------------------------------

/**
 * @param {Storage-like} storage
 * @param {{ now?: () => number, makeId?: () => string }} [opts]
 */
export function createLibrary(storage, { now = Date.now, makeId = defaultMakeId } = {}) {
  const keyOf = (id) => SHEET_PREFIX + id;

  function readRecord(key) {
    try {
      const raw = storage.getItem(key);
      if (raw === null || raw === undefined) return null;
      const rec = JSON.parse(raw);
      const id = key.slice(SHEET_PREFIX.length);
      if (!isPlainObject(rec) || rec.v !== 1 || rec.id !== id) return null;
      if (typeof rec.name !== "string" || typeof rec.text !== "string") return null;
      return {
        id,
        name: rec.name,
        text: rec.text,
        createdAt: Number(rec.createdAt) || 0,
        updatedAt: Number(rec.updatedAt) || 0,
        recovered: rec.recovered === true,
        template: rec.template === true && rec.recovered !== true,
      };
    } catch {
      return null;
    }
  }

  function writeRecord(rec) {
    storage.setItem(
      keyOf(rec.id),
      JSON.stringify({
        v: 1,
        id: rec.id,
        name: rec.name,
        text: rec.text,
        createdAt: rec.createdAt,
        updatedAt: rec.updatedAt,
        ...(rec.recovered ? { recovered: true } : {}),
        ...(rec.template ? { template: true } : {}),
      }),
    );
  }

  function sheetKeys() {
    const keys = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (typeof k === "string" && k.startsWith(SHEET_PREFIX)) keys.push(k);
    }
    return keys;
  }

  const allRecords = () => sheetKeys().map(readRecord).filter(Boolean);
  const takenNames = (exceptId = null) =>
    allRecords().filter((r) => r.id !== exceptId).map((r) => r.name);
  const storageError = () => fail("Could not save: the browser's storage is full or blocked. Use Export to keep a copy.");

  function checkText(text) {
    if (typeof text !== "string") return fail("There is nothing to save.");
    if (text.length > MAX_TEXT) return fail("That sheet is too large to save.");
    return null;
  }

  const api = {
    /** All saved sheets, newest first, with a short summary of each. */
    list() {
      try {
        const sheets = [];
        let skipped = 0;
        for (const key of sheetKeys()) {
          const rec = readRecord(key);
          if (!rec) { skipped++; continue; }
          sheets.push({
            id: rec.id,
            name: rec.name,
            createdAt: rec.createdAt,
            updatedAt: rec.updatedAt,
            recovered: rec.recovered,
            template: rec.template,
            ...summarizeText(rec.text),
          });
        }
        sheets.sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));
        return { ok: true, sheets, skipped };
      } catch {
        return { ok: false, sheets: [], skipped: 0, error: "The browser's storage could not be read." };
      }
    },

    get(id) {
      try {
        const rec = readRecord(keyOf(id));
        return rec ? { ok: true, sheet: rec } : fail("That sheet no longer exists.");
      } catch {
        return fail("The browser's storage could not be read.");
      }
    },

    /**
     * Saves a sheet. With an `id` of an existing sheet it is overwritten (and
     * a name clash with another sheet is an error); otherwise a new sheet is
     * created, with " (2)" etc. added to the name if it is taken.
     * `template` true or false sets whether the sheet is listed under Templates;
     * left out, an overwrite keeps what the sheet had and a new sheet is not one.
     */
    save({ id = null, name, text, template }) {
      const clean = cleanName(name);
      if (!clean) return fail("Give the sheet a name.");
      const bad = checkText(text);
      if (bad) return bad;
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch (err) {
        return fail(`Not saved: the sheet is not valid JSON (${describeJsonError(err, text)}).`);
      }
      if (!isPlainObject(parsed)) return fail('Not saved: a cue sheet is a JSON object with a "cues" list.');

      try {
        const existing = id ? readRecord(keyOf(id)) : null;
        const others = takenNames(existing ? existing.id : null);
        if (existing && others.some((n) => n.toLowerCase() === clean.toLowerCase())) {
          return fail(`A sheet named "${clean}" already exists.`);
        }
        const t = now();
        const rec = {
          id: existing ? existing.id : makeId(),
          name: existing ? clean : uniqueName(clean, others),
          text,
          createdAt: existing ? existing.createdAt : t,
          updatedAt: t,
          recovered: false,
          template: typeof template === "boolean" ? template : existing ? existing.template : false,
        };
        writeRecord(rec);
        return { ok: true, id: rec.id, name: rec.name, created: !existing, template: rec.template };
      } catch {
        return storageError();
      }
    },

    rename(id, name) {
      const clean = cleanName(name);
      if (!clean) return fail("Give the sheet a name.");
      try {
        const rec = readRecord(keyOf(id));
        if (!rec) return fail("That sheet no longer exists.");
        if (takenNames(id).some((n) => n.toLowerCase() === clean.toLowerCase())) {
          return fail(`A sheet named "${clean}" already exists.`);
        }
        writeRecord({ ...rec, name: clean, updatedAt: now(), recovered: false });
        return { ok: true, id, name: clean };
      } catch {
        return storageError();
      }
    },

    duplicate(id) {
      try {
        const rec = readRecord(keyOf(id));
        if (!rec) return fail("That sheet no longer exists.");
        const t = now();
        const copy = {
          id: makeId(),
          name: uniqueName(cleanName(`${rec.name} copy`) || "Copy", takenNames()),
          text: rec.text,
          createdAt: t,
          updatedAt: t,
          recovered: false,
          template: false, // a copy is a sheet to work on, not a second entry under Templates
        };
        writeRecord(copy);
        return { ok: true, id: copy.id, name: copy.name };
      } catch {
        return storageError();
      }
    },

    /** Lists a saved sheet under Templates (or takes it off). The sheet itself is not changed. */
    setTemplate(id, flag) {
      try {
        const rec = readRecord(keyOf(id));
        if (!rec) return fail("That sheet no longer exists.");
        if (rec.recovered) return fail("A recovered copy cannot be a template. Open it and save it under a name first.");
        writeRecord({ ...rec, template: flag === true });
        return { ok: true, id, name: rec.name, template: flag === true };
      } catch {
        return storageError();
      }
    },

    /** The sheets listed under Templates, by name, with their text. */
    templates() {
      try {
        const templates = allRecords()
          .filter((r) => r.template && !r.recovered)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((r) => ({ id: r.id, name: r.name, text: r.text, ...summarizeText(r.text) }));
        return { ok: true, templates };
      } catch {
        return { ok: false, templates: [], error: "The browser's storage could not be read." };
      }
    },

    remove(id) {
      try {
        const existed = readRecord(keyOf(id)) !== null;
        storage.removeItem(keyOf(id));
        return { ok: true, existed };
      } catch {
        return fail("Could not delete: the browser's storage is blocked.");
      }
    },

    /**
     * Keeps a copy of work that is about to be replaced, so nothing is lost
     * silently. Only the newest MAX_RECOVERED are kept. The text may be
     * invalid JSON (a work in progress); it is kept as is.
     */
    stashRecovered({ name, text }) {
      const bad = checkText(text);
      if (bad) return bad;
      try {
        const t = now();
        const base = cleanName(`Recovered: ${cleanName(name) || "Untitled"}`) || "Recovered";
        const rec = {
          id: makeId(),
          name: uniqueName(base, takenNames()),
          text,
          createdAt: t,
          updatedAt: t,
          recovered: true,
        };
        writeRecord(rec);
        const old = allRecords()
          .filter((r) => r.recovered)
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(MAX_RECOVERED);
        for (const r of old) storage.removeItem(keyOf(r.id));
        return { ok: true, id: rec.id, name: rec.name };
      } catch {
        return storageError();
      }
    },

    /** Ids of built-in templates the user has hidden from the Templates list. */
    hiddenTemplates() {
      try {
        const raw = storage.getItem(HIDDEN_KEY);
        if (!raw) return [];
        const list = JSON.parse(raw);
        return Array.isArray(list) ? [...new Set(list.filter((x) => typeof x === "string"))] : [];
      } catch {
        return [];
      }
    },

    /** Hides a built-in template from the list (or shows it again). The template itself is never changed. */
    setTemplateHidden(id, flag) {
      if (typeof id !== "string" || id.length === 0 || id.length > 80) return fail("That template does not exist.");
      try {
        const rest = api.hiddenTemplates().filter((x) => x !== id);
        const next = flag === true ? [...rest, id] : rest;
        if (next.length === 0) storage.removeItem(HIDDEN_KEY);
        else storage.setItem(HIDDEN_KEY, JSON.stringify(next));
        return { ok: true, id, hidden: flag === true };
      } catch {
        return storageError();
      }
    },

    /** The Templates dialog tab used last: "builtin" or "yours". Anything else, or no storage, is "builtin". */
    templatesTab() {
      try {
        return resolveTab(storage.getItem(TEMPLATES_TAB_KEY));
      } catch {
        return resolveTab(null);
      }
    },

    /** Remembers the tab. A tab that does not exist is refused. */
    setTemplatesTab(tab) {
      if (!TABS.includes(tab)) return fail("That tab does not exist.");
      try {
        storage.setItem(TEMPLATES_TAB_KEY, tab);
        return { ok: true, tab };
      } catch {
        return storageError();
      }
    },

    // ---- the autosaved draft: what is in the editor right now ----

    writeDraft({ text, sheetId = null, name = null }) {
      if (typeof text !== "string" || text.length > MAX_TEXT) return false;
      try {
        storage.setItem(
          DRAFT_KEY,
          JSON.stringify({ v: 1, text, sheetId, name: cleanName(name), savedAt: now() }),
        );
        return true;
      } catch {
        return false;
      }
    },

    readDraft() {
      try {
        const raw = storage.getItem(DRAFT_KEY);
        if (!raw) return null;
        const d = JSON.parse(raw);
        if (!isPlainObject(d) || d.v !== 1 || typeof d.text !== "string") return null;
        return {
          text: d.text,
          sheetId: typeof d.sheetId === "string" ? d.sheetId : null,
          name: cleanName(d.name),
          savedAt: Number(d.savedAt) || 0,
        };
      } catch {
        return null;
      }
    },

    clearDraft() {
      try { storage.removeItem(DRAFT_KEY); } catch { /* nothing to do */ }
    },

    // ---- files ----

    /** The file for one sheet (by id) or, with no id, every saved sheet. */
    exportFile(id = null) {
      try {
        const records = id === null ? allRecords().sort((a, b) => b.updatedAt - a.updatedAt) : [readRecord(keyOf(id))].filter(Boolean);
        if (records.length === 0) return fail(id === null ? "There are no saved sheets to export." : "That sheet no longer exists.");
        return { ok: true, ...buildExport(records, { now }) };
      } catch {
        return fail("The browser's storage could not be read.");
      }
    },

    /** Reads a file and saves everything usable in it as new sheets. */
    importFile(text, { fileName = "" } = {}) {
      const parsed = parseImport(text, { fileName });
      if (!parsed.ok) return parsed;
      const added = [];
      const skipped = [...parsed.skipped];
      for (const item of parsed.sheets) {
        const saved = api.save({ name: item.name, text: item.text, template: item.template === true });
        if (!saved.ok) {
          skipped.push({ name: item.name, reason: saved.error });
          if (/storage/.test(saved.error)) break; // no point trying the rest
        } else {
          added.push({ id: saved.id, name: saved.name });
        }
      }
      if (added.length === 0) return fail(skipped[0] ? `Nothing was imported: ${skipped[0].reason}` : "Nothing was imported.");
      return { ok: true, added, skipped };
    },
  };
  return api;
}

export { formatProblem };
