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
  // that lie between two parts where it was heard clearly.
  const held = song.clear.length ? [song.clear[0][0], song.clear.at(-1)[1]] : null;

  for (const item of order) {
    const { cue, n } = item;
    if (item.quiet) { cue.drift = true; drifted.push({ cue: n }); }
    if (!item.loud || !held || cue.end - cue.start < MIN_PUNCH_CUE_SEC) continue;
    const middleSec = (cue.start + cue.end) / 2 + audioStart;
    const beat = song.phase + Math.round((middleSec - song.phase) / song.period) * song.period;
    const at = round2(beat - audioStart);
    if (beat < held[0] || beat > held[1] || at - cue.start < MIN_HALF_SEC || cue.end - at < MIN_HALF_SEC) continue;
    cue.punch = at;
    punched.push({ cue: n, at });
  }

  if (secondRig) {
    const used = new Set(cues.map((c) => c.action));
    const spare = [...new Set(SPARE_FROM.flatMap((kind) => DEFAULT_SETS[kind]))].filter((id) => !used.has(id));
    let k = 0;
    for (const { cue, n } of chorus.last) {
      if (cue.punch === undefined || !isMusic(cue.action) || k >= spare.length) continue;
      cue.punchRig = spare[k++];
      swapped.push({ cue: n, rig: cue.punchRig });
    }
  }
  return { sheet: next, punched, swapped, drifted };
}

// Cues marked as chorus; without any marks, runs of three or more lines that
// each come back elsewhere (two, if no longer run exists). A line chanted twice
// in a row is a hook over an intro or outro, not part of a chorus.
function choruses(order) {
  const marked = order.some((o) => o.cue.section);
  const line = (o) => String(o.cue.caption ?? "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const times = new Map();
  for (const o of order) times.set(line(o), (times.get(line(o)) ?? 0) + 1);
  const chanted = new Set();
  order.forEach((o, i) => {
    if (i > 0 && line(o) === line(order[i - 1])) chanted.add(o).add(order[i - 1]);
  });
  const is = (o) => (marked ? o.cue.section === "chorus" : line(o) !== "" && times.get(line(o)) > 1 && !chanted.has(o));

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
