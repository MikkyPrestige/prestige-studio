// Pure maths for editing cue times by dragging a block's edge on the timeline.
// No DOM. The UI feeds in the pointer's time and gets back the new start/end
// times for every cue that moves.

export const MIN_LEN = 0.3; // same floor the voiceover tools use
const EPS = 1e-6;
const round = (v, step) => Math.round(v / step) * step;
const clean = (v) => Math.round(v * 1000) / 1000;

/**
 * @param {object} o
 * @param {{start:number,end:number}[]} o.cues
 * @param {number} o.index        the cue whose edge is dragged
 * @param {"start"|"end"} o.edge
 * @param {number} o.time         where the pointer is, in seconds
 * @param {number} o.duration     clip length
 * @param {number[]} [o.points]   extra snap points (e.g. the playhead)
 * @param {number} [o.snapWindow] how close (seconds) counts as snapping; 0 = never
 * @param {number} [o.grid]       otherwise round to this many seconds
 * @returns {{ edits: {index:number,start:number,end:number}[], time:number, snapped:boolean, joint:boolean }}
 *   `edits` is empty when the move is not possible.
 */
export function dragEdge({ cues, index, edge, time, duration, points = [], snapWindow = 0, grid = 0.05 }) {
  const cue = cues[index];
  if (!cue || !Number.isFinite(time) || !(duration > 0)) return { edits: [], time: NaN, snapped: false, joint: false };
  const own = edge === "start" ? cue.start : cue.end;

  // Cues that share this edge move with it, so a cut between two cues stays a cut.
  const partners = [];
  cues.forEach((c, j) => {
    if (j === index || !c) return;
    if (edge === "end" && Math.abs(c.start - own) < EPS) partners.push(j);
    if (edge === "start" && Math.abs(c.end - own) < EPS) partners.push(j);
  });

  let lo, hi;
  if (edge === "start") {
    lo = Math.max(0, ...partners.map((j) => cues[j].start + MIN_LEN));
    hi = cue.end - MIN_LEN;
  } else {
    lo = cue.start + MIN_LEN;
    hi = Math.min(duration, ...partners.map((j) => cues[j].end - MIN_LEN));
  }
  if (lo > hi + EPS) return { edits: [], time: NaN, snapped: false, joint: false };

  // Snap to the clip's ends, other cues' edges and any extra points.
  const moving = new Set([index, ...partners]);
  let t = time;
  let snapped = false;
  if (snapWindow > 0) {
    const targets = [0, duration, ...points];
    cues.forEach((c, j) => { if (c && !moving.has(j)) targets.push(c.start, c.end); });
    let best = null;
    for (const x of targets) {
      if (!Number.isFinite(x) || x < lo - EPS || x > hi + EPS) continue;
      const d = Math.abs(x - time);
      if (d <= snapWindow && (best === null || d < best.d)) best = { x, d };
    }
    if (best) { t = best.x; snapped = true; }
  }
  if (!snapped) t = round(t, grid);
  t = clean(Math.min(hi, Math.max(lo, t)));

  const edits = [{ index, start: edge === "start" ? t : cue.start, end: edge === "end" ? t : cue.end }];
  for (const j of partners) {
    const c = cues[j];
    edits.push({ index: j, start: edge === "end" ? t : c.start, end: edge === "start" ? t : c.end });
  }
  return { edits, time: t, snapped, joint: partners.length > 0 };
}

/** A keyboard nudge: the same rules, no snapping, 10 ms precision. */
export function nudgeEdge({ cues, index, edge, delta, duration }) {
  const cue = cues[index];
  if (!cue) return { edits: [], time: NaN, snapped: false, joint: false };
  const from = edge === "start" ? cue.start : cue.end;
  return dragEdge({ cues, index, edge, time: from + delta, duration, grid: 0.01 });
}

/**
 * Writes new times into the editor's JSON. Returns the new text, or null when
 * the text is not valid JSON or does not match what was dragged (so nothing is
 * ever overwritten by mistake). `expect` lists each cue's action by index.
 */
export function applyEdits(text, edits, expect = {}) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { return null; }
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.cues) || edits.length === 0) return null;
  for (const e of edits) {
    const c = parsed.cues[e.index];
    if (!c || typeof c !== "object") return null;
    if (e.index in expect && c.action !== expect[e.index]) return null;
  }
  for (const e of edits) {
    parsed.cues[e.index].start = e.start;
    parsed.cues[e.index].end = e.end;
  }
  return JSON.stringify(parsed, null, 2);
}
