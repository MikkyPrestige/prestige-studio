// Song builder: turns typed lyrics with section headers into a whole cue sheet.
// The words are always the typed ones. Times come from what the speech model
// heard (matched word by word) or from tapping along. Pure: no DOM, no model.

import { captionLength, captionWords } from "./captions.js";
import { LEAD_SEC, MIN_CUE_SEC, durationFor, normalizeStarts } from "./voTiming.js";
import { spreadWordStarts } from "./transcript.js";

export const MAX_SONG_LINES = 200;
export const GAP_SEC = 3; // a longer silence in the lyrics gets its own visuals
export const CUT_SEC = 5; // instrumental cuts aim for this length (4 to 6 s)
export const LONG_CUT_SEC = 8; // with a mood's rigs, which should not run out
const TAIL_SEC = 1.5; // after the last line this much music is an outro of its own
const HOLD_SEC = 0.6; // a line stays up this long after it is sung, before a break
const SHORT_CUE_SEC = 2.5; // shorter than this, two lines share a cue
const MERGE_CHARS = 40; // two lines of large lyric text
const WORD_SEC = 0.4; // rough time per sung word, only for estimates
const SUNG_SEC = 0.6; // the longest a word is taken to last in an estimated highlight
export const LONG_LINE_CHARS = 56; // about three lines of lyric text; longer rows are split

export const SECTION_NAMES = {
  intro: "Intro",
  verse: "Verse",
  prechorus: "Pre-chorus",
  chorus: "Chorus",
  bridge: "Bridge",
  break: "Break",
  outro: "Outro",
};

/** The music rigs each kind of section starts with. */
export const DEFAULT_SETS = {
  intro: ["VINYL_RECORD", "CASSETTE_REELS", "RADIO_DIAL", "LASER_HARP"],
  verse: ["HEADPHONES", "KEYBOARD_ROLL", "DAW_TIMELINE", "MICROPHONE", "PATCH_BAY", "GUITAR_STRINGS"],
  prechorus: ["SYNTH_KNOBS", "STEP_RING", "DRUM_KIT"],
  chorus: ["RADIAL_EQ_HALO", "EQ_LED_BARS", "OSCILLOSCOPE", "STAGE_LIGHTS", "CROWD_LIGHTS"],
  bridge: ["CHORD_PRISM", "RADIO_DIAL", "SUBWOOFER_CONE", "SOUND_TUNNEL"],
  break: ["DJ_DECKS", "DRUM_PAD_MATRIX", "MIXER_FADERS"],
  outro: ["VU_NEEDLE", "METRONOME", "VINYL_RECORD"],
};

// these start over every time, so the hook looks the same each time it returns
const REPEATS_LOOK = new Set(["prechorus", "chorus"]);
const INSTRUMENTAL = new Set(["intro", "break", "outro"]);

const round2 = (v) => Math.round(v * 100) / 100;

export function sectionKind(header) {
  const h = String(header).toLowerCase();
  if (/pre[\s-]?(chorus|hook)/.test(h)) return "prechorus";
  if (/chorus|hook|refrain/.test(h)) return "chorus";
  if (/intro/.test(h)) return "intro";
  if (/outro|ending/.test(h)) return "outro";
  if (/bridge/.test(h)) return "bridge";
  if (/break|interlude|instrumental|solo|drop/.test(h)) return "break";
  return "verse";
}

// after punctuation, or after a dash that has a space after it
const PHRASE_END = /(?<=[,.!?;:\u2026]|\s-|[\u2013\u2014])\s+|(?<=[\u3002\uff0c\uff01\uff1f\u3001])\s*/u;
const SENTENCE_END = /[.!?\u2026\u3002\uff01\uff1f\u2013\u2014]$|\s-$/u;

