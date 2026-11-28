import {
  Output,
  Mp4OutputFormat,
  BufferTarget,
  CanvasSource,
  AudioBufferSource,
  Quality,
  canEncodeVideo,
  canEncodeAudio,
} from 'mediabunny';
import { OUTPUT_WIDTH, OUTPUT_HEIGHT, OUTPUT_FPS } from './stage.js';
import { BRAND_PALETTE } from './schema.js';

// Draws the fixed 9:16 PRESTIGE Safe-Zone Wrapper onto a 1080x1920 2D context
export function drawSafeZoneOverlay(ctx, { title, accent, caption }) {
  ctx.save();

  // Top Header (Y: ~160px)
  const headerY = 160;
  const leftMargin = 84;

  // Geometric "P" monogram badge
  ctx.strokeStyle = accent || BRAND_PALETTE.pink;
  ctx.lineWidth = 5;
  ctx.strokeRect(leftMargin, headerY - 34, 64, 64);

  ctx.fillStyle = BRAND_PALETTE.ivory;
  ctx.font = '700 34px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', leftMargin + 21, headerY - 1);

  // Brand + Cue Title tag
  ctx.fillStyle = BRAND_PALETTE.ivory;
  ctx.globalAlpha = 0.85;
  ctx.font = '600 26px system-ui, -apple-system, monospace';
  ctx.fillText(`PRESTIGE  //  ${(title || 'SIGNAL').toUpperCase()}`, leftMargin + 88, headerY - 1);
  ctx.globalAlpha = 1;

  // Bottom Anchor Caption (Y: ~1520px, clear of mobile UI overlays)
  if (caption) {
    const captionY = 1520;
    const maxWidth = OUTPUT_WIDTH - 168;

    ctx.font = '700 40px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle dark backing pill for high contrast over bright bloom
    const words = caption.split(' ');
    const lines = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = 52;
    const totalHeight = lines.length * lineHeight + 28;
    const boxTop = captionY - totalHeight / 2;

    ctx.fillStyle = 'rgba(5, 5, 7, 0.72)';
    ctx.fillRect(84, boxTop, maxWidth, totalHeight);

    ctx.fillStyle = BRAND_PALETTE.ivory;
    lines.forEach((line, i) => {
      const y = boxTop + 14 + lineHeight * (i + 0.5);
      ctx.fillText(line, OUTPUT_WIDTH / 2, y);
    });
  }

  ctx.restore();
}

const VIDEO_BITRATE = 8_000_000; // 8 Mbps
const AUDIO_BITRATE = 128_000; // 128 kbps AAC

// H.264 profiles to try, best first. All are Level 4.0, which fits
// 1080x1920 @ 30fps (8160 macroblocks/frame, 244,800 macroblocks/sec).
const AVC_CODEC_STRINGS = [
  'avc1.640028', // High
  'avc1.4d0028', // Main
  'avc1.420028', // Baseline
];

export function createAbortError() {
  return new DOMException('Export canceled', 'AbortError');
}

export function isAbortError(err) {
  return err?.name === 'AbortError';
}

async function pickVideoCodecString() {
  for (const fullCodecString of AVC_CODEC_STRINGS) {
    const ok = await canEncodeVideo('avc', {
      width: OUTPUT_WIDTH,
      height: OUTPUT_HEIGHT,
      frameRate: OUTPUT_FPS,
      quality: new Quality({ bitrate: VIDEO_BITRATE }),
      fullCodecString,
    });
    if (ok) return fullCodecString;
  }
  throw new Error(
    'This browser cannot encode H.264 at 1080x1920. Use a recent desktop Chrome or Edge.'
  );
}

// Decodes an uploaded File/Blob into an AudioBuffer, or null if none was given.
async function decodeAudioFile(audioFile) {
  if (!audioFile) return null;
  const arrayBuffer = await audioFile.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    return await audioCtx.decodeAudioData(arrayBuffer);
  } finally {
    await audioCtx.close();
  }
}

