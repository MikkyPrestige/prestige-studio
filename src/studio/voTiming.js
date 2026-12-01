// Times a cue sheet to a voiceover. Pure: no DOM, no audio output.
//
// The idea: each cue is one line of the voiceover, in order. The cue that
// shows a line should start when the line starts, so the cue boundaries are
// the moments the next line begins. Two ways to find them: detect the pauses
// between lines, or let the person tap along while it plays. Either way the
// result is a list of cue start times that the person can still adjust.

export const MIN_CUE_SEC = 0.3; // keep every cue long enough to be seen
export const MIN_PAUSE_SEC = 0.2; // shorter gaps are breaths or commas, not line breaks
export const LEAD_SEC = 0.1; // a cue starts a touch before its line does

const round2 = (v) => Math.round(v * 100) / 100;

/** Loudness (RMS) per hop across all channels, one value per `hopSec`. */
export function frameLevels(audioBuffer, hopSec = 0.02) {
  const sr = audioBuffer.sampleRate;
  const len = audioBuffer.length;
  const chans = Math.max(1, audioBuffer.numberOfChannels);
  const data = [];
  for (let c = 0; c < chans; c++) data.push(audioBuffer.getChannelData(c));
  const hop = Math.max(1, Math.round(hopSec * sr));
  const n = Math.ceil(len / hop);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = i * hop;
    const b = Math.min(len, a + hop);
    let sum = 0;
    for (let c = 0; c < chans; c++) {
      const d = data[c];
      for (let j = a; j < b; j++) sum += d[j] * d[j];
    }
    out[i] = b > a ? Math.sqrt(sum / ((b - a) * chans)) : 0;
  }
  return out;
}

/** Peak level per bin, 0..1, for drawing a waveform. */
export function waveformPeaks(audioBuffer, bins) {
  const len = audioBuffer.length;
  const chans = Math.max(1, audioBuffer.numberOfChannels);
  const out = new Float32Array(Math.max(1, bins));
  const per = len / out.length;
  let max = 0;
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * per);
    const b = Math.max(a + 1, Math.min(len, Math.floor((i + 1) * per)));
    const step = Math.max(1, Math.floor((b - a) / 200)); // sample at most ~200 points per bin
    let peak = 0;
    for (let c = 0; c < chans; c++) {
      const d = audioBuffer.getChannelData(c);
      for (let j = a; j < b; j += step) {
        const v = Math.abs(d[j]);
        if (v > peak) peak = v;
      }
    }
    out[i] = peak;
    if (peak > max) max = peak;
  }
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] /= max;
  return out;
}

/**
 * Finds the pauses between spoken parts.
 * A frame is silent when it is under a tenth (about -20 dB) of the typical
 * speech level (the 90th percentile of the loudness, so a few loud hits do not
 * raise the bar). Silence before the first speech and after the last is not a
 * pause: it is just the start and end of the recording.
 *
 * @returns {{ pauses: {start:number,end:number,length:number}[], speechStart: number|null, speechEnd: number|null }}
 */
export function detectPauses(levels, hopSec = 0.02, { minPause = MIN_PAUSE_SEC, ratio = 0.1 } = {}) {
  const none = { pauses: [], speechStart: null, speechEnd: null };
  if (!levels || levels.length === 0) return none;
  const sorted = Float32Array.from(levels).sort();
  const ref = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];
  if (!(ref > 1e-4)) return none; // silence, or too quiet to tell
  const threshold = ref * ratio;

  let first = -1;
  let last = -1;
  for (let i = 0; i < levels.length; i++) {
    if (levels[i] >= threshold) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 0) return none;

  const pauses = [];
  let runStart = -1;
  for (let i = first; i <= last + 1; i++) {
    const silent = i <= last && levels[i] < threshold;
    if (silent && runStart < 0) runStart = i;
    if (!silent && runStart >= 0) {
      const start = runStart * hopSec;
      const end = i * hopSec;
      if (end - start >= minPause - 1e-9) pauses.push({ start, end, length: end - start });
      runStart = -1;
    }
  }
  return { pauses, speechStart: first * hopSec, speechEnd: (last + 1) * hopSec };
}

