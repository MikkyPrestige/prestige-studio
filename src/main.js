import "./style.css";
import pLogoUrl from "./assets/p-logo.jpg";
import { DEFAULT_CUE_SHEET, parseCueSheet } from "./studio/schema.js";
import { PrestigeStage } from "./studio/stage.js";
import { StudioAudioController } from "./studio/studioAudio.js";
import { decodeAudioFile, computeEnergyEnvelope } from "./studio/audioEnergy.js";

const viewportEl = document.getElementById("stage-viewport");
const pBadgeEl = document.getElementById("p-badge");
const pLogoImgEl = document.getElementById("p-logo-img");
const seriesTagEl = document.getElementById("series-tag");
const captionBoxEl = document.getElementById("caption-box");

if (pLogoImgEl) {
  pLogoImgEl.src = pLogoUrl;
}

const btnPlayEl = document.getElementById("btn-play");
const timeReadoutEl = document.getElementById("time-readout");
const scrubberEl = document.getElementById("scrubber");
const audioInputEl = document.getElementById("audio-input");
const audioNameEl = document.getElementById("audio-name");

const btnExportEl = document.getElementById("btn-export");
const btnCancelEl = document.getElementById("btn-cancel");
const statusBarEl = document.getElementById("status-bar");
const progressBarEl = document.getElementById("export-progress");
const cueEditorEl = document.getElementById("cue-editor");
const btnApplyCuesEl = document.getElementById("btn-apply-cues");

// Initialize 3D Stage & Audio Sync Controller
const stage = new PrestigeStage(viewportEl);
viewportEl.insertBefore(stage.getCanvas(), viewportEl.firstChild);

const audioCtrl = new StudioAudioController();

let cueSheet = structuredClone(DEFAULT_CUE_SHEET);
let currentTime = 0;
let isPlaying = false;
let lastRafMs = null;
let audioBuffer = null; // decoded voiceover, used for export
let audioEnv = null; // loudness envelope, shared by preview and export
let audioLoadId = 0;
let exportAbort = null;

function setStatus(message, isError = false) {
  statusBarEl.textContent = message;
  statusBarEl.classList.toggle("error", isError);
}

function getActiveCue(t) {
  return cueSheet.cues.find((c) => t >= c.start && t <= c.end) || null;
}

function syncOverlay(t) {
  const accent = cueSheet.accent || "#FF2975";
  document.documentElement.style.setProperty("--accent", accent);
  pBadgeEl.style.borderColor = accent;
  seriesTagEl.textContent = (
    cueSheet.title || "ZERO PRESTIGE STUDIO"
  ).toUpperCase();

  const cue = getActiveCue(t);
  if (cue && cue.caption) {
    captionBoxEl.textContent = cue.caption;
    captionBoxEl.classList.add("visible");
  } else {
    captionBoxEl.textContent = "";
    captionBoxEl.classList.remove("visible");
  }
}

function renderFrameAt(t) {
  currentTime = Math.max(0, Math.min(t, cueSheet.duration));
  stage.setAccentColor(cueSheet.accent);
  const activeCue = getActiveCue(currentTime);
  stage.renderAt(currentTime, activeCue, audioEnv);
  syncOverlay(currentTime);

  scrubberEl.max = String(cueSheet.duration);
  scrubberEl.value = String(currentTime);
  timeReadoutEl.textContent = `${currentTime.toFixed(2)}s / ${cueSheet.duration.toFixed(2)}s`;
}

function pausePlayback() {
  isPlaying = false;
  lastRafMs = null;
  btnPlayEl.textContent = "Play";
  audioCtrl.pause();
}

function startPlayback() {
  if (currentTime >= cueSheet.duration - 0.01) {
    currentTime = 0;
  }
  isPlaying = true;
  lastRafMs = performance.now();
  btnPlayEl.textContent = "Pause";
  audioCtrl.playFrom(currentTime);
}

function tick(nowMs) {
  if (isPlaying) {
    const dtSec = lastRafMs !== null ? (nowMs - lastRafMs) / 1000 : 0;
    lastRafMs = nowMs;

    currentTime = audioCtrl.stepPreviewTime({
      currentTimeSec: currentTime,
      dtSec,
      durationSec: cueSheet.duration,
      isPlaying,
      onReachEnd(endTime) {
        currentTime = endTime;
        renderFrameAt(currentTime);
        pausePlayback();
      },
    });

    if (isPlaying) {
      renderFrameAt(currentTime);
    }
  } else {
    lastRafMs = nowMs;
  }
  requestAnimationFrame(tick);
}

