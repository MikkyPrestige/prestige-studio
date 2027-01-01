// Cue-sheet validation. Pure: no DOM, no Three.js, safe to run on every
// keystroke and in tests.
//
// Two severities:
//   error   - the sheet can't be applied (bad JSON, wrong types, unknown
//             action, start >= end, ...).
//   warning - it applies, but something probably isn't what the author meant
//             (overlaps, gaps, ignored or out-of-range params, ...).

import { CAPTION_SIZE, FONT_IDS } from "./fonts.js";
import { SHEET_STYLE_IDS, STYLE_IDS } from "./transitions.js";
import { VERTICAL, WIDE } from "./format.js";
import {
  ACTION_REGISTRY,
  MONOLITH_MAX_COUNT,
  MONOLITH_SHAPES,
  NODE_SHAPES,
  PARAM_LIMITS,
} from "./actions.js";
import { OUTPUT_FPS } from "./stage-constants.js";
import {
  CAPTION_SOFT_MAX_LINES,
  CAPTION_STYLES,
  CAPTION_CHARS_PER_LINE,
  LYRIC_CHARS_PER_LINE,
  CAPTION_Y_PERCENT,
  captionText,
  captionWords,
  estimateCaptionLines,
  readWordStarts,
} from "./captions.js";
import { BACKGROUNDS, DEFAULT_ACCENT, DEFAULT_BACKGROUND, accentBlend, isPalette } from "./background.js";

const EPS = 1e-6;
const FRAME_SEC = 1 / OUTPUT_FPS;
const LONG_CLIP_SEC = 180;

const TOP_LEVEL_KEYS = ["title", "accent", "duration", "transition", "transitionStyle", "captionY", "captionHighlight", "captionStyle", "captionFont", "captionSize", "background", "logo", "brand", "format", "audioStart", "cues"];
const CUE_KEYS = ["start", "end", "action", "caption", "wordStarts", "params", "transitionStyle", "section", "background", "punch", "punchRig", "drift"];
const SHARED_PARAM_KEYS = Object.keys(PARAM_LIMITS);
const LABEL_KEYS = ["label", "labels"];
const OTHER_RIG_KEYS = ["shape", "count", "style", "bpm", "freq"];
export const VINYL_STYLES = ["vinyl", "disc"]; // VINYL_RECORD params.style
export const BPM_RANGE = [40, 200]; // DRUM_PAD_MATRIX params.bpm
export const FREQ_RANGE = [88, 108]; // RADIO_DIAL params.freq (FM, in MHz)
// Every param key the renderer reads. A test scans src/studio/rigs/, stage.js and
// timeline.js so this list can't fall behind the code.
export const ALL_KNOWN_PARAM_KEYS = [
  ...new Set([...SHARED_PARAM_KEYS, ...LABEL_KEYS, ...OTHER_RIG_KEYS]),
];

const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);
const isPlainObject = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v);
const fmt = (n) => `${Math.round(n * 1000) / 1000}s`;

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = tmp;
    }
  }
  return row[b.length];
}

// Up to `max` candidates that look like what the author meant: a small edit
// distance (typos, wrong case) or at least two shared words
// (LSP6_KEY_MANAGER -> KEY_MANAGER_GATE).
export function suggest(input, candidates, max = 3) {
  const needle = String(input).toUpperCase();
  const words = new Set(needle.split(/[_\s-]+/).filter(Boolean));
  const limit = Math.max(2, Math.ceil(needle.length * 0.3));
  return candidates
    .map((c) => {
      const up = c.toUpperCase();
      const shared = up.split(/[_\s-]+/).filter((w) => words.has(w)).length;
      return { c, dist: levenshtein(needle, up), shared };
    })
    .filter((x) => x.dist <= limit || x.shared >= 2)
    .sort((a, b) => a.dist - b.dist || b.shared - a.shared)
    .slice(0, max)
    .map((x) => x.c);
}

// Close enough to change with one tap: wrong case, or a letter or two off.
const isTypo = (input, name) => levenshtein(input.toUpperCase(), name.toUpperCase()) <= 2;

