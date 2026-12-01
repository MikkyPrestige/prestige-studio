// Layout maths for the cue strip under the stage. Pure: no DOM.
//
// A cue becomes a block. Cues that overlap in time are stacked in lanes so
// every one stays visible; cues cut off by the clip's duration are drawn up to
// the end and marked; cues that start after the end are listed but not drawn
// (they never play).

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * @param {{start:number,end:number,action:string,caption?:string}[]} cues
 * @param {number} duration  clip length in seconds
 * @returns {{ blocks: object[], lanes: number, hidden: number[] }}
 *   blocks: { index, action, caption, start, end, lane, left, width, cutOff }
 *   left/width are percentages of the clip; hidden lists cue indexes that
 *   start at or after the end of the clip.
 */
export function layoutCues(cues, duration) {
  const total = Number.isFinite(duration) && duration > 0 ? duration : 1;
  const hidden = [];
  const shown = [];
  (Array.isArray(cues) ? cues : []).forEach((c, index) => {
    if (!c || !Number.isFinite(c.start) || !Number.isFinite(c.end)) return;
    if (c.start >= total) { hidden.push(index); return; }
    shown.push({ c, index });
  });

  // Greedy lane assignment in start order: the first lane whose last block has
  // ended by this block's start.
  const laneEnds = [];
  const blocks = shown
    .slice()
    .sort((a, b) => a.c.start - b.c.start || a.index - b.index)
    .map(({ c, index }) => {
      const start = Math.max(0, c.start);
      const end = Math.min(total, c.end);
      let lane = laneEnds.findIndex((e) => e <= start + 1e-9);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = end;
      return {
        index,
        action: String(c.action ?? ""),
        caption: typeof c.caption === "string" ? c.caption : "",
        start,
        end,
        lane,
        left: (start / total) * 100,
        width: Math.max(0, ((end - start) / total) * 100),
        cutOff: c.end > total + 1e-9,
      };
    })
    .sort((a, b) => a.index - b.index);

  return { blocks, lanes: Math.max(1, laneEnds.length), hidden };
}

/** Crossfade windows to shade: where a cue is easing in from the previous shot. */
export function transitionSpans(segments, duration) {
  const total = Number.isFinite(duration) && duration > 0 ? duration : 1;
  const spans = [];
  for (const seg of segments || []) {
    if (!seg.cue || !seg.hasPrev || !(seg.duration > 0)) continue;
    const start = clamp(seg.from, 0, total);
    const end = clamp(seg.from + seg.duration, 0, total);
    if (end > start) {
      spans.push({ cue: seg.cue, left: (start / total) * 100, width: ((end - start) / total) * 100 });
    }
  }
  return spans;
}

/** Ruler ticks: a "nice" step so there are at most `maxTicks` labels. */
export function rulerTicks(duration, maxTicks = 8) {
  const total = Number.isFinite(duration) && duration > 0 ? duration : 1;
  const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
  const step = steps.find((s) => total / s <= maxTicks) ?? 600;
  const ticks = [];
  for (let t = 0; t <= total + 1e-9; t += step) {
    const time = Math.round(t * 1000) / 1000;
    ticks.push({ time, left: (time / total) * 100, label: formatTick(time) });
  }
  return ticks;
}

function formatTick(t) {
  if (t >= 60) {
    const m = Math.floor(t / 60);
    const s = Math.round(t - m * 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }
  return Number.isInteger(t) ? `${t}s` : `${t.toFixed(1)}s`;
}

/** Time under a pointer: x is the offset into a track `width` pixels wide. */
export function timeFromX(x, width, duration) {
  if (!(width > 0) || !(duration > 0)) return 0;
  return clamp(x / width, 0, 1) * duration;
}