// Load initial JSON into editor
cueEditorEl.value = JSON.stringify(DEFAULT_CUE_SHEET, null, 2);
renderFrameAt(0);
requestAnimationFrame(tick);

// Event Listeners
btnPlayEl.addEventListener("click", () => {
  if (isPlaying) pausePlayback();
  else startPlayback();
});

scrubberEl.addEventListener("input", (e) => {
  pausePlayback();
  const nextT = Number(e.target.value);
  audioCtrl.seek(nextT);
  renderFrameAt(nextT);
});

audioInputEl.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  pausePlayback();
  audioNameEl.textContent = file.name;
  audioCtrl.loadFile(file);
  audioCtrl.seek(0);

  // Drop the previous track's data until the new one is analysed.
  const loadId = ++audioLoadId;
  audioBuffer = null;
  audioEnv = null;
  renderFrameAt(0);
  setStatus(`Analysing ${file.name}...`);

  try {
    const decoded = await decodeAudioFile(file);
    if (loadId !== audioLoadId) return; // a newer file was chosen meanwhile
    audioBuffer = decoded;
    audioEnv = computeEnergyEnvelope(decoded);
    renderFrameAt(currentTime);
    setStatus(`Voiceover synced: ${file.name} (visuals react to its loudness)`);
  } catch (err) {
    if (loadId !== audioLoadId) return;
    // Playback still works; only reactivity and export audio are unavailable.
    setStatus(`Could not analyse ${file.name}: ${err.message}`, true);
  }
});

btnApplyCuesEl.addEventListener("click", () => {
  try {
    pausePlayback();
    cueSheet = parseCueSheet(cueEditorEl.value);
    audioCtrl.seek(0);
    renderFrameAt(0);
    setStatus(
      `Applied cue sheet "${cueSheet.title}" (${cueSheet.duration}s, ${cueSheet.cues.length} cues).`,
    );
  } catch (err) {
    setStatus(`Cue sheet error: ${err.message}`, true);
  }
});

btnCancelEl.addEventListener("click", () => {
  if (exportAbort) {
    exportAbort.abort();
    btnCancelEl.disabled = true;
    setStatus("Canceling export...");
  }
});

btnExportEl.addEventListener("click", async () => {
  // A voiceover is loaded but not analysed yet (or failed to decode): exporting
  // now would silently drop the audio, so refuse instead.
  if (audioCtrl.hasAudio() && !audioBuffer) {
    setStatus(
      "The voiceover is not ready yet. Wait for analysis to finish, or reload the file.",
      true,
    );
    return;
  }
  pausePlayback();
  audioCtrl.beforeExport();
  exportAbort = new AbortController();
  btnExportEl.disabled = true;
  btnApplyCuesEl.disabled = true;
  btnCancelEl.hidden = false;
  btnCancelEl.disabled = false;
  progressBarEl.hidden = false;
  progressBarEl.value = 0;
  setStatus("Rendering deterministic 1080×1920 @ 30fps MP4...");

  try {
    // Loaded on demand: the encoder code is only needed when exporting.
    const { exportStudioMp4 } = await import("./studio/exporter.js");
    const mp4Blob = await exportStudioMp4({
      stage,
      cueSheet,
      getActiveCue,
      audioBuffer,
      audio: audioEnv,
      signal: exportAbort.signal,
      onProgress: (p) => {
        progressBarEl.value = p;
        setStatus(`Encoding video... ${Math.round(p * 100)}%`);
      },
    });

    const url = URL.createObjectURL(mp4Blob);
    const a = document.createElement("a");
    const safeName = (cueSheet.title || "prestige-clip")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `${safeName}-1080x1920.mp4`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    setStatus("Export complete! MP4 downloaded locally.");
  } catch (err) {
    if (err?.name === "AbortError") {
      setStatus("Export canceled.");
    } else {
      setStatus(`Export failed: ${err.message}`, true);
    }
  } finally {
    exportAbort = null;
    btnCancelEl.hidden = true;
    audioCtrl.afterExport();
    // Put the preview back on the frame the scrubber shows.
    renderFrameAt(currentTime);
    btnExportEl.disabled = false;
    btnApplyCuesEl.disabled = false;
    setTimeout(() => {
      progressBarEl.hidden = true;
    }, 1500);
  }
});
