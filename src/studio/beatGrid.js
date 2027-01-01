// Finds the beat of a song and how loud it is, so cuts can land on the beat
// and transitions can follow the loudness. Pure: takes plain samples.

const HOP_SEC = 0.0116;
const BPM_MIN = 60;
const BPM_MAX = 190;
const BPM_USUAL = 115; // between two readings of a song, the one nearer this is likelier
const BPM_SPREAD = 0.6; // in octaves
const PHASE_STEP = 0.01;
const WINDOW_SEC = 16;
const MIN_STRENGTH = 2; // on-beat onsets against the average of all offsets
// Scattered hits can line up by luck, so a real beat must also fit clearly
// better than tempos that have nothing to do with the song's.
const MIN_CONTRAST = 1.25;
const OTHER_TEMPOS = [0.83, 0.89, 1.13, 1.21];
// The half beat is taken as the beat when it comes close to or beats it: its
// share of the low end times its share of the whole, over the whole song.
const HALF_BEAT_LEAD = 0.92;
const STEP_SEC = WINDOW_SEC / 2;
const TEMPO_CREEP = 0.025; // how far a stretch may run faster or slower than the whole song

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
  const thud = new Float32Array(count); // the low end on its own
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
    thud[f] = Math.max(0, now[0] - before[0]);
    rise[f] = thud[f] + Math.max(0, now[1] - before[1]);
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
  return { flux: out, thud, level, hop: hop / sampleRate, offset: size / 2 / sampleRate };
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

const near = (o, period, from, to, step) => {
  let best = { score: 0, mean: 0, phase: 0, period };
  for (let k = 1 - TEMPO_CREEP; k <= 1 + TEMPO_CREEP; k += step) {
    const hit = bestPhase(o, period * k, from, to);
    if (hit.score > best.score) best = { ...hit, period: period * k };
  }
  return best;
};

// Stretches are read one at a time, so one can settle on the off-beat. Working
// out from the surest one, each keeps to the beat its neighbour carries on to.
function holdTogether(o, stretches) {
  const surest = stretches.reduce((best, s, i) => (s.heard && s.sure > (stretches[best]?.sure ?? 0) ? i : best), 0);
  const follow = (i, from) => {
    const s = stretches[i];
    const last = stretches[from];
    if (!s.heard) { s.phase = last.phase; s.period = last.period; return; }
    const at = (s.from + s.to) / 2;
    const carried = last.phase + Math.round((at - last.phase) / last.period) * last.period;
    const off = (((s.phase - carried) % s.period) + s.period * 1.5) % s.period - s.period / 2;
    if (Math.abs(off) <= s.period / 4) return;
    let best = { score: -1, phase: s.phase };
    for (let shift = -s.period / 8; shift <= s.period / 8; shift += PHASE_STEP) {
      const score = gridScore(o, s.period, carried + shift, s.from, s.to);
      if (score > best.score) best = { score, phase: carried + shift };
    }
    s.phase = best.phase;
  };
  for (let i = surest + 1; i < stretches.length; i++) follow(i, i - 1);
  for (let i = surest - 1; i >= 0; i--) follow(i, i + 1);
}

// Off-beat hats can outshine the beat itself, so over the whole song the two
// half-beat positions are weighed again, by the low end and by everything.
function settleHalfBeat(o, stretches) {
  const low = { flux: o.thud, hop: o.hop, offset: o.offset };
  const total = (grid, lead) => stretches.filter((s) => s.heard)
    .reduce((sum, s) => sum + gridScore(grid, s.period, s.phase + lead * s.period, s.from, s.to), 0);
  const share = (grid) => total(grid, 0.5) / (total(grid, 0) || 1);
  if (share(low) * share(o) > HALF_BEAT_LEAD) for (const s of stretches) s.phase += s.period / 2;
}