// Returns a buffer whose length is exactly durationSec: longer audio is
// trimmed, shorter audio is padded with silence. Keeps the audio track and the
// video track the same length so players don't show a mismatched duration.
export function fitAudioToDuration(audioBuffer, durationSec) {
  const sampleRate = audioBuffer.sampleRate;
  const channels = Math.min(2, audioBuffer.numberOfChannels);
  const length = Math.max(1, Math.round(durationSec * sampleRate));
  const fitted = new AudioBuffer({ length, numberOfChannels: channels, sampleRate });
  const copyLength = Math.min(length, audioBuffer.length);
  for (let ch = 0; ch < channels; ch++) {
    fitted.copyToChannel(
      audioBuffer.getChannelData(ch).subarray(0, copyLength),
      ch
    );
  }
  return fitted;
}

export async function exportStudioMp4({
  stage,
  cueSheet,
  getActiveCue,
  audioFile,
  onProgress,
  signal,
}) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error(
      'WebCodecs VideoEncoder is not available in this browser context. Use a recent Edge/Chrome version.'
    );
  }

  const throwIfAborted = () => {
    if (signal?.aborted) throw createAbortError();
  };

  // Make sure web fonts are loaded before anything is drawn to the canvas,
  // otherwise the first frames can silently use a fallback font.
  if (document.fonts?.ready) await document.fonts.ready;

  const durationSec = cueSheet.duration;
  const totalFrames = Math.max(1, Math.round(durationSec * OUTPUT_FPS));

  const fullCodecString = await pickVideoCodecString();
  const decoded = await decodeAudioFile(audioFile);
  throwIfAborted();

  const audioBuffer = decoded ? fitAudioToDuration(decoded, durationSec) : null;
  if (audioBuffer) {
    const ok = await canEncodeAudio('aac', {
      numberOfChannels: audioBuffer.numberOfChannels,
      sampleRate: audioBuffer.sampleRate,
      quality: new Quality({ bitrate: AUDIO_BITRATE }),
    });
    if (!ok) {
      throw new Error(
        'This browser cannot encode AAC audio. Export without a voiceover, or use desktop Chrome or Edge.'
      );
    }
  }

  // Offscreen composite canvas (1080x1920): WebGL frame + safe-zone overlay.
  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = OUTPUT_WIDTH;
  compositeCanvas.height = OUTPUT_HEIGHT;
  const ctx = compositeCanvas.getContext('2d');
  const glCanvas = stage.getCanvas();

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });

  const videoSource = new CanvasSource(compositeCanvas, {
    codec: 'avc',
    fullCodecString,
    quality: new Quality({ bitrate: VIDEO_BITRATE }),
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource, { frameRate: OUTPUT_FPS });

  let audioSource = null;
  if (audioBuffer) {
    audioSource = new AudioBufferSource({
      codec: 'aac',
      quality: new Quality({ bitrate: AUDIO_BITRATE }),
    });
    output.addAudioTrack(audioSource);
  }

  try {
    await output.start();

    // Audio is added concurrently with video and not awaited here: awaiting it
    // before the video loop could stall on interleaving backpressure.
    const audioDone = audioSource ? audioSource.add(audioBuffer) : Promise.resolve();
    audioDone.catch(() => {}); // surfaced below; avoids an unhandled rejection

    const frameDurationSec = 1 / OUTPUT_FPS;

    for (let frame = 0; frame < totalFrames; frame++) {
      throwIfAborted();

      const timeSec = frame / OUTPUT_FPS;
      const activeCue = getActiveCue(timeSec);

      // Step the 3D scene deterministically at exact timeSec.
      stage.renderAt(timeSec, activeCue, 0);

      ctx.clearRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      ctx.drawImage(glCanvas, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      drawSafeZoneOverlay(ctx, {
        title: cueSheet.title,
        accent: cueSheet.accent,
        caption: activeCue ? activeCue.caption : '',
      });

      // Awaiting add() respects encoder and writer backpressure.
      await videoSource.add(timeSec, frameDurationSec);

      // Yield briefly so the UI can repaint progress and handle Cancel.
      if (frame % 5 === 0) {
        if (onProgress) onProgress(frame / totalFrames);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await audioDone;
    throwIfAborted();
    await output.finalize();
  } catch (err) {
    // Frees encoders and the writer; harmless if already finalized or canceled.
    try {
      await output.cancel();
    } catch {
      /* ignore */
    }
    throw err;
  }

  if (onProgress) onProgress(1);
  return new Blob([output.target.buffer], { type: 'video/mp4' });
}