// a phrase with no punctuation to break at: cut between words, into even parts
function evenParts(text) {
  const words = text.split(" ");
  if (captionLength(text) <= LONG_LINE_CHARS || words.length < 2) return [text];
  const total = captionLength(text);
  let cut = 1;
  let best = Infinity;
  for (let i = 1; i < words.length; i++) {
    const off = Math.abs(captionLength(words.slice(0, i).join(" ")) - total / 2);
    if (off < best) { best = off; cut = i; }
  }
  return [...evenParts(words.slice(0, cut).join(" ")), ...evenParts(words.slice(cut).join(" "))];
}

/**
 * A pasted paragraph as sung lines: split at its punctuation, with short
 * phrases of one sentence kept together. The words are never changed. A row
 * that is already short stays as typed.
 */
export function splitLine(row) {
  if (captionLength(row) <= LONG_LINE_CHARS) return [row];
  const out = [];
  for (const phrase of row.split(PHRASE_END).filter(Boolean)) {
    const last = out[out.length - 1];
    const loneDash = /^[-\u2013\u2014]+$/.test(phrase);
    if (last && (loneDash || (!SENTENCE_END.test(last) && captionLength(`${last} ${phrase}`) <= LONG_LINE_CHARS))) out[out.length - 1] = `${last} ${phrase}`;
    else out.push(phrase);
  }
  return out.flatMap(evenParts);
}

/**
 * Reads lyrics with [Section] headers, one sung line per row (long rows are split).
 * @returns {{ sections: {kind:string, lines:number[]}[], lines: {text:string, section:number}[], notes: string[] }}
 */
export function parseSong(text) {
  const sections = [];
  const lines = [];
  const notes = [];
  let dropped = 0;
  let split = 0;
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const row = raw.replace(/\s+/g, " ").trim();
    if (!row) continue;
    const header = row.match(/^\[(.*)\]:?$/);
    if (header) {
      sections.push({ kind: sectionKind(header[1]), lines: [] });
      continue;
    }
    if (sections.length === 0) sections.push({ kind: "verse", lines: [] });
    const parts = splitLine(row);
    if (parts.length > 1) split += 1;
    for (const part of parts) {
      if (lines.length >= MAX_SONG_LINES) { dropped += 1; continue; }
      sections[sections.length - 1].lines.push(lines.length);
      lines.push({ text: part, section: sections.length - 1 });
    }
  }
  for (const s of sections) {
    if (s.lines.length === 0 && !INSTRUMENTAL.has(s.kind)) {
      notes.push(`[${SECTION_NAMES[s.kind]}] has no lines under it. Paste its words there, even when they repeat.`);
    }
  }
  if (split) notes.push(`Long ${split === 1 ? "row" : "rows"} split at the punctuation into shorter lines.`);
  if (dropped) notes.push(`Only the first ${MAX_SONG_LINES} lines were used.`);
  return { sections, lines, notes };
}

const plain = (w) => String(w).toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");

/** The recogniser's pieces ({ text, start, end }) as one entry per word. */
export function heardWords(pieces) {
  const out = [];
  for (const p of pieces) {
    const words = String(p.text).trim().split(/\s+/).map(plain).filter(Boolean);
    const span = Math.max(0, p.end - p.start) / (words.length || 1);
    words.forEach((w, i) => out.push({ w, start: p.start + span * i, end: p.start + span * (i + 1) }));
  }
  return out;
}

// how alike two words are: 2 the same, 1 nearly (one letter off, or a clipped ending)
function alike(a, b) {
  if (a === b) return 2;
  if (a.length < 4 || b.length < 3) return 0;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (l.startsWith(s) && l.length - s.length <= 2) return 1;
  if (l.length - s.length > 1) return 0;
  let i = 0;
  while (i < s.length && s[i] === l[i]) i += 1;
  const rest = s.length === l.length ? i + 1 : i;
  return s.slice(rest) === l.slice(i + 1) ? 1 : 0;
}

