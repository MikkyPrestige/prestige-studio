// Records the microphone to an audio file. No DOM: the browser pieces
// (mediaDevices, MediaRecorder, a clock) are passed in so every failure can be
// tested. Errors are RecorderError with a message that is fit to show.

export const MAX_RECORD_SEC = 600; // a hard stop, so a forgotten recording cannot fill memory
export const MIN_RECORD_SEC = 0.5;

// Best first. A browser records what it can also play back, so whichever of
// these it supports can be decoded again by the same browser.
export const MIME_PREFERENCE = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];

export class RecorderError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "RecorderError";
    this.code = code;
  }
}

export function pickMimeType(isTypeSupported) {
  if (typeof isTypeSupported !== "function") return "";
  return MIME_PREFERENCE.find((t) => {
    try { return isTypeSupported(t); } catch { return false; }
  }) || "";
}

export function extensionFor(mime) {
  const m = String(mime || "").toLowerCase();
  if (m.includes("mp4") || m.includes("aac")) return "m4a";
  if (m.includes("ogg")) return "ogg";
  if (m.includes("wav")) return "wav";
  return "webm";
}

/** "recording-2026-12-01-0733.webm" (local time). */
export function recordingFileName(date, mime) {
  const p = (n) => String(n).padStart(2, "0");
  const stamp = `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
  return `recording-${stamp}.${extensionFor(mime)}`;
}

export function explainMicError(err) {
  const name = err?.name || "";
  if (err instanceof RecorderError) return err.message;
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "The microphone is blocked. Allow it for this site in your browser's settings, then try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No microphone was found on this device.";
  if (name === "NotReadableError" || name === "TrackStartError") return "The microphone is being used by another app. Close it and try again.";
  if (name === "SecurityError") return "Recording needs a secure (https) page.";
  if (name === "OverconstrainedError") return "This microphone does not support the requested settings.";
  return `The microphone could not be started${err?.message ? `: ${err.message}` : "."}`;
}

/**
 * Asks for the microphone and starts recording.
 * @returns {Promise<{ stream: MediaStream, stop: () => Promise<{blob: Blob, mime: string, seconds: number}>, cancel: () => void, elapsed: () => number }>}
 */
export async function startRecording({
  mediaDevices = globalThis.navigator?.mediaDevices,
  MediaRecorderCtor = globalThis.MediaRecorder,
  now = () => performance.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  onLimit = () => {},
} = {}) {
  if (!mediaDevices?.getUserMedia) {
    throw new RecorderError("unsupported", "This page cannot use the microphone. It needs https and a recent browser.");
  }
  if (typeof MediaRecorderCtor !== "function") {
    throw new RecorderError("unsupported", "This browser cannot record audio.");
  }

  let stream;
  try {
    // Echo cancelling and noise suppression help a voice; automatic gain is off
    // because it lifts the background hiss in pauses, which hides where lines end.
    stream = await mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
    });
  } catch (err) {
    throw new RecorderError(err?.name || "mic", explainMicError(err));
  }
  const stopTracks = () => stream.getTracks().forEach((t) => { try { t.stop(); } catch { /* already stopped */ } });

  let recorder;
  const mime = pickMimeType((t) => MediaRecorderCtor.isTypeSupported?.(t));
  try {
    recorder = new MediaRecorderCtor(stream, mime ? { mimeType: mime } : undefined);
  } catch (err) {
    stopTracks();
    throw new RecorderError("recorder", `This browser could not start recording: ${err?.message || "unknown error"}`);
  }

  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
  const startedAt = now();
  const elapsed = () => (now() - startedAt) / 1000;
  let finished = null;
  let cancelled = false;

  const finish = () => {
    if (finished) return finished;
    finished = new Promise((resolve, reject) => {
      recorder.onstop = () => {
        stopTracks();
        const seconds = elapsed();
        if (cancelled) { reject(new RecorderError("cancelled", "Recording cancelled.")); return; }
        if (chunks.length === 0) { reject(new RecorderError("empty", "Nothing was recorded. Check that the microphone is working.")); return; }
        if (seconds < MIN_RECORD_SEC) { reject(new RecorderError("tooShort", "That recording was too short. Hold on for at least a second.")); return; }
        const type = recorder.mimeType || mime || "audio/webm";
        resolve({ blob: new Blob(chunks, { type }), mime: type, seconds });
      };
      recorder.onerror = (e) => {
        stopTracks();
        reject(new RecorderError("recorder", `Recording failed: ${e?.error?.message || "unknown error"}`));
      };
      try {
        if (recorder.state !== "inactive") recorder.stop();
        else recorder.onstop();
      } catch (err) {
        stopTracks();
        reject(new RecorderError("recorder", `Recording failed: ${err?.message || "unknown error"}`));
      }
    });
    return finished;
  };

  const limitTimer = setTimer(() => {
    onLimit();
  }, MAX_RECORD_SEC * 1000);

  try {
    recorder.start(1000); // a chunk every second, so little is lost if the page dies
  } catch (err) {
    clearTimer(limitTimer);
    stopTracks();
    throw new RecorderError("recorder", `This browser could not start recording: ${err?.message || "unknown error"}`);
  }

  return {
    stream,
    elapsed,
    stop() {
      clearTimer(limitTimer);
      return finish();
    },
    cancel() {
      clearTimer(limitTimer);
      cancelled = true;
      finish().catch(() => {});
    },
  };
}
