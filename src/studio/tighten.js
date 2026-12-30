// "Tighten to the beat": moves a sheet's cuts onto the song's beat and matches
// the transitions to where the song jumps or drops. Pure: a sheet and an
// analysis (beatGrid.js) in, a new sheet and a list of changes out.

import { resolveStyle } from "./transitions.js";
import { MIN_CUE_SEC } from "./voTiming.js";

const MAX_MOVE_SEC = 0.35;
const SAME_SEC = 0.02; // closer than this is already on the beat
const LATE_SEC = 0.1; // how much later a cut may go when the word times are unknown
const LISTEN_SEC = 2; // loudness is compared this long either side of a cut
const JUMP_DB = 2;
const HITS = ["flash", "zoom"];
const HARD = new Set(["flash", "zoom", "zoomin", "whip", "glitch", "cut", "confetti"]);
const SOFT = new Set(["fade", "black", "confetti"]);

const round2 = (v) => Math.round(v * 100) / 100;

const wordTimes = (cue) => (Array.isArray(cue.wordStarts) ? cue.wordStarts : String(cue.wordStarts ?? "").split(/[\s,]+/).filter(Boolean)).map(Number).filter(Number.isFinite);

/**
 * @returns {{ sheet, moved:{cue,from,to}[], unclear:number, styled:{cue,style,kind}[] }}
 *   `cue` numbers count from 1 in the sheet's own order.
 */
export function tighten(sheet, song, { cuts = true, transitions = true } = {}) {
  const next = structuredClone(sheet);
  const cues = next.cues ?? [];
  const order = cues.map((cue, i) => ({ cue, n: i + 1 })).sort((a, b) => a.cue.start - b.cue.start);
  const audioStart = Number(sheet.audioStart) || 0;
  const moved = [];
  const styled = [];
  let unclear = 0;

  for (let i = 1; cuts && i < order.length; i++) {
    const { cue, n } = order[i];
    const prev = order[i - 1].cue;
    const at = cue.start + audioStart;
    if (!song.clear.some(([a, b]) => at >= a && at <= b)) { unclear++; continue; }
    let to = song.phase + Math.round((at - song.phase) / song.period) * song.period - audioStart;
    // never land after the line has started
    const limit = wordTimes(cue)[0] ?? cue.start + LATE_SEC;
    if (to > limit) to -= song.period;
    to = round2(Math.min(to, limit));
    if (Math.abs(to - cue.start) < SAME_SEC || Math.abs(to - cue.start) > MAX_MOVE_SEC) continue;
    const joined = Math.abs(prev.end - cue.start) < 0.011;
    const lastWord = wordTimes(prev).pop() ?? -Infinity;
    if (to - prev.start < MIN_CUE_SEC || cue.end - to < MIN_CUE_SEC || lastWord >= to || (!joined && to < prev.end)) continue;
    moved.push({ cue: n, from: cue.start, to });
    if (joined) prev.end = to;
    cue.start = to;
  }

  let hits = 0;
  for (let i = 1; transitions && i < order.length; i++) {
    const { cue, n } = order[i];
    const at = cue.start + audioStart;
    const before = song.loudness(at - LISTEN_SEC, at);
    const after = song.loudness(at, at + LISTEN_SEC);
    if (!(before > 0 && after > 0)) continue;
    const db = 20 * Math.log10(after / before);
    const now = resolveStyle(cue, sheet.transitionStyle, i);
    let style = null;
    if (db >= JUMP_DB && !HARD.has(now)) style = HITS[hits++ % HITS.length];
    else if (db <= -JUMP_DB && !SOFT.has(now)) style = "fade";
    if (!style) continue;
    cue.transitionStyle = style;
    styled.push({ cue: n, style, kind: db > 0 ? "hit" : "soft" });
  }

  return { sheet: next, moved, unclear, styled };
}