// best in-order pairing of typed words with heard words (weighted common subsequence)
function pair(typed, heard) {
  const n = typed.length;
  const m = heard.length;
  const score = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const s = alike(typed[i], heard[j].w);
      score[i][j] = Math.max(score[i + 1][j], score[i][j + 1], s ? s + score[i + 1][j + 1] : 0);
    }
  }
  const match = new Array(n).fill(null);
  for (let i = 0, j = 0; i < n && j < m; ) {
    const s = alike(typed[i], heard[j].w);
    if (s && score[i][j] === s + score[i + 1][j + 1]) { match[i] = heard[j]; i += 1; j += 1; }
    else if (score[i][j] === score[i + 1][j]) i += 1;
    else j += 1;
  }
  return match;
}

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/**
 * When each typed line starts and ends.
 * @param {{text:string}[]} lines
 * @param {{w:string,start:number,end:number}[]} heard  heardWords(), may be empty
 * @param {number} audioSec
 * @param {(number|null|undefined)[]} taps  start times set by hand; they win
 * @param {{estimateWords?:boolean}} options  also give tapped lines word times, worked out from their length
 * @returns {{start:number, end:number, words:number[]|null, source:"tap"|"heard"|"guess"}[]}
 */
export function timeLines(lines, heard, audioSec, taps = [], { estimateWords = false } = {}) {
  if (lines.length === 0) return [];
  const words = lines.map((l) => captionWords(l.text));
  const typed = [];
  words.forEach((ws, i) => ws.forEach((w, k) => { if (plain(w)) typed.push({ w: plain(w), i, k }); }));
  const match = pair(typed.map((t) => t.w), heard);
  const hits = lines.map(() => []);
  match.forEach((h, x) => { if (h) hits[typed[x].i].push({ k: typed[x].k, start: h.start, end: h.end }); });

  const found = lines.map((_, i) => {
    let got = hits[i];
    if (got.length === 0) return null;
    // a common word matched far from the rest of its line is a false match
    const mid = median(got.map((g) => g.start));
    got = got.filter((g) => Math.abs(g.start - mid) <= words[i].length * WORD_SEC + 2);
    const needed = Math.max(1, Math.ceil(words[i].length * 0.4));
    if (got.length < needed) return null;
    const last = got[got.length - 1];
    return {
      start: Math.max(0, got[0].start - got[0].k * WORD_SEC),
      end: last.end + (words[i].length - 1 - last.k) * WORD_SEC,
      got,
    };
  });

  const starts = lines.map((_, i) => (Number.isFinite(taps[i]) ? taps[i] : found[i]?.start ?? null));
  // lines nothing is known about share the space between their neighbours by word count
  for (let i = 0; i < starts.length; i++) {
    if (starts[i] !== null) continue;
    let j = i;
    while (j < starts.length && starts[j] === null) j += 1;
    const before = i === 0 ? 0 : found[i - 1]?.end ?? starts[i - 1] + words[i - 1].length * WORD_SEC;
    const after = j < starts.length ? starts[j] : audioSec;
    const weights = words.slice(i, j).map((w) => w.length + 1);
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    for (let k = i; k < j; k++) {
      starts[k] = before + (Math.max(0, after - before) * acc) / total;
      acc += weights[k - i];
    }
    i = j - 1;
  }
  const fixed = normalizeStarts([0, ...starts], audioSec).slice(1); // increasing, inside the song

  return lines.map((_, i) => {
    const start = fixed[i];
    const next = i + 1 < lines.length ? fixed[i + 1] : audioSec;
    const tapped = Number.isFinite(taps[i]);
    const f = found[i];
    const usable = f && Math.abs(f.start - start) <= 1.5 ? f : null;
    const end = Math.min(next, Math.max(start + MIN_CUE_SEC, usable ? usable.end : start + Math.max(1.2, words[i].length * 0.55)));
    let times = null;
    if (usable) {
      // heard words keep their times; the ones between are spread
      const known = new Map(usable.got.map((g) => [g.k, g.start]));
      times = [];
      for (let k = 0; k < words[i].length; ) {
        if (known.has(k)) { times.push(known.get(k)); k += 1; continue; }
        let j = k;
        while (j < words[i].length && !known.has(j)) j += 1;
        const from = k === 0 ? start : times[k - 1] + WORD_SEC / 2;
        const to = known.has(j) ? known.get(j) : end;
        times.push(...spreadWordStarts(words[i].slice(k, j), from, Math.max(from, to)));
        k = j;
      }
    } else if (tapped && estimateWords) {
      // the line is sung from its tap until the next one, or less before a pause
      times = spreadWordStarts(words[i], start, Math.min(next, start + words[i].length * SUNG_SEC));
    }
    return { start: round2(start), end: round2(end), words: times, source: tapped ? "tap" : usable ? "heard" : "guess" };
  });
}

