// Changing one field of the sheet or of one cue, as a safe edit of the editor's
// JSON. No DOM. Same rules as cueOps.js: the text must still match what the
// timeline shows, and a change that would leave the sheet with an error is
// refused (nothing half-written).
//
// Every function returns { text, message } (plus `unchanged: true` when the
// field already had that value), or { error }.

import { CAPTION_SIZE, FONT_IDS, fontOf } from "./fonts.js";
import { AUTO, SHEET_STYLE_IDS, STYLE_IDS, TRANSITION_STYLES } from "./transitions.js";
import { VERTICAL, WIDE } from "./format.js";
import { ACTION_REGISTRY } from "./actions.js";
import { PARAM_LIMITS } from "./rigs/limits.js";
import { CAPTION_STYLES, CAPTION_Y_PERCENT, captionText, captionWords, readWordStarts } from "./captions.js";
import { spreadWordStarts } from "./transcript.js";
import { BACKGROUNDS, BACKGROUND_CHOICES, DEFAULT_BACKGROUND, isPalette } from "./background.js";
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
 * Sets one sheet-level field: title, accent, duration, captionStyle, background, logo, brand or format.
 * An empty title, the "box" caption style, the "void" background, a shown logo and a shown tag remove their key,
 * which is how the sheet says "use the default".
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
  } else if (field === "background") {
    if (!BACKGROUNDS.includes(value)) return { error: `Background must be one of: ${BACKGROUNDS.join(", ")}.` };
    // picking a background sets the whole video, so cues lose their own
    if (Array.isArray(parsed.cues) && parsed.cues.some((c) => c?.background !== undefined)) {
      parsed = { ...parsed, cues: parsed.cues.map((c) => {
        if (c?.background === undefined) return c;
        const { background, ...rest } = c;
        return rest;
      }) };
    }
    if (value === DEFAULT_BACKGROUND) {
      delete parsed.background;
      message = "Background: dark, the original near-black.";
    } else {
      if (parsed.background === undefined) parsed = insertKey(parsed, "cues", "background", value); // sits with the other settings, before the cues
      else parsed.background = value;
      const pick = BACKGROUND_CHOICES.find((c) => c.id === value);
      message = value === "lift"
        ? "Background: lift, a soft spotlight in the accent colour."
        : value === "bright"
          ? "Background: bright, a stronger spotlight in the accent colour."
          : isPalette(value)
            ? `Background: ${pick.label}, ${pick.hint.charAt(0).toLowerCase()}${pick.hint.slice(1)}.`
            : `Background: ${value}.`;
    }
  } else if (field === "transitionStyle") {
    if (!SHEET_STYLE_IDS.includes(value)) return { error: "Choose one of the listed transitions." };
    if (value === "fade") {
      delete parsed.transitionStyle;
      message = "Transition: crossfade.";
    } else {
      if (parsed.transitionStyle === undefined) parsed = insertKey(parsed, "cues", "transitionStyle", value);
      else parsed.transitionStyle = value;
      message = `Transition: ${[...TRANSITION_STYLES, AUTO].find((s) => s.id === value).label.toLowerCase()}.`;
    }
  } else if (field === "transition") {
    const L = PARAM_LIMITS.transition;
    if (value === null) {
      delete parsed.transition;
      message = "Transition length: back to the default.";
    } else {
      const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      if (typeof n !== "number" || !Number.isFinite(n)) return { error: "Transition length must be a number of seconds." };
      const sec = Math.round(Math.min(L.max, Math.max(L.min, n)) * 10) / 10;
      if (parsed.transition === undefined) parsed = insertKey(parsed, "cues", "transition", sec);
      else parsed.transition = sec;
      message = `Transition length is now ${sec} s for every cue without its own.`;
    }
  } else if (field === "captionFont") {
    if (!FONT_IDS.includes(value)) return { error: "Unknown font." };
    if (value === "standard") delete parsed.captionFont;
    else if (parsed.captionFont === undefined) parsed = insertKey(parsed, "cues", "captionFont", value);
    else parsed.captionFont = value;
    message = `Caption font: ${fontOf(value).label}.`;
  } else if (field === "captionSize") {
    const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
    if (value !== null && (typeof n !== "number" || !Number.isFinite(n))) return { error: "Caption size must be a number." };
    const size = value === null ? CAPTION_SIZE.default : Math.round(Math.min(CAPTION_SIZE.max, Math.max(CAPTION_SIZE.min, n)));
    if (size === CAPTION_SIZE.default) delete parsed.captionSize;
    else if (parsed.captionSize === undefined) parsed = insertKey(parsed, "cues", "captionSize", size);
    else parsed.captionSize = size;
    message = `Caption size is now ${size}%.`;
  } else if (field === "captionY") {
    const L = CAPTION_Y_PERCENT;
    if (value === null) {
      delete parsed.captionY;
      message = "Caption height: back to the default.";
    } else {
      const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      if (typeof n !== "number" || !Number.isFinite(n)) return { error: "Caption height must be a number." };
      const y = Math.round(Math.min(L.max, Math.max(L.min, n)));
      if (parsed.captionY === undefined) parsed = insertKey(parsed, "cues", "captionY", y); // sits with the other settings, before the cues
      else parsed.captionY = y;
      message = `Caption height is now ${y}.${y > L.safeMax && parsed.format !== "16:9" ? " This low, Shorts, Reels and TikTok may draw over it." : ""}`;
    }
  } else if (field === "logo") {
    if (typeof value !== "boolean") return { error: "The logo must be on or off." };
    if (value) {
      delete parsed.logo;
      message = "Logo: shown in the header.";
    } else {
      if (parsed.logo === undefined) parsed = insertKey(parsed, "cues", "logo", false); // sits with the other settings, before the cues
      else parsed.logo = false;
      message = "Logo: off.";
    }
  } else if (field === "brand") {
    if (typeof value !== "boolean") return { error: "The Prestige tag must be on or off." };
    if (value) {
      delete parsed.brand;
      message = "Prestige tag: shown before the title.";
    } else {
      if (parsed.brand === undefined) parsed = insertKey(parsed, "cues", "brand", false);
      else parsed.brand = false;
      message = "Prestige tag: off.";
    }
  } else if (field === "format") {
    if (value !== VERTICAL.id && value !== WIDE.id) return { error: "The format must be vertical or wide." };
    if (value === VERTICAL.id) {
      delete parsed.format;
      message = "Format: vertical, 9:16.";
    } else {
      if (parsed.format === undefined) parsed = insertKey(parsed, "cues", "format", value);
      else parsed.format = value;
      message = "Format: wide, 16:9.";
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
  } else if (field === "transitionStyle") {
    if (value === "" || value === null) {
      delete cue.transitionStyle;
      message = `Cue ${n} follows the sheet's transition.`;
    } else {
      if (!STYLE_IDS.includes(value)) return { error: "Choose one of the listed transitions." };
      cue.transitionStyle = value;
      message = `Cue ${n} comes in with: ${TRANSITION_STYLES.find((s) => s.id === value).label.toLowerCase()}.`;
    }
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

// ---- word timing ----

const round2 = (v) => Math.round(v * 100) / 100;
const END_GAP = 0.01; // the last word must start a little before the cue ends

// The cue's word times when it has a usable set: one per caption word, going up.
function usableTimes(cue, wordCount) {
  const times = cue.wordStarts === undefined ? null : readWordStarts(cue.wordStarts);
  if (!times || times.length !== wordCount) return null;
  for (let i = 1; i < times.length; i++) if (times[i] < times[i - 1]) return null;
  return times;
}

// Written the way the cue already has them (a list stays a list); a new set is the short string form Auto-captions writes.
const asStored = (before, times) => (Array.isArray(before) ? times : times.map(String).join(" "));

/**
 * Sets when one word of a cue's caption starts. The cue must already have a
 * usable timing (one time per word, going up); otherwise use applyWordSpread.
 * A time outside the cue, or past the neighbouring words, is refused, not moved.
 * @param {object[]} snapshot  the cues the screen is showing
 */
export function applyWordTime(text, snapshot, index, wordIndex, value) {
  const parsed = parse(text);
  if (!parsed) return { error: NOT_JSON };
  if (!inSync(parsed, snapshot)) return { error: OUT_OF_SYNC };
  const cue = parsed.cues[index];
  if (!Number.isInteger(index) || !cue) return { error: OUT_OF_SYNC };
  const words = captionWords(captionText(cue));
  const times = usableTimes(cue, words.length);
  if (!times) return { error: "This cue has no usable word timing yet. Press Spread evenly first." };
  if (!Number.isInteger(wordIndex) || wordIndex < 0 || wordIndex >= words.length) return { error: "That word is not in the caption." };
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return { error: "A word time must be a number of seconds." };
  const t = round2(n);
  const lo = wordIndex === 0 ? cue.start : times[wordIndex - 1];
  const hi = wordIndex === words.length - 1 ? round2(cue.end - END_GAP) : times[wordIndex + 1];
  if (t < lo - EPS || t > hi + EPS) {
    return { error: `"${words[wordIndex]}" must start between ${round2(lo)}s and ${round2(hi)}s: after the word before it and before the word after it, inside the cue.` };
  }
  const next = times.slice();
  next[wordIndex] = t;
  cue.wordStarts = asStored(cue.wordStarts, next);
  return finish(parsed, text, `Cue ${index + 1}: "${words[wordIndex]}" now starts at ${t}s.`);
}

/**
 * Builds a fresh word timing for a cue: the words spread across the cue in
 * proportion to their length. Replaces any timing it has (Undo replace brings
 * it back). Meant as a starting point to fix by hand.
 * @param {object[]} snapshot  the cues the screen is showing
 */
export function applyWordSpread(text, snapshot, index) {
  let parsed = parse(text);
  if (!parsed) return { error: NOT_JSON };
  if (!inSync(parsed, snapshot)) return { error: OUT_OF_SYNC };
  const cue = parsed.cues[index];
  if (!Number.isInteger(index) || !cue) return { error: OUT_OF_SYNC };
  const words = captionWords(captionText(cue));
  if (words.length === 0) return { error: "Add a caption first. There are no words to time." };
  let prev = cue.start;
  const times = spreadWordStarts(words, cue.start, cue.end).map((t) => {
    prev = Math.max(prev, Math.min(t, cue.end - END_GAP));
    return round2(prev);
  });
  const had = cue.wordStarts !== undefined;
  const stored = asStored(cue.wordStarts, times);
  if (had) cue.wordStarts = stored;
  else parsed.cues[index] = insertKey(cue, "params", "wordStarts", stored); // sits after the caption
  return finish(parsed, text, `Cue ${index + 1}: ${words.length} word${words.length === 1 ? "" : "s"} spread evenly across the cue.${had ? " Undo replace brings the old timing back." : ""} Fix the times by hand where it is off.`);
}