// The tempo that stands out most through the whole song. A beat also shows at
// half and double its speed, so those count toward it, and very slow or very
// fast readings are marked down.
function roughTempo(o, duration) {
  const length = Math.min(12, duration);
  const stands = new Map();
  const standing = (bpm) => {
    if (!stands.has(bpm)) {
      let total = 0;
      for (let from = 0; from + length <= duration; from += length) {
        const hit = bestPhase(o, 60 / bpm, from, from + length);
        total += hit.score - hit.mean;
      }
      stands.set(bpm, total);
    }
    return stands.get(bpm);
  };
  let best = { bpm: 120, score: 0 };
  for (let bpm = BPM_MIN; bpm <= BPM_MAX; bpm += 0.5) {
    const octaves = Math.log2(bpm / BPM_USUAL) / BPM_SPREAD;
    const score = (standing(bpm) + 0.5 * standing(bpm / 2) + 0.5 * standing(bpm * 2)) * Math.exp(-0.5 * octaves * octaves);
    if (score > best.score) best = { bpm, score };
  }
  return best.bpm;
}

/** The same song with its beat moved half a beat, for when it was heard on the off-beat. */
export function halfBeatLater(song) {
  return { ...song, beatNear: (t) => song.beatNear(t - song.periodAt(t) / 2) + song.periodAt(t) / 2 };
}

/**
 * The song's beat and loudness.
 * @returns {{ bpm:number, period:number, phase:number, clear:[number,number][],
 *             loudness:(from:number,to:number)=>number,
 *             beatNear:(t:number)=>number, periodAt:(t:number)=>number }}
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
  // tempo drifts out of step over a whole song, so a rough reading then a fine one
  const rough = roughTempo(o, duration);
  for (let bpm = rough - 0.5; bpm <= rough + 0.5; bpm += 0.05) tryBpm(bpm);
  const period = 60 / found.bpm;

  // Many songs creep a little faster or slower as they go, so each stretch
  // gets its own tempo and beat, close to the song's.
  const stretches = [];
  for (let from = 0; from < duration; from += STEP_SEC) {
    const to = Math.min(duration, from + STEP_SEC);
    const a = Math.max(0, Math.min((from + to) / 2 - WINDOW_SEC / 2, duration - WINDOW_SEC));
    const local = near(o, period, a, a + WINDOW_SEC, 0.001);
    const other = Math.max(...OTHER_TEMPOS.map((m) => near(o, period * m, a, a + WINDOW_SEC, 0.002).score));
    const heard = local.mean > 0 && local.score / local.mean >= MIN_STRENGTH && local.score >= MIN_CONTRAST * other;
    stretches.push({ from, to, phase: local.phase, period: local.period, heard, sure: local.score / (other || 1) });
  }

  holdTogether(o, stretches);
  settleHalfBeat(o, stretches);

  const clear = [];
  for (const s of stretches.filter((x) => x.heard)) {
    const last = clear[clear.length - 1];
    if (last && last[1] >= s.from) last[1] = s.to;
    else clear.push([s.from, s.to]);
  }

  // the stretch holding `t`, or the nearest one whose beat was heard
  const around = (t) => {
    const heard = stretches.filter((s) => s.heard);
    const off = (s) => Math.max(s.from - t, t - s.to, 0);
    return (heard.length ? heard : stretches).reduce((best, s) => (off(s) < off(best) ? s : best));
  };
  const beatNear = (t) => {
    const s = around(t);
    return s.phase + Math.round((t - s.phase) / s.period) * s.period;
  };
  const periodAt = (t) => around(t).period;

  const loudness = (from, to) => {
    const a = Math.max(0, Math.floor((from - o.offset) / o.hop));
    const b = Math.min(o.level.length, Math.ceil((to - o.offset) / o.hop));
    let sum = 0;
    for (let i = a; i < b; i++) sum += o.level[i] ** 2;
    return b > a ? Math.sqrt(sum / (b - a)) : 0;
  };
  return { bpm: found.bpm, period, phase: found.phase, clear, loudness, beatNear, periodAt };
}