const didYouMean = (input, candidates) => {
  const hits = suggest(input, candidates);
  return hits.length ? ` Did you mean ${hits.map((h) => `"${h}"`).join(" or ")}?` : "";
};

// JSON.parse messages differ between engines; show a line and column whenever
// we can work one out.
export function describeJsonError(err, text) {
  const raw = String(err?.message || err);
  if (/line \d+ column \d+/.test(raw)) {
    return raw.replace(/ in JSON at position \d+/, "");
  }
  const m = raw.match(/position (\d+)/);
  if (m) {
    const pos = Math.min(Number(m[1]), text.length);
    const before = text.slice(0, pos).split("\n");
    const line = before.length;
    const col = before[before.length - 1].length + 1;
    return `${raw.replace(/ in JSON at position \d+/, "")} (line ${line}, column ${col})`;
  }
  return raw;
}

/**
 * Validates a cue sheet given as a JSON string or an already-parsed object.
 *
 * @returns {{
 *   errors: Problem[], warnings: Problem[], ok: boolean,
 *   sheet: null | { title?: string, accent?: string, duration: number,
 *                   cues: { start, end, action, caption, params }[] }
 * }}  `sheet` is null whenever there are errors.
 *
 * Problem = { level, cue (1-based index or null), action, field, message }
 */
