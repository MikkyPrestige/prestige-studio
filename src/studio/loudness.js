// How loud a voiceover is, and how much to raise it for the export ("Louder voice").
//
// Loudness is measured the way broadcasters and the social platforms do: ITU-R BS.1770
// integrated loudness in LUFS (K-weighted, 400 ms blocks, quiet parts gated out), so a
// pause does not make a voice look quieter than it sounds. The raise is a plain gain:
// the voice keeps its dynamics, it is only louder. It never lowers anything, it stops
// 1 dB below full scale so it cannot clip, and it never raises more than 12 dB, so a
// very quiet recording is not turned into a wall of noise.

export const TARGET_LUFS = -16;
export const PEAK_CEILING_DB = -1;
export const MAX_BOOST_DB = 12;
export const LOUDER_KEY = "prestige-studio/louder-voice";

const OFFSET = -0.691;
const BLOCK_SEC = 0.4;
const HOP_SEC = 0.1;
const ABSOLUTE_GATE = -70;
const RELATIVE_GATE = -10;

/** The two K-weighting filters for a sample rate (the same formulas libebur128 uses). */
export function kWeighting(fs) {
  const shelf = (() => {
    const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
    const K = Math.tan((Math.PI * f0) / fs);
    const Vh = 10 ** (G / 20);
    const Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K;
    return {
      b: [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0],
      a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0],
    };
  })();
  const highpass = (() => {
    const f0 = 38.13547087602444, Q = 0.5003270373238773;
    const K = Math.tan((Math.PI * f0) / fs);
    const a0 = 1 + K / Q + K * K;
    return { b: [1, -2, 1], a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0] };
  })();
  return [shelf, highpass];
}

/**
 * Integrated loudness (LUFS) and sample peak (dBFS) of up to two channels.
 * `channels` are Float32Arrays of the same length. Silence gives lufs = -Infinity.
 */
export function measureLoudness(channels, sampleRate) {
  const chs = channels.slice(0, 2);
  let peak = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > peak) peak = v; }
  const peakDb = peak > 0 ? 20 * Math.log10(peak) : -Infinity;

  const hop = Math.max(1, Math.round(HOP_SEC * sampleRate));
  const per = Math.round(BLOCK_SEC / HOP_SEC);
  const length = chs.length ? chs[0].length : 0;
  const segments = Math.floor(length / hop);
  if (segments < per) return { lufs: -Infinity, peakDb };

  // Energy of the K-weighted signal per 100 ms segment, summed over the channels.
  const energy = new Float64Array(segments);
  const [shelf, high] = kWeighting(sampleRate);
  for (const c of chs) {
    let s1x1 = 0, s1x2 = 0, s1y1 = 0, s1y2 = 0, s2x1 = 0, s2x2 = 0, s2y1 = 0, s2y2 = 0;
    for (let seg = 0; seg < segments; seg++) {
      let sum = 0;
      const end = (seg + 1) * hop;
      for (let i = seg * hop; i < end; i++) {
        const x = c[i];
        const y1 = shelf.b[0] * x + shelf.b[1] * s1x1 + shelf.b[2] * s1x2 - shelf.a[0] * s1y1 - shelf.a[1] * s1y2;
        s1x2 = s1x1; s1x1 = x; s1y2 = s1y1; s1y1 = y1;
        const y2 = high.b[0] * y1 + high.b[1] * s2x1 + high.b[2] * s2x2 - high.a[0] * s2y1 - high.a[1] * s2y2;
        s2x2 = s2x1; s2x1 = y1; s2y2 = s2y1; s2y1 = y2;
        sum += y2 * y2;
      }
      energy[seg] += sum;
    }
  }

  // 400 ms blocks, one every 100 ms (75% overlap): mean-square power of each.
  const blocks = segments - per + 1;
  const power = new Float64Array(blocks);
  for (let j = 0; j < blocks; j++) {
    let e = 0;
    for (let k = 0; k < per; k++) e += energy[j + k];
    power[j] = e / (per * hop);
  }
  const toLufs = (z) => OFFSET + 10 * Math.log10(z);
  const meanAbove = (limit) => {
    let sum = 0, n = 0;
    for (let j = 0; j < blocks; j++) if (power[j] > 0 && toLufs(power[j]) > limit) { sum += power[j]; n++; }
    return n ? sum / n : 0;
  };
  const ungated = meanAbove(ABSOLUTE_GATE);
  if (!(ungated > 0)) return { lufs: -Infinity, peakDb };
  const gated = meanAbove(toLufs(ungated) + RELATIVE_GATE);
  return { lufs: gated > 0 ? toLufs(gated) : -Infinity, peakDb };
}