/**
 * Chooses where `cueCount` cues should start. The first starts at 0. Each
 * later one starts just before the line that follows one of the longest
 * pauses. If the audio has fewer pauses than needed, the longest stretches
 * are split evenly to make up the number.
 * @returns {{ starts: number[], found: number, filled: number }}
 */
export function proposeStarts(pauses, cueCount, duration) {
  const n = Math.max(1, Math.floor(cueCount));
  if (n === 1) return { starts: [0], found: 0, filled: 0 };
  const need = n - 1;
  const chosen = pauses
    .slice()
    .sort((a, b) => b.length - a.length || a.start - b.start)
    .slice(0, need)
    .map((p) => Math.max(p.start, p.end - Math.min(LEAD_SEC, p.length / 2)));
  const found = chosen.length;

  const points = [0, ...chosen.sort((a, b) => a - b)];
  while (points.length < n) {
    // Split the longest remaining stretch in half.
    const edges = [...points, duration];
    let widest = 0;
    for (let i = 1; i < points.length; i++) {
      if (edges[i + 1] - edges[i] > edges[widest + 1] - edges[widest]) widest = i;
    }
    points.splice(widest + 1, 0, (edges[widest] + edges[widest + 1]) / 2);
  }
  return { starts: normalizeStarts(points, duration), found, filled: need - found };
}

/**
 * Cue starts from tap times: the first cue starts at 0 and each tap starts the
 * next cue. Cues that have not been tapped yet are NaN.
 */
export function startsFromTaps(taps, cueCount, duration) {
  const n = Math.max(1, Math.floor(cueCount));
  const tapped = normalizeStarts([0, ...taps.slice(0, n - 1)], duration);
  return [...tapped, ...Array(n - tapped.length).fill(Number.NaN)];
}

/**
 * Makes a list of cue starts usable: the first is 0, they increase, each cue
 * is at least `minLen` long and the last one still fits inside `duration`.
 * Rounded to 10 ms. If the clip is too short to fit them, they are spread evenly.
 */
export function normalizeStarts(starts, duration, minLen = MIN_CUE_SEC) {
  const n = starts.length;
  if (n === 0) return [];
  if (!(duration > 0) || duration < n * minLen) {
    return starts.map((_, i) => round2((i * (duration > 0 ? duration : n * minLen)) / n));
  }
  const s = starts.map((v) => (Number.isFinite(v) ? v : 0));
  s[0] = 0;
  for (let i = 1; i < n; i++) s[i] = Math.max(s[i], s[i - 1] + minLen);
  for (let i = n - 1; i >= 1; i--) s[i] = Math.min(s[i], duration - minLen * (n - i));
  for (let i = 1; i < n; i++) s[i] = Math.max(s[i], s[i - 1] + minLen); // forward pass again after clamping
  return s.map(round2);
}

/** A clip length that holds the whole voiceover: rounded up to 0.1 s. */
export function durationFor(audioSeconds) {
  return Math.max(0.1, Math.ceil(audioSeconds * 10 - 1e-9) / 10);
}

/**
 * Returns a copy of the sheet with cue i starting at starts[i] and ending where
 * the next begins (the last one at `duration`). Cues keep their order in the
 * list, so cue i is line i. Everything else about the cues is left alone.
 * @returns {object|null} null if the sheet has no cues list or the counts differ
 */
export function applyStarts(sheet, starts, duration) {
  if (!sheet || typeof sheet !== "object" || !Array.isArray(sheet.cues)) return null;
  if (starts.length !== sheet.cues.length) return null;
  const copy = JSON.parse(JSON.stringify(sheet));
  copy.duration = round2(duration);
  copy.cues = copy.cues.map((cue, i) => ({
    ...cue,
    start: round2(starts[i]),
    end: round2(i + 1 < starts.length ? starts[i + 1] : duration),
  }));
  return copy;
}
