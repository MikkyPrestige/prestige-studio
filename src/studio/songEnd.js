// A sheet built for one version of a song stops short when a longer one is
// loaded. This lets it play to the end: visuals with no words after the last
// cue. Pure data.

import { durationFor } from "./voTiming.js";

export const SHORT_BY_SEC = 1.5;
const CUT_SEC = 8;
const OUTRO_RIGS = ["VINYL_RECORD", "RADIAL_EQ_HALO", "CASSETTE_REELS", "OSCILLOSCOPE", "VU_NEEDLE", "MOON_WATER"];

const round2 = (v) => Math.round(v * 100) / 100;

/** Seconds of song the sheet leaves out, or 0. A clip cut from inside a song is meant to. */
export function songLeftOver(sheet, audioSec) {
  if (!sheet?.cues?.length || sheet.audioStart || !(audioSec > 0)) return 0;
  const left = durationFor(audioSec) - sheet.duration;
  return left > SHORT_BY_SEC ? round2(left) : 0;
}

/** A copy of the sheet that lasts as long as the song. */
export function extendToSong(sheet, audioSec) {
  if (!songLeftOver(sheet, audioSec)) return sheet;
  const next = structuredClone(sheet);
  const end = durationFor(audioSec);
  const from = next.duration;
  const used = new Set(next.cues.map((c) => c.action));
  const fresh = OUTRO_RIGS.filter((id) => !used.has(id));
  const rigs = fresh.length ? fresh : OUTRO_RIGS;
  // stay on whatever the sheet's own instrumentals stand on
  const back = next.cues.findLast((c) => !c.caption && c.background)?.background;
  const n = Math.max(1, Math.round((end - from) / CUT_SEC));
  for (let i = 0; i < n; i++) {
    next.cues.push({
      start: round2(from + ((end - from) * i) / n),
      end: i === n - 1 ? end : round2(from + ((end - from) * (i + 1)) / n),
      action: rigs[i % rigs.length],
      section: "outro",
      ...(back ? { background: back } : {}),
    });
  }
  next.duration = end;
  return next;
}
