import { shiftEnvelope } from './audioEnergy.js';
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
import { OUTPUT_FPS } from './stage.js';
import { VERTICAL } from './format.js';
import { HEADER_Y } from './stage-constants.js';
import { buildTimeline } from './timeline.js';
import { drawCaptionLayers } from './captions.js';
import { captionScale, loadFont } from './fonts.js';
import { BRAND_PALETTE } from './schema.js';
import { LOGO_GAP, LOGO_SIZE, loadBrandLogo } from './brandLogo.js';
import { bitrateFor } from './exportSize.js';
import { applyGain, measureBuffer, planVoiceGain } from './loudness.js';

// Draws the header and captions onto a 2D context the size of `frame`
// `captions` are the layers from timeline.captionsAt; a plain `caption` string
// is still accepted and drawn at full opacity.
export function drawSafeZoneOverlay(ctx, { title, accent, caption, captions, captionY = null, captionStyle = "box", logo = null, showLogo = true, showBrand = true, font = null, scale = 1, frame = VERTICAL }) {
  ctx.save();

  // Top Header (see HEADER_Y)
  const headerY = HEADER_Y;
  const leftMargin = 84;

  // The P logo, as in the preview. If it could not be loaded, a drawn P box.
  // With the logo off the header text starts at the margin.
  let textX = showLogo ? leftMargin + 88 : leftMargin;
  if (!showLogo) {
    // no logo, no box
  } else if (logo) {
    ctx.drawImage(logo, leftMargin, headerY - LOGO_SIZE / 2, LOGO_SIZE, LOGO_SIZE);
    textX = leftMargin + LOGO_SIZE + LOGO_GAP;
  } else {
    ctx.strokeStyle = accent || BRAND_PALETTE.pink;
    ctx.lineWidth = 5;
    ctx.strokeRect(leftMargin, headerY - 34, 64, 64);

    ctx.fillStyle = BRAND_PALETTE.ivory;
    ctx.font = '700 34px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', leftMargin + 21, headerY - 1);
  }

  // The "PRESTIGE //" tag (unless switched off) and the sheet title
  ctx.fillStyle = BRAND_PALETTE.ivory;
  ctx.globalAlpha = 0.85;
  ctx.font = '600 26px system-ui, -apple-system, monospace';
  ctx.textBaseline = 'middle';
  const name = (title || 'SIGNAL').toUpperCase();
  ctx.fillText(showBrand ? `PRESTIGE  //  ${name}` : name, textX, headerY - 1);
  ctx.globalAlpha = 1;

  // Bottom Anchor Caption (fades and drifts as cues change)
  drawCaptionLayers(
    ctx,
    captions ?? (caption ? [{ text: caption, alpha: 1, lift: 0 }] : []),
    { color: BRAND_PALETTE.ivory, centerYPercent: captionY, highlight: accent || BRAND_PALETTE.pink, style: captionStyle, frame, font, scale },
  );

  ctx.restore();
}

// H.264 profiles to try, best first. All are Level 4.0, which fits
// 1080x1920 (or 1920x1080) @ 30fps (8160 macroblocks/frame, 244,800 macroblocks/sec).
const AVC_CODEC_STRINGS = [
  'avc1.640028', // High
  'avc1.4d0028', // Main
  'avc1.420028', // Baseline
];

// The best AAC bitrate the format asks for that this browser can encode.
export async function pickAudioBitrate(audioBuffer, format = VERTICAL) {
  for (const bitrate of format.audioBitrates) {
    const ok = await canEncodeAudio('aac', {
      numberOfChannels: audioBuffer.numberOfChannels,
      sampleRate: audioBuffer.sampleRate,
      quality: new Quality({ bitrate }),
    });
    if (ok) return bitrate;
  }
  throw new Error(
    'This browser cannot encode AAC audio. Export without a voiceover, or use desktop Chrome or Edge.'
  );
}

export function createAbortError() {
  return new DOMException('Export canceled', 'AbortError');
}

export function isAbortError(err) {
  return err?.name === 'AbortError';
}

async function pickVideoCodecString(bitrate, { width, height }) {
  for (const fullCodecString of AVC_CODEC_STRINGS) {
    const ok = await canEncodeVideo('avc', {
      width,
      height,
      frameRate: OUTPUT_FPS,
      quality: new Quality({ bitrate }),
      fullCodecString,
    });
    if (ok) return fullCodecString;
  }
  throw new Error(
    `This browser cannot encode H.264 at ${width}x${height}. Use a recent desktop Chrome or Edge.`
  );
}

