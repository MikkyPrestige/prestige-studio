// Sets a sheet's pace from its song: chorus and loud lines punch in on a beat,
// quiet ones drift closer, and the last chorus can change rig at the punch.
// Loudness is judged against the song's own middle, not a fixed level, and a
// chorus is known by its mark or by its lines coming back, since a chorus is
// not always the loudest part. Pure.

import { ACTION_REGISTRY } from "./actions.js";
import { DEFAULT_SETS } from "./songBuild.js";

const LOUD = 1.1; // against the middle cue
const QUIET = 0.8;
const MIN_PUNCH_CUE_SEC = 2.2;
const MIN_HALF_SEC = 0.9;
const SECOND_RIG_LINES = 8; // a chorus or so, at the very end of the last one
// where a second rig is looked for, the liveliest kind of section first
const SPARE_FROM = ["chorus", "break", "prechorus", "bridge", "verse"];

const round2 = (v) => Math.round(v * 100) / 100;
const isMusic = (id) => ACTION_REGISTRY[id]?.category === "music";

/**
 * @returns {{ sheet, punched:{cue,at}[], swapped:{cue,rig}[], drifted:{cue}[] }}
 *   `cue` numbers count from 1 in the sheet's own order.
 */
export function pace(sheet, song, { punches = true, secondRig = true } = {}) {
  const next = structuredClone(sheet);
  const cues = next.cues ?? [];
  const order = cues.map((cue, i) => ({ cue, n: i + 1 })).sort((a, b) => a.cue.start - b.cue.start);
  const punched = [];
  const swapped = [];
  const drifted = [];
  if (!punches) return { sheet: next, punched, swapped, drifted };
  for (const { cue } of order) { delete cue.punch; delete cue.punchRig; delete cue.drift; }

  const audioStart = Number(sheet.audioStart) || 0;
  for (const item of order) item.level = song.loudness(item.cue.start + audioStart, item.cue.end + audioStart);
  const heard = order.map((o) => o.level).filter((v) => v > 0).sort((a, b) => a - b);
  const middle = heard[Math.floor(heard.length / 2)];
  if (!middle) return { sheet: next, punched, swapped, drifted };
  const chorus = choruses(order);
  for (const item of order) {
    item.loud = item.level > 0 && (item.cue.section === "drop" || chorus.all.has(item) || item.level >= middle * LOUD);
    item.quiet = !item.loud && item.level > 0 && item.level <= middle * QUIET;
  }

  // A produced song keeps its tempo, so the beat is held across faint parts
  // that lie between clear ones. Where less than half of that span was clear
  // (strings, a loose live feel), only the clear parts are trusted.
  const span = song.clear.length ? [song.clear[0][0], song.clear.at(-1)[1]] : null;
  const heardFor = song.clear.reduce((sum, [a, b]) => sum + b - a, 0);
  const held = !span ? [] : heardFor >= (span[1] - span[0]) / 2 ? [span] : song.clear;

  for (const item of order) {
    const { cue, n } = item;
    if (item.quiet) { cue.drift = true; drifted.push({ cue: n }); }
    if (!item.loud || !held.length || cue.end - cue.start < MIN_PUNCH_CUE_SEC) continue;
    const middleSec = (cue.start + cue.end) / 2 + audioStart;
    const beat = song.beatNear(middleSec);
    const at = round2(beat - audioStart);
    if (!held.some(([a, b]) => beat >= a && beat <= b) || at - cue.start < MIN_HALF_SEC || cue.end - at < MIN_HALF_SEC) continue;
    cue.punch = at;
    punched.push({ cue: n, at });
  }

  if (secondRig) {
    const used = new Set(cues.map((c) => c.action));
    const spare = [...new Set(SPARE_FROM.flatMap((kind) => DEFAULT_SETS[kind]))].filter((id) => !used.has(id));
    let k = 0;
    for (const { cue, n } of chorus.last.slice(-SECOND_RIG_LINES)) {
      if (cue.punch === undefined || !isMusic(cue.action) || k >= spare.length) continue;
      cue.punchRig = spare[k++];
      swapped.push({ cue: n, rig: cue.punchRig });
    }
  }
  return { sheet: next, punched, swapped, drifted };
}

// Cues marked as chorus; without any marks, runs of three or more lines that
// each come back elsewhere (two, if no longer run exists).
function choruses(order) {
  const marked = order.some((o) => o.cue.section);
  const line = (o) => String(o.cue.caption ?? "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const times = new Map();
  for (const o of order) times.set(line(o), (times.get(line(o)) ?? 0) + 1);
  // a line said twice running is a hook if it opens the song, or if nothing
  // that comes back follows it
  const repeats = (o) => o !== undefined && line(o) !== "" && times.get(line(o)) > 1;
  const hook = new Set();
  for (let i = 0; i + 1 < order.length; i++) {
    if (line(order[i]) !== line(order[i + 1])) continue;
    let after = i + 1;
    while (order[after + 1] && line(order[after + 1]) === line(order[i])) after++;
    if (i === 0 || !repeats(order[after + 1])) for (let k = i; k <= after; k++) hook.add(order[k]);
    i = after - 1;
  }
  const is = (o) => (marked ? o.cue.section === "chorus" : line(o) !== "" && times.get(line(o)) > 1 && !hook.has(o));

  const runs = [];
  order.forEach((o, i) => {
    if (!is(o)) return;
    if (i > 0 && is(order[i - 1])) runs.at(-1).push(o);
    else runs.push([o]);
  });
  const long = marked ? runs : runs.filter((r) => r.length >= 3);
  const found = long.length ? long : runs.filter((r) => r.length >= 2);
  return { all: new Set(found.flat()), last: found.at(-1) ?? [] };
}

const PACE_KEYS = ["punch", "punchRig", "drift"];

/** True when pacing would change nothing: the sheet's cues already carry it. */
export const samePace = (before, after) =>
  (before.cues ?? []).every((cue, i) => PACE_KEYS.every((k) => cue[k] === after.cues[i][k]));