/**
 * The finished sheet: one cue per line (two short lines may share one), cuts
 * every few seconds where nobody sings, and rigs chosen by section.
 * Everything else on `base` (title, accent, background, format, logo) is kept.
 * @returns {{ sheet: object|null, notes: string[] }}
 */
export function buildSong(base, song, times, audioSec, { sets = DEFAULT_SETS, upper = true, chorusBackground, verseBackground, restBackground, spares = null } = {}) {
  const { sections, lines } = song;
  if (lines.length === 0 || times.length !== lines.length || !(audioSec > 0)) return { sheet: null, notes: ["Type the lyrics and load the song first."] };
  const duration = durationFor(audioSec);
  const slots = []; // { start, end, section, kind, lines: [index] }

  const quiet = (from, to, before, after) => {
    if (to - from < MIN_CUE_SEC) return;
    // a header with no words of its own names the silence ([Intro], [Break], [Outro])
    let index = sections.findIndex((s, k) => k > before && k < after && s.lines.length === 0 && INSTRUMENTAL.has(s.kind));
    const kind = index >= 0 ? sections[index].kind : before < 0 ? "intro" : after >= sections.length ? "outro" : "break";
    if (index < 0) index = `gap-${from}`;
    const n = Math.max(1, Math.round((to - from) / (spares ? LONG_CUT_SEC : CUT_SEC)));
    for (let i = 0; i < n; i++) {
      slots.push({ start: from + ((to - from) * i) / n, end: from + ((to - from) * (i + 1)) / n, section: index, kind, lines: [] });
    }
  };

  let cursor = 0;
  lines.forEach((line, i) => {
    let start = Math.max(cursor, times[i].start - LEAD_SEC);
    if (i === 0) {
      if (start > GAP_SEC) quiet(0, start, -1, line.section);
      else start = 0;
    }
    const last = i === lines.length - 1;
    const next = last ? duration : Math.max(start + MIN_CUE_SEC, times[i + 1].start - LEAD_SEC);
    const silent = next - times[i].end > (last ? TAIL_SEC : GAP_SEC);
    const end = silent ? Math.max(start + MIN_CUE_SEC, times[i].end + HOLD_SEC) : next;
    slots.push({ start, end, section: line.section, kind: sections[line.section].kind, lines: [i] });
    if (silent) quiet(end, next, line.section, last ? sections.length : lines[i + 1].section);
    cursor = next;
  });

  // two quick lines share a cue
  for (let i = 0; i + 1 < slots.length; i++) {
    const a = slots[i];
    const b = slots[i + 1];
    if (a.lines.length !== 1 || b.lines.length !== 1 || a.section !== b.section) continue;
    if (b.start - a.end > 0.01) continue;
    if (Math.min(a.end - a.start, b.end - b.start) >= SHORT_CUE_SEC) continue;
    if (captionLength(`${lines[a.lines[0]].text} ${lines[b.lines[0]].text}`) > MERGE_CHARS) continue;
    a.end = b.end;
    a.lines.push(b.lines[0]);
    slots.splice(i + 1, 1);
  }

  const at = {}; // next rig per kind
  let section = null;
  let previous = null;
  const shown = new Set();
  // chorus rigs are kept for the chorus, so a spare never gives one away
  const kept = new Set([...(sets.chorus ?? []), ...(sets.prechorus ?? [])]);
  const cues = slots.map((slot) => {
    const set = sets[slot.kind]?.length ? sets[slot.kind] : DEFAULT_SETS[slot.kind];
    if (slot.section !== section && REPEATS_LOOK.has(slot.kind)) at[slot.kind] = 0;
    section = slot.section;
    let n = at[slot.kind] ?? 0;
    if (set[n % set.length] === previous && set.length > 1) n += 1;
    let action = set[n % set.length];
    at[slot.kind] = n + 1;
    // outside the chorus, move on to a rig not shown yet when there are spares
    if (spares && !REPEATS_LOOK.has(slot.kind) && shown.has(action)) {
      action = set.find((id) => !shown.has(id)) ?? spares.find((id) => !shown.has(id) && !kept.has(id)) ?? action;
    }
    shown.add(action);
    previous = action;
    const cue = { start: round2(slot.start), end: round2(slot.end), action, section: slot.kind }; // the section guides "auto" transitions
    if (slot.lines.length) {
      const text = slot.lines.map((i) => lines[i].text).join(" ");
      cue.caption = upper ? text.toUpperCase() : text;
      const words = slot.lines.every((i) => times[i].words) ? slot.lines.flatMap((i) => times[i].words) : null;
      if (words && words.length === captionWords(cue.caption).length) {
        let prev = cue.start;
        cue.wordStarts = words.map((t) => (prev = round2(Math.max(prev, Math.min(t, cue.end - 0.01))))).join(" ");
      }
    }
    return cue;
  });

  if (chorusBackground || verseBackground || restBackground) {
    // each part of the song stands on its own background; a pause in the middle
    // of a chorus belongs to the chorus
    const sung = (i) => slots[i]?.lines.length > 0;
    slots.forEach((slot, i) => {
      const inside = !sung(i) && sung(i - 1) && sung(i + 1) && slots[i - 1].section === slots[i + 1].section;
      const own = sung(i) ? slot : inside ? slots[i - 1] : null;
      const back = own?.kind === "chorus" ? chorusBackground : sung(i) ? verseBackground : restBackground;
      if (back && back !== base.background) cues[i].background = back;
    });
  }

  const guessed = times.filter((t) => t.source === "guess").length;
  const notes = [...song.notes];
  if (guessed) notes.push(`${guessed} line${guessed === 1 ? " has" : "s have"} a guessed time. Tap along to fix ${guessed === 1 ? "it" : "them"}.`);
  const sheet = { ...base, duration, captionStyle: "lyric" };
  delete sheet.audioStart;
  delete sheet.cues;
  sheet.cues = cues;
  // where each sung section starts and ends, for cutting a clip of one
  const spans = sections.map((s, index) => {
    const own = slots.filter((slot) => slot.section === index && slot.lines.length);
    return own.length ? { index, kind: s.kind, start: round2(own[0].start), end: round2(own[own.length - 1].end) } : null;
  }).filter(Boolean);
  return { sheet, notes, spans };
}

/**
 * A vertical sheet of just the stretch from `from` to `to` of a whole-song
 * sheet, playing that part of the song. Cues keep their rigs and captions, so
 * changes made by hand to the full video carry over.
 */
export function cutClip(sheet, from, to) {
  const length = round2(to - from);
  const cues = (sheet.cues ?? [])
    .filter((c) => Math.min(c.end, to) - Math.max(c.start, from) >= MIN_CUE_SEC)
    .map((c) => {
      const cue = { ...c, start: round2(Math.max(0, c.start - from)), end: round2(Math.min(length, c.end - from)) };
      if (c.wordStarts !== undefined) {
        const times = Array.isArray(c.wordStarts) ? c.wordStarts : String(c.wordStarts).trim().split(/[\s,]+/);
        cue.wordStarts = times.map((t) => round2(Math.max(0, Number(t) - from))).join(" ");
      }
      return cue;
    });
  if (!cues.length) return null;
  const clip = { ...sheet, duration: length, audioStart: round2(from) };
  delete clip.format;
  delete clip.cues;
  clip.cues = cues;
  return clip;
}