// Returns a buffer whose length is exactly durationSec: longer audio is
// trimmed, shorter audio is padded with silence. Keeps the audio track and the
// video track the same length so players don't show a mismatched duration.
export function fitAudioToDuration(audioBuffer, durationSec, startSec = 0) {
  const sampleRate = audioBuffer.sampleRate;
  const channels = Math.min(2, audioBuffer.numberOfChannels);
  const length = Math.max(1, Math.round(durationSec * sampleRate));
  const fitted = new AudioBuffer({ length, numberOfChannels: channels, sampleRate });
  const from = Math.min(audioBuffer.length, Math.max(0, Math.round(startSec * sampleRate)));
  const copyLength = Math.min(length, audioBuffer.length - from);
  for (let ch = 0; ch < channels; ch++) {
    fitted.copyToChannel(
      audioBuffer.getChannelData(ch).subarray(from, from + copyLength),
      ch
    );
  }
  if (from > 0) fadeEdges(fitted, copyLength);
  return fitted;
}

// a piece cut from the middle of a song clicks without short fades
function fadeEdges(buffer, length) {
  const fadeIn = Math.min(length, Math.round(0.03 * buffer.sampleRate));
  const fadeOut = Math.min(length, Math.round(0.3 * buffer.sampleRate));
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < fadeIn; i++) data[i] *= i / fadeIn;
    for (let i = 0; i < fadeOut; i++) data[length - 1 - i] *= i / fadeOut;
  }
}

export async function exportStudioMp4({
  stage,
  cueSheet,
  audioBuffer: decoded = null, // decoded voiceover (AudioBuffer) or null
  audio = null, // loudness envelope from computeEnergyEnvelope, or null
  onProgress,
  signal,
  smaller = false, // the "Smaller file" export: a lower video bitrate (exportSize.js)
  louderVoice = false, // raise a quiet voiceover towards -16 LUFS, never past -1 dB (loudness.js)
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
  // A font nothing on screen has used yet is not loaded by "ready".
  await loadFont(cueSheet.captionFont, (cueSheet.cues || []).map((c) => c.caption || '').join(' '));

  // The same pure timeline the preview uses, so the camera easing between
  // cues is identical in the exported frames.
  const timeline = buildTimeline(cueSheet.cues, {
    defaultTransition: cueSheet.transition,
    defaultStyle: cueSheet.transitionStyle,
  });

  const durationSec = cueSheet.duration;
  const totalFrames = Math.max(1, Math.round(durationSec * OUTPUT_FPS));

  // The stage's shape is the file's shape, so preview and export cannot disagree.
  const frameFormat = stage.format ?? VERTICAL;
  const { width, height } = frameFormat;
  const bitrate = bitrateFor(smaller);
  const fullCodecString = await pickVideoCodecString(bitrate, frameFormat);
  throwIfAborted();

  const audioStart = cueSheet.audioStart || 0;
  audio = shiftEnvelope(audio, audioStart);
  const audioBuffer = decoded ? fitAudioToDuration(decoded, durationSec, audioStart) : null;
  // fitAudioToDuration made a copy, so the original voiceover is left as it was.
  if (audioBuffer && louderVoice) applyGain(audioBuffer, planVoiceGain(measureBuffer(audioBuffer)).gain);
  const audioBitrate = audioBuffer ? await pickAudioBitrate(audioBuffer, frameFormat) : null;

  // Offscreen composite canvas: WebGL frame + safe-zone overlay.
  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = width;
  compositeCanvas.height = height;
  const ctx = compositeCanvas.getContext('2d');
  const glCanvas = stage.getCanvas();
  const showLogo = cueSheet.logo !== false;
  const showBrand = cueSheet.brand !== false;
  const logo = showLogo ? await loadBrandLogo() : null; // null if it cannot load: the drawn P box is used

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });

  const videoSource = new CanvasSource(compositeCanvas, {
    codec: 'avc',
    fullCodecString,
    quality: new Quality({ bitrate }),
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource, { frameRate: OUTPUT_FPS });

  let audioSource = null;
  if (audioBuffer) {
    audioSource = new AudioBufferSource({
      codec: 'aac',
      quality: new Quality({ bitrate: audioBitrate }),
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
      const activeCue = timeline.cueAt(timeSec);

      // Step the 3D scene deterministically at exact timeSec.
      stage.renderAt(timeSec, activeCue, audio, timeline.cameraAt(timeSec), timeline.blendAt(timeSec));

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
      drawSafeZoneOverlay(ctx, {
        title: cueSheet.title,
        accent: cueSheet.accent,
        captions: timeline.captionsAt(timeSec),
        captionY: cueSheet.captionY,
        captionStyle: cueSheet.captionStyle,
        logo,
        showLogo,
        showBrand,
        font: cueSheet.captionFont,
        scale: captionScale(cueSheet.captionSize),
        frame: frameFormat,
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