export function validateCueSheet(input) {
  const errors = [];
  const warnings = [];
  const add = (level, cue, action, field, message, extra) =>
    (level === "error" ? errors : warnings).push({
      level,
      cue,
      action: action ?? null,
      field,
      message,
      ...extra,
    });
  const result = () => ({
    errors,
    warnings,
    ok: errors.length === 0,
    sheet: errors.length ? null : sheet,
  });
  let sheet = null;

  // ---- parse -------------------------------------------------------------
  let data = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch (err) {
      add("error", null, null, null, `Invalid JSON: ${describeJsonError(err, input)}`);
      return result();
    }
  }

  if (!isPlainObject(data)) {
    add("error", null, null, null, 'The cue sheet must be a JSON object like { "cues": [ ... ] }.');
    return result();
  }

  // ---- top level ---------------------------------------------------------
  for (const key of Object.keys(data)) {
    if (!TOP_LEVEL_KEYS.includes(key)) {
      add("warning", null, null, key, `Unknown top-level key "${key}" is ignored.${didYouMean(key, TOP_LEVEL_KEYS)}`);
    }
  }

  if (data.title !== undefined && typeof data.title !== "string") {
    add("error", null, null, "title", '"title" must be a string.');
  }
  if (data.accent !== undefined && !(typeof data.accent === "string" && HEX_COLOR.test(data.accent))) {
    add("error", null, null, "accent", '"accent" must be a hex colour such as "#FF2975".');
  }
  let sheetTransition;
  if (data.transition !== undefined) {
    const L = PARAM_LIMITS.transition;
    if (!isNumber(data.transition)) {
      add("error", null, null, "transition", '"transition" must be a number of seconds.');
    } else {
      sheetTransition = data.transition;
      if (data.transition < L.min || data.transition > L.max) {
        add("warning", null, null, "transition", `"transition" should be between ${L.min} and ${L.max} seconds; ${data.transition} is clamped.`);
      }
    }
  }
  if (data.transitionStyle !== undefined && !SHEET_STYLE_IDS.includes(data.transitionStyle)) {
    add("warning", null, null, "transitionStyle", `"transitionStyle" should be one of: ${SHEET_STYLE_IDS.join(", ")}. A crossfade is used.`);
  }
  let sheetCaptionY;
  if (data.captionY !== undefined) {
    const L = CAPTION_Y_PERCENT;
    if (!isNumber(data.captionY)) {
      add("error", null, null, "captionY", '"captionY" must be a number: the caption\'s height as a percentage of the frame, 0 = top.');
    } else {
      sheetCaptionY = data.captionY;
      if (data.captionY < L.min || data.captionY > L.max) {
        add("warning", null, null, "captionY", `"captionY" should be between ${L.min} and ${L.max}; ${data.captionY} is clamped.`);
      } else if (data.captionY > L.safeMax && data.format !== WIDE.id) {
        add("warning", null, null, "captionY", `A "captionY" over ${L.safeMax} (that far down the frame) may be hidden behind the buttons and text that Shorts, Reels and TikTok draw over the bottom of the video.`);
      }
    }
  }
  let sheetCaptionStyle;
  if (data.captionStyle !== undefined) {
    if (typeof data.captionStyle === "string" && CAPTION_STYLES.includes(data.captionStyle)) {
      if (data.captionStyle !== "box") sheetCaptionStyle = data.captionStyle;
    } else {
      add("warning", null, null, "captionStyle", `Unknown captionStyle ${JSON.stringify(data.captionStyle)}; the default "box" is used.${typeof data.captionStyle === "string" ? didYouMean(data.captionStyle, CAPTION_STYLES) : ""} Valid: ${CAPTION_STYLES.join(", ")}.`);
    }
  }
  // "audioStart": the sheet plays the loaded audio from this many seconds in (a chorus clip).
  let audioStart = 0;
  if (data.audioStart !== undefined) {
    if (isNumber(data.audioStart) && data.audioStart >= 0) audioStart = data.audioStart;
    else add("warning", null, null, "audioStart", `"audioStart" must be a number of seconds, 0 or more; the audio plays from the start.`);
  }

  let sheetFont, sheetSize;
  if (data.captionFont !== undefined) {
    if (FONT_IDS.includes(data.captionFont)) {
      if (data.captionFont !== "standard") sheetFont = data.captionFont;
    } else {
      add("warning", null, null, "captionFont", `Unknown captionFont ${JSON.stringify(data.captionFont)}; the standard font is used.${typeof data.captionFont === "string" ? didYouMean(data.captionFont, FONT_IDS) : ""} Valid: ${FONT_IDS.join(", ")}.`);
    }
  }
  if (data.captionSize !== undefined) {
    if (isNumber(data.captionSize)) {
      sheetSize = data.captionSize;
      if (data.captionSize < CAPTION_SIZE.min || data.captionSize > CAPTION_SIZE.max) {
        add("warning", null, null, "captionSize", `"captionSize" should be between ${CAPTION_SIZE.min} and ${CAPTION_SIZE.max}; ${data.captionSize} is clamped.`);
      }
    } else {
      add("warning", null, null, "captionSize", '"captionSize" must be a number: a percentage of the usual size.');
    }
  }

  // "logo": false takes the P logo out of the header; true or leaving it out keeps it.
  let sheetLogo;
  if (data.logo !== undefined) {
    if (typeof data.logo === "boolean") {
      if (data.logo === false) sheetLogo = false;
    } else {
      add("warning", null, null, "logo", `Unknown logo ${JSON.stringify(data.logo)}; the logo stays. Use true or false.`);
    }
  }

  // "brand": false takes the "PRESTIGE //" tag out of the header; true or leaving it out keeps it.
  let sheetBrand;
  if (data.brand !== undefined) {
    if (typeof data.brand === "boolean") {
      if (data.brand === false) sheetBrand = false;
    } else {
      add("warning", null, null, "brand", `Unknown brand ${JSON.stringify(data.brand)}; the tag stays. Use true or false.`);
    }
  }
  // "format": "16:9" makes a wide video; "9:16" or leaving it out stays vertical.
  let sheetFormat;
  if (data.format !== undefined) {
    if (data.format === WIDE.id) sheetFormat = WIDE.id;
    else if (data.format !== VERTICAL.id) {
      add("warning", null, null, "format", `Unknown format ${JSON.stringify(data.format)}; the video stays vertical. Use "${VERTICAL.id}" or "${WIDE.id}".`);
    }
  }
  let sheetBackground;
  if (data.background !== undefined) {
    if (typeof data.background === "string" && BACKGROUNDS.includes(data.background)) {
      if (data.background !== DEFAULT_BACKGROUND) sheetBackground = data.background;
      const blend = accentBlend(data.background, data.accent ?? DEFAULT_ACCENT);
      if (blend && blend.blends) {
        add("warning", null, null, "background", `The accent colour is very close to the "${data.background}" background in brightness, so thin lines in the accent may be hard to see. Try a lighter or darker accent, or another background.`);
      }
    } else {
      add("warning", null, null, "background", `Unknown background ${JSON.stringify(data.background)}; the default "${DEFAULT_BACKGROUND}" is used.${typeof data.background === "string" ? didYouMean(data.background, BACKGROUNDS) : ""} Valid: ${BACKGROUNDS.join(", ")}.`);
    }
  }
  const lyricStyle = sheetCaptionStyle === "lyric";
  let highlightWords = true;
  if (data.captionHighlight !== undefined) {
    if (typeof data.captionHighlight !== "boolean") {
      add("error", null, null, "captionHighlight", '"captionHighlight" must be true or false. false turns off word-by-word caption highlighting.');
    } else {
      highlightWords = data.captionHighlight;
    }
  }
  if (!Array.isArray(data.cues) || data.cues.length === 0) {
    add("error", null, null, "cues", 'Cue sheet must contain a non-empty "cues" array.');
    return result();
  }

  let declaredDuration = null;
  if (data.duration !== undefined) {
    if (isNumber(data.duration) && data.duration > 0) {
      declaredDuration = data.duration;
    } else {
      add("error", null, null, "duration", '"duration" must be a number greater than 0 (seconds).');
    }
  }

  // ---- cues --------------------------------------------------------------
  const cues = []; // normalised cues that are valid enough to analyse
  data.cues.forEach((raw, idx) => {
    const n = idx + 1;
    if (!isPlainObject(raw)) {
      add("error", n, null, null, "Each cue must be an object with start, end and action.");
      return;
    }
    const action = typeof raw.action === "string" ? raw.action : null;
    const E = (field, msg, extra) => add("error", n, action, field, msg, extra);
    const W = (field, msg) => add("warning", n, action, field, msg);

    for (const key of Object.keys(raw)) {
      if (!CUE_KEYS.includes(key)) {
        W(key, `Unknown key "${key}" is ignored.${didYouMean(key, CUE_KEYS)}`);
      }
    }

    // action
    let entry = null;
    if (action === null) {
      E("action", 'Missing or non-text "action".');
    } else if (!Object.hasOwn(ACTION_REGISTRY, action)) {
      // the full list of rigs is not repeated per cue; the problem list offers it once
      const near = suggest(action, Object.keys(ACTION_REGISTRY), 1)[0];
      E("action", `Unknown action: "${action}".${didYouMean(action, Object.keys(ACTION_REGISTRY))}`, {
        kind: "action",
        value: action,
        fix: near && isTypo(action, near) ? near : null,
      });
    } else {
      entry = ACTION_REGISTRY[action];
    }

    // timing
    let timingOk = true;
    for (const f of ["start", "end"]) {
      if (!isNumber(raw[f])) {
        E(f, `"${f}" must be a number of seconds.`);
        timingOk = false;
      } else if (raw[f] < 0) {
        E(f, `"${f}" can't be negative.`);
        timingOk = false;
      }
    }
    if (timingOk && raw.start >= raw.end) {
      E("end", `"end" (${fmt(raw.end)}) must be greater than "start" (${fmt(raw.start)}).`);
      timingOk = false;
    }

    // caption
    if (raw.caption !== undefined && typeof raw.caption !== "string") {
      E("caption", '"caption" must be a string.');
    } else if (typeof raw.caption === "string" && raw.caption !== "") {
      const text = captionText({ caption: raw.caption });
      const perLine = lyricStyle ? LYRIC_CHARS_PER_LINE : CAPTION_CHARS_PER_LINE;
      const lines = estimateCaptionLines(text, perLine);
      if (!text) {
        W("caption", "The caption is only whitespace, so nothing will show.");
      } else if (lines > CAPTION_SOFT_MAX_LINES) {
        W("caption", `The caption is long (about ${lines} lines on screen). More than ${CAPTION_SOFT_MAX_LINES} lines will crowd the frame; shorten it or split it across cues.`);
      }
    }

    // word highlighting: one start time per caption word
    let wordStarts;
    if (raw.wordStarts !== undefined) {
      const times = readWordStarts(raw.wordStarts);
      if (!times) {
        E("wordStarts", '"wordStarts" must be a list of times in seconds, or a string of them such as "0.2 0.6 1.1".');
      } else {
        const words = captionWords(captionText({ caption: typeof raw.caption === "string" ? raw.caption : "" })).length;
        if (times.length !== words) {
          W("wordStarts", `"wordStarts" has ${times.length} time${times.length === 1 ? "" : "s"} but the caption has ${words} word${words === 1 ? "" : "s"}, so its words are not highlighted. Auto-captions again, or edit the times to match.`);
        } else if (times.some((t, i) => i > 0 && t < times[i - 1])) {
          W("wordStarts", '"wordStarts" must go up in time, so its words are not highlighted.');
        } else if (times.length > 0) {
          wordStarts = times;
        }
      }
    }

    // params
    let params = {};
    if (raw.params !== undefined) {
      if (isPlainObject(raw.params)) {
        params = raw.params;
        if (entry) validateParams(params, action, entry, E, W);
      } else {
        E("params", '"params" must be an object, for example { "speed": 1.5 }.');
      }
    }

    if (raw.transitionStyle !== undefined && !STYLE_IDS.includes(raw.transitionStyle)) {
      W("transitionStyle", `"transitionStyle" should be one of: ${STYLE_IDS.join(", ")}. The sheet's choice is used.`);
    }

    // a cue's own background, behind this cue only
    let background;
    if (raw.background !== undefined) {
      if (typeof raw.background === "string" && (BACKGROUNDS.includes(raw.background) || isPalette(raw.background))) {
        background = raw.background;
        if (accentBlend(background, data.accent ?? DEFAULT_ACCENT)?.blends) W("background", `The accent colour is very close to the "${background}" background, so thin lines in the accent may be hard to see.`);
      } else {
        W("background", `Unknown background ${JSON.stringify(raw.background)}; the sheet's is used.${typeof raw.background === "string" ? didYouMean(raw.background, BACKGROUNDS) : ""}`);
      }
    }

    // a closer shot part way through the cue, a second rig there, or a slow move in (pace.js)
    let punch, punchRig;
    if (raw.punch !== undefined) {
      if (Number.isFinite(raw.punch) && raw.punch > raw.start && raw.punch < raw.end) punch = raw.punch;
      else W("punch", '"punch" must be a time in seconds inside the cue, so it is ignored.');
    }
    if (raw.punchRig !== undefined) {
      if (Object.hasOwn(ACTION_REGISTRY, raw.punchRig)) punchRig = raw.punchRig;
      else W("punchRig", `Unknown rig ${JSON.stringify(raw.punchRig)} in "punchRig", so it is ignored.`);
    }

    // a misnamed rig still holds its place, so it does not also report an empty stage
    if (timingOk && action !== null) {
      cues.push({
        n,
        start: raw.start,
        end: raw.end,
        action,
        caption: typeof raw.caption === "string" ? raw.caption : "",
        wordStarts: highlightWords ? wordStarts : undefined,
        params,
        transitionStyle: STYLE_IDS.includes(raw.transitionStyle) ? raw.transitionStyle : undefined,
        section: typeof raw.section === "string" ? raw.section : undefined,
        background,
        punch,
        punchRig,
        drift: raw.drift === true,
      });
    }
  });

  // ---- duration ----------------------------------------------------------
  const maxEnd = cues.reduce((m, c) => Math.max(m, c.end), 0);
  const duration = declaredDuration ?? maxEnd;

  if (duration > LONG_CLIP_SEC) {
    add(
      "warning", null, null, "duration",
      `A ${fmt(duration)} clip is long: the whole MP4 is built in memory, so the export may be slow or run out of memory.`,
    );
  }

  // ---- timeline: bounds, overlaps, gaps ---------------------------------
  const label = (c) => `#${c.n} (${c.action})`;
  const timelineLevel = (n, action, field, msg) => add("warning", n, action, field, msg);

  for (const c of cues) {
    if (c.end - c.start < FRAME_SEC - EPS) {
      timelineLevel(c.n, c.action, "end", `This cue is ${fmt(c.end - c.start)} long, shorter than one frame at ${OUTPUT_FPS} fps, so it may not appear in the export.`);
    }
    if (c.start >= duration - EPS) {
      timelineLevel(c.n, c.action, "start", `Starts at ${fmt(c.start)}, at or after the end of the ${fmt(duration)} clip, so it is never shown.`);
    } else if (c.end > duration + EPS) {
      timelineLevel(c.n, c.action, "end", `Ends at ${fmt(c.end)} but the clip is ${fmt(duration)} long, so the last ${fmt(c.end - duration)} is cut off.`);
    }
  }

  // Transitions. Only an explicit params.transition is judged; the sheet
  // default quietly gets shorter on a short cue, as an explicit one does.
  const firstCue = [...cues].sort((a, b) => a.start - b.start)[0];
  for (const c of cues) {
    const t = c.params.transition;
    if (!isNumber(t) || t <= 0) continue;
    if (c === firstCue) {
      timelineLevel(c.n, c.action, "params.transition", "Has no effect on the first cue: there is no earlier shot to ease or fade from.");
    } else if (t > c.end - c.start + EPS) {
      timelineLevel(c.n, c.action, "params.transition", `The ${fmt(t)} camera transition is longer than this ${fmt(c.end - c.start)} cue, so it is shortened to the cue's length.`);
    }
  }

  // Overlaps. During an overlap the cue listed first in the array is shown.
  for (let i = 0; i < cues.length; i++) {
    for (let j = i + 1; j < cues.length; j++) {
      const a = cues[i];
      const b = cues[j];
      const from = Math.max(a.start, b.start);
      const to = Math.min(a.end, b.end);
      if (to - from > EPS) {
        const [shown, hidden] = a.n < b.n ? [a, b] : [b, a];
        add(
          "warning", hidden.n, hidden.action, "start",
          `Overlaps cue ${label(shown)} from ${fmt(from)} to ${fmt(to)}. Where cues overlap only the one listed first (#${shown.n}) is shown, so #${hidden.n} is hidden for that part.`,
        );
      }
    }
  }

  // Gaps (including before the first cue and after the last one).
  const byStart = [...cues].sort((a, b) => a.start - b.start);
  let cursor = 0;
  const gap = (from, to) => {
    if (to - from > FRAME_SEC - EPS) {
      add("warning", null, null, null, `Nothing is scheduled from ${fmt(from)} to ${fmt(to)}, so the stage is empty there.`);
    }
  };
  for (const c of byStart) {
    if (c.start >= duration) break;
    gap(cursor, c.start);
    cursor = Math.max(cursor, c.end);
  }
  if (cursor < duration) gap(cursor, duration);

  if (errors.length) return result();

  sheet = {
    title: data.title,
    accent: data.accent,
    duration,
    transition: sheetTransition,
    ...(SHEET_STYLE_IDS.includes(data.transitionStyle) ? { transitionStyle: data.transitionStyle } : {}),
    captionY: sheetCaptionY,
    captionStyle: sheetCaptionStyle,
    ...(sheetFont ? { captionFont: sheetFont } : {}),
    ...(sheetSize !== undefined ? { captionSize: sheetSize } : {}),
    background: sheetBackground,
    logo: sheetLogo,
    audioStart,
    brand: sheetBrand,
    format: sheetFormat,
    cues: cues.map(({ start, end, action, caption, wordStarts, params, transitionStyle, section, background, punch, punchRig, drift }) => ({
      start, end, action, caption, ...(wordStarts ? { wordStarts } : {}), params,
      ...(transitionStyle ? { transitionStyle } : {}), ...(section ? { section } : {}), ...(background ? { background } : {}),
      ...(punch !== undefined ? { punch, ...(punchRig ? { punchRig } : {}) } : {}), ...(drift ? { drift } : {}),
    })),
  };
  return result();
}

