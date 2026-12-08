// Changing one field of the sheet or of one cue, as a safe edit of the editor's
// JSON. No DOM. Same rules as cueOps.js: the text must still match what the
// timeline shows, and a change that would leave the sheet with an error is
// refused (nothing half-written).
//
// Every function returns { text, message } (plus `unchanged: true` when the
// field already had that value), or { error }.

import { ACTION_REGISTRY } from "./actions.js";
import { PARAM_LIMITS } from "./rigs/limits.js";
import { CAPTION_STYLES, captionText, captionWords, readWordStarts } from "./captions.js";
import { inSync, insertKey } from "./cueOps.js";
import { MAX_BADGE_TEXT, paramSpecs } from "./paramSpecs.js";
import { formatProblem, validateCueSheet } from "./validate.js";

export const MAX_TITLE = 80;
export const MAX_CAPTION = 400;
export const DURATION_RANGE = [1, 600]; // seconds, for the clip length field

const EPS = 1e-6;
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const OUT_OF_SYNC = "Could not change the sheet. The editor text no longer matches the timeline. Apply it first.";
const NOT_JSON = "The editor text is not valid JSON. Fix it and press Apply Cue Sheet first.";

function parse(text) {
  try {
    const parsed = JSON.parse(text);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// Validates the result and packages it. A change that leaves the text as it was is reported as unchanged.
function finish(parsed, before, message) {
  const next = JSON.stringify(parsed, null, 2);
  const check = validateCueSheet(next);
  if (!check.ok) {
    return { error: `That change would leave the sheet with an error, so nothing was changed. ${formatProblem(check.errors[0])}` };
  }
  return { text: next, message, unchanged: next === before };
}

/** "#abc" and "#ABCDEF" become "#AABBCC" and "#ABCDEF". Null if it is not a hex colour. */
export function normalizeHex(value) {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!HEX.test(v)) return null;
  const six = v.length === 4 ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}` : v;
  return six.toUpperCase();
}

/**
 * Sets one sheet-level field: title, accent, duration or captionStyle.
 * An empty title and the "box" caption style remove their key, which is how
 * the sheet says "use the default".
 */
export function applySheetField(text, field, value) {
  let parsed = parse(text);
  if (!parsed) return { error: NOT_JSON };
  let message;

  if (field === "title") {
    if (typeof value !== "string") return { error: "The title must be text." };
    const title = value.trim().replace(/\s+/g, " ");
    if (title.length > MAX_TITLE) return { error: `The title can be at most ${MAX_TITLE} characters.` };
    if (title === "") {
      delete parsed.title;
      message = "Title cleared. The default title is used.";
    } else {
      parsed.title = title;
      message = `Title is now "${title}".`;
    }
  } else if (field === "accent") {
    const hex = normalizeHex(value);
    if (!hex) return { error: 'Use a hex colour such as "#FF2975".' };
    parsed.accent = hex;
    message = `Accent colour is now ${hex}.`;
  } else if (field === "duration") {
    const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
    if (typeof n !== "number" || !Number.isFinite(n)) return { error: "Clip length must be a number of seconds." };
    const [lo, hi] = DURATION_RANGE;
    if (n < lo || n > hi) return { error: `Clip length must be between ${lo} and ${hi} seconds.` };
    const seconds = Math.round(n * 100) / 100;
    if (parsed.duration === undefined) parsed = insertKey(parsed, "cues", "duration", seconds); // sits with the other settings, before the cues
    else parsed.duration = seconds;
    const late = Array.isArray(parsed.cues) ? parsed.cues.filter((c) => isObject(c) && Number(c.start) >= seconds - EPS).length : 0;
    message = `Clip length is now ${seconds}s.${late ? ` ${late === 1 ? "One cue starts" : `${late} cues start`} after the end, so ${late === 1 ? "it" : "they"} will not play.` : ""}`;
  } else if (field === "captionStyle") {
    if (!CAPTION_STYLES.includes(value)) return { error: `Caption style must be one of: ${CAPTION_STYLES.join(", ")}.` };
    if (value === "box") {
      delete parsed.captionStyle;
      message = "Caption style: box.";
    } else {
      parsed.captionStyle = value;
      message = "Caption style: lyric, big outlined text with no box.";
    }
  } else {
    return { error: "That field cannot be changed here." };
  }
  return finish(parsed, text, message);
}

// The param keys a rig reads: the shared ones, its own, and the badge labels on LUKSO rigs.
function acceptedParamKeys(entry) {
  return new Set([
    ...Object.keys(PARAM_LIMITS),
    ...(entry.keys || []),
    ...(entry.category === "lukso" ? ["label", "labels"] : []),
  ]);
}

/**
 * Sets one field of one cue: action or caption.
 * Changing the action drops the params the new rig would ignore (the shared
 * speed, scale, intensity, react and transition always stay) and says which.
 * @param {object[]} snapshot  the cues the screen is showing
 */
export function applyCueField(text, snapshot, index, field, value) {
  const parsed = parse(text);
  if (!parsed) return { error: NOT_JSON };
  if (!inSync(parsed, snapshot)) return { error: OUT_OF_SYNC };
  const cue = parsed.cues[index];
  if (!Number.isInteger(index) || !cue) return { error: OUT_OF_SYNC };
  const n = index + 1;
  let message;

  if (field === "action") {
    if (typeof value !== "string" || !Object.hasOwn(ACTION_REGISTRY, value)) return { error: "Choose one of the listed rigs." };
    const was = cue.action;
    cue.action = value;
    const dropped = [];
    if (isObject(cue.params)) {
      const keep = acceptedParamKeys(ACTION_REGISTRY[value]);
      for (const key of Object.keys(cue.params)) {
        if (!keep.has(key)) { dropped.push(key); delete cue.params[key]; }
      }
    }
    message = was === value
      ? `Cue ${n} already uses ${value}.`
      : `Cue ${n} is now ${value}.${dropped.length ? ` Removed settings it does not use: ${dropped.join(", ")}.` : ""} Undo replace brings the old one back.`;
  } else if (field === "caption") {
    if (typeof value !== "string") return { error: "The caption must be text." };
    const caption = value.trim();
    if (caption.length > MAX_CAPTION) return { error: `A caption can be at most ${MAX_CAPTION} characters.` };
    if (caption === "") {
      delete cue.caption;
      message = `Cue ${n} has no caption now.`;
    } else {
      cue.caption = caption;
      message = `Cue ${n} caption updated.`;
    }
    // Word timing belongs to the old words. Keep it, but say so when it no longer fits.
    if (cue.wordStarts !== undefined) {
      const times = readWordStarts(cue.wordStarts);
      const words = captionWords(captionText({ caption })).length;
      if (!times || times.length !== words) message += " Its word timing no longer matches the words, so they are not highlighted until Auto-captions runs again.";
    }
  } else {
    return { error: "That field cannot be changed here." };
  }
  return finish(parsed, text, message);
}

const tidy = (v) => v.trim().replace(/\s+/g, " ");

/**
 * Sets one setting of one cue (a key of its `params`), or puts it back to the
 * default when `value` is null. Which keys a cue accepts, and their ranges and
 * choices, come from paramSpecs. Out-of-range values are refused, not clamped.
 * An empty text, or a list of badge texts that are all empty, removes the key.
 * @param {object[]} snapshot  the cues the screen is showing
 */
export function applyCueParam(text, snapshot, index, key, value) {
  const parsed = parse(text);
  if (!parsed) return { error: NOT_JSON };
  if (!inSync(parsed, snapshot)) return { error: OUT_OF_SYNC };
  const cue = parsed.cues[index];
  if (!Number.isInteger(index) || !cue) return { error: OUT_OF_SYNC };
  const field = paramSpecs(cue.action)?.fields.find((f) => f.key === key);
  if (!field) return { error: `${cue.action} does not use "${key}".` };
  const n = index + 1;

  let next; // undefined means "take the key out"
  let shown = "";
  if (value !== null && value !== undefined) {
    if (field.kind === "number" || field.kind === "int") {
      const num = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      if (typeof num !== "number" || !Number.isFinite(num)) return { error: `${field.label} must be a number.` };
      if (num < field.min || num > field.max) return { error: `${field.label} must be between ${field.min} and ${field.max}.` };
      if (field.kind === "int" && !Number.isInteger(num)) return { error: `${field.label} must be a whole number.` };
      next = field.kind === "int" ? num : Math.round(num * 100) / 100;
      shown = String(next);
    } else if (field.kind === "choice") {
      if (!field.choices.includes(value)) return { error: `${field.label} must be one of: ${field.choices.join(", ")}.` };
      next = value;
      shown = value;
    } else if (field.kind === "text") {
      if (typeof value !== "string") return { error: `${field.label} must be text.` };
      const t = tidy(value);
      if (t.length > MAX_BADGE_TEXT) return { error: `${field.label} can be at most ${MAX_BADGE_TEXT} characters.` };
      if (t !== "") { next = t; shown = `"${t}"`; }
    } else if (field.kind === "texts") {
      if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) return { error: `${field.label} must be a list of text.` };
      if (value.length > field.slots.length) return { error: `This rig has only ${field.slots.length} other badge${field.slots.length === 1 ? "" : "s"}.` };
      const list = value.map(tidy);
      if (list.some((t) => t.length > MAX_BADGE_TEXT)) return { error: `A badge can be at most ${MAX_BADGE_TEXT} characters.` };
      while (list.length && list[list.length - 1] === "") list.pop(); // trailing blanks mean "default"
      if (list.length) { next = list; shown = list.map((t) => (t ? `"${t}"` : "default")).join(", "); }
    }
  }

  if (next === undefined) {
    if (isObject(cue.params)) delete cue.params[key];
    return finish(parsed, text, `Cue ${n}: ${field.label} is back to its default.`);
  }
  if (!isObject(cue.params)) cue.params = {};
  cue.params[key] = next;
  return finish(parsed, text, `Cue ${n}: ${field.label} set to ${shown}.`);
}