/** Measure a decoded AudioBuffer (the first two channels, at most the first `maxSec` seconds). */
export function measureBuffer(buffer, maxSec = Infinity) {
  const channels = [];
  const end = Number.isFinite(maxSec) ? Math.round(maxSec * buffer.sampleRate) : buffer.length;
  for (let ch = 0; ch < Math.min(2, buffer.numberOfChannels); ch++) channels.push(buffer.getChannelData(ch).subarray(0, end));
  return measureLoudness(channels, buffer.sampleRate);
}

/**
 * How much to raise a voice with this loudness and peak. Never below 1 (nothing is
 * made quieter), never past the peak ceiling, never more than MAX_BOOST_DB.
 * `limitedBy` says why it stopped short of the target: "peak", "max", or null.
 */
export function planVoiceGain({ lufs, peakDb }, { target = TARGET_LUFS, ceiling = PEAK_CEILING_DB, maxBoost = MAX_BOOST_DB } = {}) {
  const none = (reason) => ({ gain: 1, gainDb: 0, lufs, peakDb, reason, limitedBy: null });
  if (!Number.isFinite(lufs)) return none("silent");
  const wanted = target - lufs;
  if (wanted < 0.5) return none("loud-enough");
  const room = ceiling - peakDb;
  let gainDb = wanted;
  let limitedBy = null;
  if (room < gainDb) { gainDb = room; limitedBy = "peak"; }
  if (maxBoost < gainDb) { gainDb = maxBoost; limitedBy = "max"; }
  if (gainDb < 0.5) return { ...none("no-room"), limitedBy: "peak" };
  return { gain: 10 ** (gainDb / 20), gainDb, lufs, peakDb, reason: "boost", limitedBy };
}

/** One line for the screen about what the export will do to this voice. */
export function describeVoiceLevel(plan, on) {
  if (!plan || !Number.isFinite(plan.lufs)) return plan?.reason === "silent" ? "Voice: no sound found." : "";
  const level = `Voice ${plan.lufs.toFixed(1)} LUFS`;
  if (!on) return `${level}. Louder voice is off.`;
  if (plan.reason === "loud-enough") return `${level}: already loud enough, left as it is.`;
  if (plan.reason === "no-room") return `${level}: its peaks leave no room to raise it.`;
  const note = plan.limitedBy === "peak" ? " (stopped by its peaks)" : plan.limitedBy === "max" ? " (the most it will raise)" : "";
  return `${level}: the export is ${plan.gainDb.toFixed(1)} dB louder${note}.`;
}

/** Multiply every sample of a buffer by `gain`, in place. */
export function applyGain(buffer, gain) {
  if (gain === 1) return buffer;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const d = buffer.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] *= gain;
  }
  return buffer;
}

/** Whether it is on: remembered in the browser, and ON until someone turns it off. */
export function loadLouder(storage) {
  try { return storage?.getItem(LOUDER_KEY) !== "0"; } catch { return true; }
}

export function saveLouder(storage, on) {
  try {
    if (on) storage?.removeItem(LOUDER_KEY);
    else storage?.setItem(LOUDER_KEY, "0");
  } catch { /* blocked: it is just not remembered */ }
}
