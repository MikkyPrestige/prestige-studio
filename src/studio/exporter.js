import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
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

// Decodes an uploaded File/Blob into AudioBuffer if provided
async function decodeAudioFile(audioFile) {
  if (!audioFile) return null;
  const arrayBuffer = await audioFile.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  await audioCtx.close();
  return audioBuffer;
}

export async function exportStudioMp4({
  stage,
  cueSheet,
  getActiveCue,
  audioFile,
  onProgress,
}) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error(
      'WebCodecs VideoEncoder is not available in this browser context. Use a recent Edge/Chrome version.'
    );
  }

  const durationSec = cueSheet.duration;
  const totalFrames = Math.max(1, Math.round(durationSec * OUTPUT_FPS));
  const audioBuffer = await decodeAudioFile(audioFile);

  const hasAudio = Boolean(audioBuffer);
  const sampleRate = audioBuffer ? audioBuffer.sampleRate : 48000;
  const numberOfChannels = audioBuffer ? Math.min(2, audioBuffer.numberOfChannels) : 2;

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width: OUTPUT_WIDTH,
      height: OUTPUT_HEIGHT,
    },
    audio: hasAudio
      ? {
          codec: 'aac',
          sampleRate,
          numberOfChannels,
        }
      : undefined,
    fastStart: 'in-memory',
  });

  // Offscreen composite canvas (1080x1920)
  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = OUTPUT_WIDTH;
  compositeCanvas.height = OUTPUT_HEIGHT;
  const ctx = compositeCanvas.getContext('2d');
  const glCanvas = stage.getCanvas();

  let encoderError = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err;
    },
  });

  videoEncoder.configure({
    codec: 'avc1.420028', // H.264 High/Main compatible profile for Level 4.0 (supports 1080x1920@30)
    width: OUTPUT_WIDTH,
    height: OUTPUT_HEIGHT,
    bitrate: 8_000_000, // 8 Mbps crisp studio bitrate
    framerate: OUTPUT_FPS,
  });

  const frameDurationUs = Math.round(1_000_000 / OUTPUT_FPS);

  for (let frame = 0; frame < totalFrames; frame++) {
    if (encoderError) throw encoderError;

    const timeSec = frame / OUTPUT_FPS;
    const activeCue = getActiveCue(timeSec);

    // Step 3D scene deterministically at exact timeSec with active cue
    stage.renderAt(timeSec, activeCue, 0);

    // Composite WebGL frame + PRESTIGE safe-zone overlay
    ctx.clearRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
    ctx.drawImage(glCanvas, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
    drawSafeZoneOverlay(ctx, {
      title: cueSheet.title,
      accent: cueSheet.accent,
      caption: activeCue ? activeCue.caption : "",
    });

    const videoFrame = new VideoFrame(compositeCanvas, {
      timestamp: frame * frameDurationUs,
      duration: frameDurationUs,
    });

    videoEncoder.encode(videoFrame, { keyFrame: frame % 60 === 0 });
    videoFrame.close();

    // Yield briefly to keep UI responsive
    if (frame % 5 === 0) {
      if (onProgress) onProgress(frame / totalFrames);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await videoEncoder.flush();
  videoEncoder.close();

  // Encode & mux audio if present
  if (hasAudio && typeof AudioEncoder !== 'undefined') {
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encoderError = err;
      },
    });

    audioEncoder.configure({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels,
      bitrate: 128_000,
    });

    const maxSamples = Math.min(
      audioBuffer.length,
      Math.ceil(durationSec * sampleRate)
    );
    const chunkSize = sampleRate; // 1-second chunks

    for (let offset = 0; offset < maxSamples; offset += chunkSize) {
      if (encoderError) throw encoderError;
      const length = Math.min(chunkSize, maxSamples - offset);
      const planar = new Float32Array(length * numberOfChannels);

      for (let ch = 0; ch < numberOfChannels; ch++) {
        const channelData = audioBuffer.getChannelData(ch);
        planar.set(channelData.subarray(offset, offset + length), ch * length);
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: length,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });

      audioEncoder.encode(audioData);
      audioData.close();
    }

    await audioEncoder.flush();
    audioEncoder.close();
  }

  muxer.finalize();
  if (onProgress) onProgress(1);

  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}