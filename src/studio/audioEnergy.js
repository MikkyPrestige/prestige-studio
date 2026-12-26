// Audio loudness envelope used to make visuals react to a voiceover or track.
//
// The envelope is computed once, up front, from the decoded audio. After that
// energyAt(t) is a pure function of t, so the live preview and the MP4 export
// read exactly the same value for the same time. (A live AnalyserNode would
// differ from run to run and could never match the export.)

// Decodes an uploaded File/Blob into an AudioBuffer (browser only).
export async function decodeAudioFile(file) {
  if (!file) return null;
  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    return await audioCtx.decodeAudioData(arrayBuffer);
  } finally {
    await audioCtx.close();
  }
}

/**
 * Builds a loudness envelope from an AudioBuffer-like object
 * ({ sampleRate, length, numberOfChannels, getChannelData(ch) }).
 *
 * Steps: windowed RMS -> normalise by a robust reference level (so quiet and
 * loud recordings behave the same) -> asymmetric smoothing (fast attack, slow
 * release, so hits pop and then fall away).
 *
 * @returns {{ hopSec: number, duration: number, values: Float32Array,
 *             energyAt: (timeSec: number) => number }}  energyAt returns 0..1
 */
export function computeEnergyEnvelope(
  audioBuffer,
  { hopSec = 1 / 60, windowSec = 1 / 30, attack = 0.6, release = 0.15 } = {},
) {
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const channelCount = Math.max(1, audioBuffer.numberOfChannels);
  const channels = [];
  for (let ch = 0; ch < channelCount; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  const hop = Math.max(1, Math.round(hopSec * sampleRate));
  const win = Math.max(1, Math.round(windowSec * sampleRate));
  const half = Math.floor(win / 2);
  const count = Math.ceil(length / hop) + 1;

  // 1) Windowed RMS across all channels.
  const rms = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const start = Math.max(0, i * hop - half);
    const end = Math.min(length, i * hop - half + win);
    if (end <= start) continue;
    let sum = 0;
    for (let ch = 0; ch < channelCount; ch++) {
      const data = channels[ch];
      for (let j = start; j < end; j++) sum += data[j] * data[j];
    }
    rms[i] = Math.sqrt(sum / ((end - start) * channelCount));
  }

  // 2) Reference level: 95th percentile, but never below 30% of the peak, so a
  //    mostly-quiet file doesn't get its noise floor amplified to full scale.
  const sorted = Float32Array.from(rms).sort();
  const p95 = sorted[Math.min(count - 1, Math.floor(count * 0.95))];
  const peak = sorted[count - 1];
  const ref = Math.max(p95, peak * 0.3);
  const silent = !(ref > 1e-4);

  // 3) Normalise, then smooth with fast attack and slow release.
  const values = new Float32Array(count);
  let y = 0;
  for (let i = 0; i < count; i++) {
    const x = silent ? 0 : Math.min(1, rms[i] / ref);
    y += (x - y) * (x > y ? attack : release);
    values[i] = y;
  }

  const envFps = 1 / (hop / sampleRate);
  const duration = length / sampleRate;

  function energyAt(timeSec) {
    if (!Number.isFinite(timeSec) || timeSec < 0) return 0;
    const pos = timeSec * envFps;
    const i0 = Math.floor(pos);
    if (i0 >= count) return 0;
    const frac = pos - i0;
    const v0 = values[i0];
    const v1 = i0 + 1 < count ? values[i0 + 1] : 0;
    return v0 + (v1 - v0) * frac;
  }

  return { hopSec: hop / sampleRate, duration, values, energyAt };
}

/** The envelope as seen by a sheet that starts `startSec` into the audio. */
export function shiftEnvelope(envelope, startSec) {
  if (!envelope || !(startSec > 0)) return envelope;
  return { ...envelope, energyAt: (t) => envelope.energyAt(t + startSec) };
}