function validateParams(params, action, entry, E, W) {
  const rigKeys = [
    ...(entry.keys || []),
    ...(entry.category === "lukso" ? LABEL_KEYS : []),
  ];

  for (const [key, value] of Object.entries(params)) {
    const f = `params.${key}`;
    const shared = PARAM_LIMITS[key];

    if (shared) {
      // speed / scale / intensity / react
      if (!isNumber(value)) {
        E(f, `"${key}" must be a number.`);
      } else if (shared.zeroIgnored && value <= 0) {
        W(f, `"${key}" must be greater than 0; ${value} is ignored and the default ${shared.default} is used.`);
      } else if (value < shared.min) {
        W(f, `"${key}" is below the minimum ${shared.min}; it is clamped to ${shared.min}.`);
      } else if (value > shared.max) {
        W(f, `"${key}" is above the maximum ${shared.max}; it is clamped to ${shared.max}.`);
      }
      continue;
    }

    if (!ALL_KNOWN_PARAM_KEYS.includes(key)) {
      W(f, `Unknown param "${key}" is ignored.${didYouMean(key, ALL_KNOWN_PARAM_KEYS)}`);
      continue;
    }
    if (!rigKeys.includes(key)) {
      const why = LABEL_KEYS.includes(key)
        ? `only the LUKSO / Universal Profile rigs draw text badges`
        : `${action} doesn't use it`;
      W(f, `"${key}" has no effect here: ${why}.`);
      continue;
    }

    if (key === "shape") {
      const allowed = action === "MONOLITH_RISE" ? MONOLITH_SHAPES : NODE_SHAPES;
      if (typeof value !== "string" || !allowed.includes(value)) {
        W(f, `Unknown shape ${JSON.stringify(value)}; the default "${allowed[0]}" is used.${typeof value === "string" ? didYouMean(value, allowed) : ""} Valid: ${allowed.join(", ")}.`);
      }
    } else if (key === "count") {
      if (!isNumber(value)) {
        E(f, '"count" must be a number.');
      } else if (!Number.isInteger(value)) {
        W(f, `"count" should be a whole number; ${value} is not.`);
      } else if (value < 1 || value > MONOLITH_MAX_COUNT) {
        W(f, `"count" must be between 1 and ${MONOLITH_MAX_COUNT}; ${value} is clamped.`);
      }
    } else if (key === "style") {
      if (typeof value !== "string" || !VINYL_STYLES.includes(value)) {
        W(f, `Unknown style ${JSON.stringify(value)}; the default "vinyl" is used.${typeof value === "string" ? didYouMean(value, VINYL_STYLES) : ""} Valid: ${VINYL_STYLES.join(", ")}.`);
      }
    } else if (key === "bpm") {
      if (!isNumber(value)) {
        E(f, '"bpm" must be a number.');
      } else if (value < BPM_RANGE[0] || value > BPM_RANGE[1]) {
        W(f, `"bpm" must be between ${BPM_RANGE[0]} and ${BPM_RANGE[1]}; ${value} is clamped.`);
      }
    } else if (key === "freq") {
      if (!isNumber(value)) {
        E(f, '"freq" must be a number.');
      } else if (value < FREQ_RANGE[0] || value > FREQ_RANGE[1]) {
        W(f, `"freq" must be between ${FREQ_RANGE[0]} and ${FREQ_RANGE[1]}; ${value} is clamped.`);
      }
    } else if (key === "label") {
      if (typeof value !== "string") E(f, '"label" must be a string.');
    } else if (key === "labels") {
      if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
        E(f, '"labels" must be an array of strings.');
      }
    }
  }
}

// "Cue #2 (VAULT_LOCK) · params.speed: ..." for lists and error messages.
export function formatProblem(p) {
  const where = p.cue
    ? `Cue #${p.cue}${p.action ? ` (${p.action})` : ""}${p.field ? ` · ${p.field}` : ""}`
    : p.field
      ? `Sheet · ${p.field}`
      : "";
  return where ? `${where}: ${p.message}` : p.message;
}
