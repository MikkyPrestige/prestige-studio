// Turns speech-recognition output into cue-sheet captions and times. Pure: no
// DOM, no model. The recogniser (src/studio/transcribe.js) hands over pieces
// with timestamps; this decides what a caption is and where each cue starts.

import { LEAD_SEC, MIN_CUE_SEC, applyStarts, durationFor, normalizeStarts } from "./voTiming.js";

const SENTENCE_END = /[.!?…]["')\]]?$/;
const NON_SPEECH = /^\s*[\[(*♪].*[\])*♪]\s*$/; // "[MUSIC]", "(applause)", "*laughs*"

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * Reads a recogniser result ({ text, chunks: [{ text, timestamp: [start, end] }] })
 * into pieces { text, start, end }. Works for words and for phrases alike.
 * Fixes the rough edges: a missing end (last chunk) or start, times going
 * backwards, empty text and non-speech tags such as "[MUSIC]".
 */
export function toPieces(output) {
  const chunks = Array.isArray(output?.chunks) ? output.chunks : [];
  const pieces = [];
  for (const c of chunks) {
    const text = typeof c?.text === "string" ? c.text : "";
    if (!text.trim() || NON_SPEECH.test(text)) continue;
    const ts = Array.isArray(c.timestamp) ? c.timestamp : [];
    pieces.push({ text, start: isNum(ts[0]) ? ts[0] : null, end: isNum(ts[1]) ? ts[1] : null });
  }
  pieces.forEach((p, i) => {
    const prev = pieces[i - 1];
    const next = pieces[i + 1];
    if (p.start === null) p.start = prev ? prev.end ?? prev.start : 0;
    if (p.end === null) p.end = next && isNum(next.start) && next.start > p.start ? next.start : p.start + 0.5;
    if (p.start < (prev ? prev.start : 0)) p.start = prev.start; // never go backwards
    if (p.end < p.start) p.end = p.start;
  });
  return pieces;
}

/**
 * Groups pieces into phrases (caption-sized lines). A phrase ends at a pause of
 * `pauseSec` or more, after sentence-ending punctuation, or before it would
 * pass `maxChars`.
 * @returns {{ text: string, start: number, end: number }[]}
 */
export function toPhrases(pieces, { pauseSec = 0.45, maxChars = 90 } = {}) {
  const phrases = [];
  let cur = null;
  const flush = () => { if (cur) { cur.text = tidy(cur.text); if (cur.text) phrases.push(cur); cur = null; } };
  for (const p of pieces) {
    if (cur) {
      const gap = p.start - cur.end;
      const joined = tidy(cur.text + p.text).length;
      if (gap >= pauseSec || SENTENCE_END.test(cur.text.trim()) || joined > maxChars) flush();
    }
    if (!cur) cur = { text: p.text, start: p.start, end: p.end };
    else { cur.text += p.text; cur.end = Math.max(cur.end, p.end); }
  }
  flush();
  return phrases;
}

const tidy = (s) => s.replace(/\s+/g, " ").trim();

// Words the recogniser tends to get wrong. Deliberately short and conservative.
const GLOSSARY = [
  [/\bl\.?\s?s\.?\s?p\.?[\s-]?(\d{1,2})\b/gi, (_, n) => `LSP${n}`],
  [/\berc[\s-]?(\d{3})[\s-]?y\b/gi, (_, n) => `ERC${n}Y`],
  [/\b(?:lukso|lucso|luxo|luxso|lukzo)\b/gi, () => "LUKSO"],
  [/\blyx\b/gi, () => "LYX"],
];

/** A caption from raw recognised text: tidy spacing, fix known words, optionally UPPERCASE. */
export function cleanText(text, { upper = false } = {}) {
  let t = tidy(String(text ?? ""));
  for (const [re, fn] of GLOSSARY) t = t.replace(re, fn);
  return upper ? t.toUpperCase() : t;
}

/**
 * Splits phrases into `cueCount` consecutive groups, cutting where the speaker
 * paused longest (and a little more readily after a full stop).
 * @returns {{ text: string, start: number, end: number }[]} one item per group;
 *   fewer than cueCount if there are fewer phrases than cues
 */
export function groupPhrases(phrases, cueCount) {
  const n = Math.max(1, Math.floor(cueCount));
  if (phrases.length === 0) return [];
  if (phrases.length <= n) return phrases.map((p) => ({ ...p }));
  const cuts = phrases
    .slice(1)
    .map((p, i) => {
      const prev = phrases[i];
      return { at: i + 1, score: p.start - prev.end + (SENTENCE_END.test(prev.text) ? 0.25 : 0) };
    })
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, n - 1)
    .map((c) => c.at)
    .sort((a, b) => a - b);
  const bounds = [0, ...cuts, phrases.length];
  const out = [];
  for (let i = 0; i + 1 < bounds.length; i++) {
    const part = phrases.slice(bounds[i], bounds[i + 1]);
    out.push({ text: tidy(part.map((p) => p.text).join(" ")), start: part[0].start, end: part[part.length - 1].end });
  }
  return out;
}

/**
 * Builds the new cue sheet from the phrases.
 * mode "fit": the sheet's existing cues are kept (action, params, order) and get
 *   captions and times; if there are fewer lines than cues, the extra cues are
 *   removed and a note says so.
 * mode "phrases": one cue per phrase; actions and params cycle through the
 *   sheet's existing cues.
 * @returns {{ sheet: object|null, items: {text:string,start:number,end:number}[], notes: string[] }}
 */
export function planCues(sheet, phrases, { mode = "fit", upper = true, matchLength = true, audioSeconds = 0 } = {}) {
  const notes = [];
  if (!sheet || !Array.isArray(sheet.cues) || sheet.cues.length === 0) return { sheet: null, items: [], notes: ["The cue sheet needs at least one cue."] };
  if (phrases.length === 0) return { sheet: null, items: [], notes: ["No speech was found to turn into captions."] };

  const existing = sheet.cues;
  const items = mode === "phrases" ? phrases.map((p) => ({ ...p })) : groupPhrases(phrases, existing.length);
  let cues;
  if (mode === "phrases") {
    cues = items.map((_, i) => ({ ...JSON.parse(JSON.stringify(existing[i % existing.length])) }));
  } else {
    cues = existing.slice(0, items.length).map((c) => JSON.parse(JSON.stringify(c)));
    if (items.length < existing.length) {
      notes.push(`Found ${items.length} line${items.length === 1 ? "" : "s"} for ${existing.length} cues, so the last ${existing.length - items.length} cue${existing.length - items.length === 1 ? " was" : "s were"} removed. Undo brings them back.`);
    }
  }

  const duration = matchLength && audioSeconds > 0 ? durationFor(audioSeconds) : Number(sheet.duration) || durationFor(audioSeconds || items[items.length - 1].end + 0.5);
  const starts = normalizeStarts(items.map((it, i) => (i === 0 ? 0 : Math.max(0, it.start - LEAD_SEC))), duration);
  const next = applyStarts({ ...sheet, cues }, starts, duration);
  if (!next) return { sheet: null, items, notes: [...notes, "Could not apply the captions."] };
  next.cues.forEach((c, i) => { c.caption = cleanText(items[i].text, { upper }); });
  if (starts.length * MIN_CUE_SEC > duration) notes.push("The clip is too short for that many cues; they were spread evenly.");
  return { sheet: next, items, notes };
}
