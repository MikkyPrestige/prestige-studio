// Turns speech-recognition output into cue-sheet captions and times. Pure: no
// DOM, no model. The recogniser (src/studio/transcribe.js) hands over pieces
// with timestamps; this decides what a caption is and where each cue starts.

import { LEAD_SEC, MIN_CUE_SEC, applyStarts, durationFor, normalizeStarts } from "./voTiming.js";
import { captionLength, captionWords, isIdeograph } from "./captions.js";

const SENTENCE_END = /[.!?…。！？]["')\]」』）]?$/;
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
 * A phrase also carries `wordStarts` (when each of its words begins, one per
 * word of `text`) if the pieces were single words; with phrase-level pieces,
 * or anything that does not line up, it has none.
 * @returns {{ text: string, start: number, end: number, wordStarts?: number[] }[]}
 */
export function toPhrases(pieces, { pauseSec = 0.45, maxChars = 90 } = {}) {
  const phrases = [];
  let cur = null;
  const flush = () => {
    if (cur) {
      cur.text = tidy(cur.text);
      const { words, reliable } = cur;
      delete cur.words;
      delete cur.reliable;
      if (reliable && words.length === captionWords(cur.text).length) cur.wordStarts = words;
      if (cur.text) phrases.push(cur);
      cur = null;
    }
  };
  for (const p of pieces) {
    if (cur) {
      const gap = p.start - cur.end;
      const joined = captionLength(tidy(cur.text + p.text));
      if (gap >= pauseSec || SENTENCE_END.test(cur.text.trim()) || joined > maxChars) flush();
    }
    if (!cur) cur = { text: "", start: p.start, end: p.end, words: [], reliable: true };
    else cur.end = Math.max(cur.end, p.end);
    const before = captionWords(cur.text).length;
    cur.text += p.text;
    const added = captionWords(cur.text).length - before;
    if (captionWords(p.text).length > 1 && ![...p.text].some(isIdeograph)) {
      cur.reliable = false; // several words in one piece is a whole phrase: no word times
    } else {
      // Words this piece starts: none when it continues the word before it, one
      // for an ordinary word, and one per character in Chinese and Japanese. A
      // piece of several characters shares its time out over them.
      const span = Math.max(0, p.end - p.start);
      for (let k = 0; k < added; k++) cur.words.push(p.start + (span * k) / added);
    }
  }
  flush();
  return phrases;
}

const tidy = (s) => s.replace(/\s+/g, " ").trim();

// Words the recogniser tends to get wrong. Deliberately short and conservative.
const GLOSSARY = [
  [/\bl\.?\s?s\.?\s?p\.?[\s-]?(\d{1,2})\b/gi, (_, n) => `LSP${n}`],
  [/\berc[\s-]?(\d{3})[\s-]?y\b/gi, (_, n) => `ERC${n}Y`],
  [/\b(?:lukso|lucso|luxo|luxso|lukzo|luxu|luksu|lucsu)\b/gi, () => "LUKSO"],
  [/\blyx\b/gi, () => "LYX"],
];

/** A caption from raw recognised text: tidy spacing, fix known words, optionally UPPERCASE. */
export function cleanText(text, { upper = false, glossary = true } = {}) {
  let t = tidy(String(text ?? ""));
  if (glossary) for (const [re, fn] of GLOSSARY) t = t.replace(re, fn);
  return upper ? t.toUpperCase() : t;
}

// Joins two phrases into one caption: with a space, except between two
// Chinese or Japanese characters, which are written without one.
const joinText = (a, b) => (isIdeograph(a.slice(-1)) && isIdeograph(b.charAt(0)) ? a + b : `${a} ${b}`);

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
    const g = { text: tidy(part.map((p) => p.text).reduce(joinText)), start: part[0].start, end: part[part.length - 1].end };
    if (part.every((p) => p.wordStarts)) g.wordStarts = part.flatMap((p) => p.wordStarts);
    out.push(g);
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
export function planCues(sheet, phrases, { mode = "fit", upper = true, matchLength = true, audioSeconds = 0, glossary = true } = {}) {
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
  next.cues.forEach((c, i) => { c.caption = cleanText(items[i].text, { upper, glossary }); });
  addWordStarts(next.cues, items, notes);
  if (starts.length * MIN_CUE_SEC > duration) notes.push("The clip is too short for that many cues; they were spread evenly.");
  return { sheet: next, items, notes };
}

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Estimated start times for `words` when the caption no longer has the words
 * the recogniser heard (a spelling fix or an edit changed the word count).
 * The first word keeps its heard time, and the rest are spread to the end of
 * the phrase in proportion to word length. Exact times are always preferred;
 * this keeps the highlight roughly in step instead of dropping it.
 */
export function spreadWordStarts(words, first, end) {
  if (words.length === 0) return [];
  const span = Math.max(0.1, end - first);
  const weights = words.map((w) => w.length + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  return weights.map((w) => {
    const t = first + (acc / total) * span;
    acc += w;
    return t;
  });
}

// Gives each cue the start time of every word of its caption, so the preview
// and export can highlight the word being spoken. Only when the caption still
// has one time per word. When an edit changed the word count the times are
// estimated (see spreadWordStarts) and a note says so.
function addWordStarts(cues, items, notes) {
  let estimated = 0;
  cues.forEach((c, i) => {
    delete c.wordStarts; // an old timing must never survive new captions
    const ws = items[i].wordStarts;
    if (!ws) return;
    const words = captionWords(c.caption);
    if (words.length === 0) return;
    
    let times = ws;
    if (ws.length !== words.length) {
      estimated += 1;
      times = spreadWordStarts(words, ws[0], Number.isFinite(items[i].end) ? items[i].end : c.end);
    }
    let prev = c.start;
    c.wordStarts = times
      .map((t) => {
        prev = Math.max(prev, Math.min(t, c.end - 0.01)); // inside the cue, never going back
        return round2(prev);
      })
      .join(" ");
  });
  if (estimated) notes.push(`${estimated} caption${estimated === 1 ? " uses" : "s use"} estimated word timing because a spelling fix or your edit changed the number of words. The highlight may drift slightly there.`);
}
