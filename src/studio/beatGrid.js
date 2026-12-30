// Finds the beat of a song and how loud it is, so cuts can land on the beat
// and transitions can follow the loudness. Pure: takes plain samples.

const HOP_SEC = 0.0116;
const BPM_MIN = 80;
const BPM_MAX = 160;
const PHASE_STEP = 0.01;
const WINDOW_SEC = 16;
const MIN_STRENGTH = 2; // on-beat onsets against the average of all offsets
const MAX_DRIFT_SEC = 0.07; // a stretch whose beat sits further off than this is not trusted

/** Average of the channels, thinned to about 22 kHz. */
export function monoSamples(buffer) {
  const step = Math.max(1, Math.round(buffer.sampleRate / 22050));
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  const out = new Float32Array(Math.floor(buffer.length / step));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (const data of channels) for (let k = 0; k < step; k++) sum += data[i * step + k];
    out[i] = sum / (step * channels.length);
  }
  return { samples: out, sampleRate: buffer.sampleRate / step };
}

// How suddenly the sound gets louder in each frame, counting the low end (kick,
// bass) and the top (snare, claps) apart so one does not hide the other.
function onsets(samples, sampleRate) {
  const hop = Math.round(HOP_SEC * sampleRate);
  const size = hop * 2;
  const count = Math.max(0, Math.floor((samples.length - size) / hop));
  const smooth = 1 - Math.exp((-2 * Math.PI * 180) / sampleRate);
  const low = new Float32Array(samples.length);
  for (let i = 0, y = 0; i < samples.length; i++) low[i] = y += (samples[i] - y) * smooth;
  const rise = new Float32Array(count);
  const level = new Float32Array(count);
  let before = [0, 0];
  for (let f = 0; f < count; f++) {
    let l = 0, h = 0, all = 0;
    for (let i = f * hop; i < f * hop + size; i++) {
      const d = samples[i] - (samples[i - 1] ?? 0);
      l += low[i] * low[i];
      h += d * d;
      all += samples[i] * samples[i];
    }
    const now = [Math.log1p((1000 * l) / size), Math.log1p((1000 * h) / size)];
    rise[f] = Math.max(0, now[0] - before[0]) + Math.max(0, now[1] - before[1]);
    level[f] = Math.sqrt(all / size);
    before = now;
  }
  // only what stands above the half second around it
  const reach = Math.round(0.25 / HOP_SEC);
  const out = new Float32Array(count);
  for (let f = 0; f < count; f++) {
    let sum = 0, n = 0;
    for (let k = Math.max(0, f - reach); k <= Math.min(count - 1, f + reach); k++) { sum += rise[k]; n++; }
    out[f] = Math.max(0, rise[f] - sum / n);
  }
  return { flux: out, level, hop: hop / sampleRate, offset: size / 2 / sampleRate };
}

// mean onset strength under a grid of beats within [from, to)
function gridScore({ flux, hop, offset }, period, phase, from, to) {
  let sum = 0, n = 0;
  for (let t = phase + Math.ceil((from - phase) / period) * period; t < to; t += period) {
    const x = (t - offset) / hop;
    const i = Math.floor(x);
    if (i < 0 || i + 1 >= flux.length) continue;
    sum += flux[i] + (flux[i + 1] - flux[i]) * (x - i);
    n++;
  }
  return n ? sum / n : 0;
}

function bestPhase(o, period, from, to) {
  let best = 0, phase = 0, total = 0, n = 0;
  for (let p = 0; p < period; p += PHASE_STEP) {
    const s = gridScore(o, period, p, from, to);
    total += s;
    n++;
    if (s > best) { best = s; phase = p; }
  }
  return { phase, score: best, mean: total / n };
}

/**
 * The song's beat and loudness.
 * @returns {{ bpm:number, period:number, phase:number, clear:[number,number][],
 *             loudness:(from:number,to:number)=>number }}
 *   `clear` lists the stretches, in seconds, where the beat can be trusted.
 */
export function analyseSong(samples, sampleRate) {
  const o = onsets(samples, sampleRate);
  const duration = samples.length / sampleRate;
  let found = { score: 0, bpm: 120, phase: 0 };
  const tryBpm = (bpm) => {
    const hit = bestPhase(o, 60 / bpm, 0, duration);
    if (hit.score > found.score) found = { score: hit.score, bpm, phase: hit.phase };
  };
  // tempo drifts out of step over a whole song, so a coarse sweep on the opening then a fine one
  const opening = Math.min(duration, 40);
  let coarse = { score: 0, bpm: 120 };
  for (let bpm = BPM_MIN; bpm <= BPM_MAX; bpm += 0.25) {
    const { score } = bestPhase(o, 60 / bpm, 0, opening);
    if (score > coarse.score) coarse = { score, bpm };
  }
  for (let bpm = coarse.bpm - 0.3; bpm <= coarse.bpm + 0.3; bpm += 0.05) tryBpm(bpm);
  const period = 60 / found.bpm;

  const clear = [];
  for (let from = 0; from < duration; from += WINDOW_SEC / 2) {
    const to = Math.min(duration, from + WINDOW_SEC / 2);
    const mid = (from + to) / 2;
    const a = Math.max(0, mid - WINDOW_SEC / 2);
    const local = bestPhase(o, period, a, a + WINDOW_SEC);
    const gap = Math.abs(local.phase - found.phase);
    const drift = Math.min(gap, period - gap);
    if (local.mean > 0 && local.score / local.mean >= MIN_STRENGTH && drift <= MAX_DRIFT_SEC) {
      const last = clear[clear.length - 1];
      if (last && last[1] >= from) last[1] = to;
      else clear.push([from, to]);
    }
  }

  const loudness = (from, to) => {
    const a = Math.max(0, Math.floor((from - o.offset) / o.hop));
    const b = Math.min(o.level.length, Math.ceil((to - o.offset) / o.hop));
    let sum = 0;
    for (let i = a; i < b; i++) sum += o.level[i] ** 2;
    return b > a ? Math.sqrt(sum / (b - a)) : 0;
  };
  return { bpm: found.bpm, period, phase: found.phase, clear, loudness };
}
