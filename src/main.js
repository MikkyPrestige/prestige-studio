import "./style.css";
import { extendToSong, songLeftOver } from "./studio/songEnd.js";
import pLogoUrl from "./assets/p-logo.jpg";
import { DEFAULT_CUE_SHEET, loadCueSheet } from "./studio/schema.js";
import { buildTimeline } from "./studio/timeline.js";
import { CAPTION_LIFT_EM, resolveCaptionStyle, resolveCaptionY } from "./studio/captions.js";
import { formatProblem } from "./studio/validate.js";
import { renderProblemList } from "./ui/problem-list.js";
import { plainProblem } from "./studio/plainProblems.js";
import { createModeSwitch } from "./ui/mode.js";
import { PrestigeStage } from "./studio/stage.js";
import { StudioAudioController } from "./studio/studioAudio.js";
import { createSheetUI } from "./ui/sheet-library.js";
import { createCueStrip } from "./ui/cue-strip.js";
import { applyEdits } from "./studio/cueDrag.js";
import { applyCueOp } from "./studio/cueOps.js";
import { ACTION_REGISTRY } from "./studio/actions.js";
import { readyNote } from "./studio/loadNote.js";
import { createCueTools } from "./ui/cue-tools.js";
import { createCuePanel } from "./ui/cue-panel.js";
import { createWideLayout } from "./ui/wide-screen.js";
import { applyCueField, applyCueParam, applySheetField, applyWordSpread, applyWordTime } from "./studio/sheetEdit.js";
import { fitCaption, paintCaption } from "./ui/caption-dom.js";
import { captionScale, loadFont } from "./studio/fonts.js";
import "@fontsource/montserrat/700.css";
import "@fontsource/montserrat/800.css";
import "@fontsource/montserrat/900.css";
import "@fontsource/anton/400.css";
import "@fontsource/bebas-neue/400.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/800.css";
import { createCaptionEditor } from "./ui/caption-edit.js";
import { createQuickEdit } from "./ui/quick-edit.js";
import { createTitleEditor } from "./ui/title-edit.js";
import { hintSeen, markHintSeen } from "./studio/quickHint.js";
import { createVoiceoverTiming } from "./ui/voiceover-timing.js";
import { btn } from "./ui/dom.js";
import { createRecorderDialog } from "./ui/recorder-dialog.js";
import { createTranscribeDialog } from "./ui/transcribe-dialog.js";
import { createSongDialog } from "./ui/song-dialog.js";
import { createLabelEditor } from "./ui/label-edit.js";
import { labelField, labelValue } from "./studio/labelText.js";
import { createThumbnailDialog } from "./ui/thumbnail-dialog.js";
import { createTightenDialog } from "./ui/tighten-dialog.js";
import { defaultLowMemory } from "./studio/transcribe.js";
import { queueJob, takeResult } from "./studio/captionsHandoff.js";
import { INTERRUPTED_MESSAGE, takeInterrupted } from "./studio/crashGuard.js";
import { pickStorage } from "./studio/library.js";
import { formatOf, WIDE } from "./studio/format.js";
import { fileSuffix, loadSmaller, saveSmaller } from "./studio/exportSize.js";
import { describeVoiceLevel, loadLouder, measureBuffer, planVoiceGain, saveLouder } from "./studio/loudness.js";
import { createVoiceoverStore, idbKv } from "./studio/voiceoverStore.js";
import { removeVoiceover } from "./studio/voiceoverRemove.js";
import { createBatchDialog } from "./ui/batch-dialog.js";
import { decodeAudioFile, computeEnergyEnvelope, shiftEnvelope } from "./studio/audioEnergy.js";

const viewportEl = document.getElementById("stage-viewport");
const pBadgeEl = document.getElementById("p-badge");
const pLogoImgEl = document.getElementById("p-logo-img");
const seriesTagEl = document.getElementById("series-tag");
const captionBoxEls = [
  document.getElementById("caption-box"),
  document.getElementById("caption-box-2"),
];

if (pLogoImgEl) {
  pLogoImgEl.src = pLogoUrl;
}

const btnPlayEl = document.getElementById("btn-play");
const timeReadoutEl = document.getElementById("time-readout");
const scrubberEl = document.getElementById("scrubber");
const audioInputEl = document.getElementById("audio-input");
const audioNameEl = document.getElementById("audio-name");
const audioRemoveEl = document.getElementById("btn-remove-audio");

const btnExportEl = document.getElementById("btn-export");
const btnCancelEl = document.getElementById("btn-cancel");
const statusBarEl = document.getElementById("status-bar");
const progressBarEl = document.getElementById("export-progress");
const cueEditorEl = document.getElementById("cue-editor");
const btnApplyCuesEl = document.getElementById("btn-apply-cues");
const cueProblemsEl = document.getElementById("cue-problems");

// Simple view (panel and buttons, JSON hidden) or Code view (the JSON box). The
// JSON editor stays in the page either way. Going from Code to Simple applies
// whatever was typed first, so the panel never works from stale text.
let appliedText = ""; // the editor text that is on the stage now
let lastProblems = { errors: [], warnings: [] };
let storage = null;
try { storage = localStorage; } catch { /* blocked: the view just is not remembered */ }
// "Smaller file": a lower video bitrate for the MP4 (exportSize.js). Remembered here.
const smallerEl = document.getElementById("smaller-file");
smallerEl.checked = loadSmaller(storage);
smallerEl.addEventListener("change", () => saveSmaller(storage, smallerEl.checked, formatOf(cueSheet.format)));
// "Louder voice": the export raises a quiet voiceover (loudness.js). On unless turned off.
const louderEl = document.getElementById("louder-voice");
louderEl.checked = loadLouder(storage);
let voicePlan = null; // what the export would do to the loaded voiceover, for the status line
const voiceLevelNote = () => (voicePlan ? ` ${describeVoiceLevel(voicePlan, louderEl.checked)}` : "");
louderEl.addEventListener("change", () => {
  saveLouder(storage, louderEl.checked);
  if (voicePlan) setStatus(`Voiceover: ${audioCtrl.getFileName()}.${voiceLevelNote()}`);
});
const modeSwitch = createModeSwitch({
  app: document.getElementById("app"),
  mount: document.getElementById("mode-mount"),
  storage,
  leaveCode: () => cueEditorEl.value === appliedText || applyCueEditor(),
  onChange: () => { wideLayout?.apply(); renderProblems(lastProblems); },
});

// Initialize 3D Stage & Audio Sync Controller
const stage = new PrestigeStage(viewportEl);
viewportEl.insertBefore(stage.getCanvas(), viewportEl.firstChild);

const audioCtrl = new StudioAudioController();

let cueSheet = structuredClone(DEFAULT_CUE_SHEET);

// Which cue is on screen and where the camera is, as pure functions of time.
// Rebuilt whenever a cue sheet is applied.
const makeTimeline = (sheet) =>
  buildTimeline(sheet.cues, { defaultTransition: sheet.transition, defaultStyle: sheet.transitionStyle });
let timeline = makeTimeline(cueSheet);
let currentTime = 0;
let isPlaying = false;
let lastRafMs = null;
let audioBuffer = null; // decoded voiceover, used for export
let audioEnv = null; // loudness envelope, shared by preview and export
let audioLoadId = 0;
let exportAbort = null;
let batchRunning = false;

// The edit panel under the timeline (beside it on a laptop). Made further down; null until then.
let wideLayout = null;
let cuePanel = null;
let captionEditor = null;
let quickEdit = null;
let titleEditor = null;
let labelEditor = null;

function setStatus(message, isError = false) {
  statusBarEl.textContent = message;
  statusBarEl.classList.toggle("error", isError);
}

// Anything that reports later replaces this.
setStatus(readyNote(Object.keys(ACTION_REGISTRY).length));

function getActiveCue(t) {
  return timeline.cueAt(t);
}

const overlayEl = document.getElementById("safe-zone-overlay");
const frameEl = viewportEl.parentElement;
const exportBtnTitle = btnExportEl.title;
const isWide = () => formatOf(cueSheet.format) === WIDE;
// The wide overlay is laid out at a third of 1920x1080 and scaled to the preview,
// so its text keeps the same size against the frame as in the MP4.
const fitOverlay = () => {
  if (isWide()) overlayEl.style.setProperty("--overlay-scale", String(viewportEl.clientWidth / (WIDE.width / 3)));
};
new ResizeObserver(fitOverlay).observe(viewportEl);
let shownFormat = null;
// Puts the stage and the page into the sheet's shape. Not during an export, which
// has the stage in the shape of the sheet it is rendering.
function syncFormat() {
  const format = formatOf(cueSheet.format);
  if (exportAbort || batchRunning) return;
  stage.setFormat(format.id);
  if (format === shownFormat) return;
  shownFormat = format;
  frameEl.dataset.format = format.id;
  fitOverlay();
  wideLayout?.apply();
  smallerEl.checked = loadSmaller(storage, format); // remembered per format
  btnExportEl.title = exportBtnTitle.replace("1080×1920", `${format.width}×${format.height}`);
}

let shownFont = "";
function syncOverlay(t) {
  const accent = cueSheet.accent || "#FF2975";
  document.documentElement.style.setProperty("--accent", accent);
  pBadgeEl.style.borderColor = accent;
  pBadgeEl.hidden = cueSheet.logo === false;
  seriesTagEl.toggleAttribute("data-brand", cueSheet.brand !== false);
  seriesTagEl.textContent = (
    cueSheet.title || "ZERO PRESTIGE STUDIO"
  ).toUpperCase();

  // A font seen for the first time is fitted again once its file has arrived.
  const fontKey = `${cueSheet.captionFont || ""}|${(timeline.captionsAt(t)[0] || {}).text || ""}`;
  if (cueSheet.captionFont && fontKey !== shownFont) {
    shownFont = fontKey;
    loadFont(cueSheet.captionFont, fontKey).then(() => syncOverlay(currentTime));
  }

  // Up to two captions at once while one fades out and the next fades in.
  const layers = timeline.captionsAt(t);
  captionBoxEls.forEach((box, i) => {
    const layer = layers[i];
    box.hidden = !layer;
    if (!layer) return;
    paintCaption(box.firstElementChild, layer);
    const style = resolveCaptionStyle(cueSheet.captionStyle);
    box.classList.toggle("lyric", style === "lyric");
    box.style.top = `${resolveCaptionY(cueSheet.captionY, style, formatOf(cueSheet.format))}%`;
    fitCaption(box, box.firstElementChild, layer.text, { font: cueSheet.captionFont, scale: captionScale(cueSheet.captionSize) });
    box.style.opacity = String(layer.alpha);
    box.style.transform = `translateY(calc(-50% + ${(layer.lift * CAPTION_LIFT_EM).toFixed(3)}em))`;
  });
  captionEditor?.refresh();
  quickEdit?.refresh();
  titleEditor?.refresh();
  labelEditor?.refresh();
}

function renderFrameAt(t) {
  currentTime = Math.max(0, Math.min(t, cueSheet.duration));
  syncFormat();
  audioCtrl.setOffset(cueSheet.audioStart);
  stage.setAccentColor(cueSheet.accent);
  stage.setBackground(cueSheet.background, cueSheet.accent);
  const activeCue = getActiveCue(currentTime);
  stage.renderAt(
    currentTime,
    activeCue,
    shiftEnvelope(audioEnv, cueSheet.audioStart),
    timeline.cameraAt(currentTime),
    timeline.blendAt(currentTime),
  );
  syncOverlay(currentTime);

  cueStrip.setTime(currentTime, activeCue);
  cuePanel?.setActive(activeCue ? cueSheet.cues.indexOf(activeCue) : -1);
  scrubberEl.max = String(cueSheet.duration);
  scrubberEl.value = String(currentTime);
  timeReadoutEl.textContent = `${currentTime.toFixed(2)}s / ${cueSheet.duration.toFixed(2)}s`;
}

function pausePlayback() {
  isPlaying = false;
  lastRafMs = null;
  btnPlayEl.textContent = "Play";
  audioCtrl.pause();
  captionEditor?.refresh();
  quickEdit?.refresh();
  titleEditor?.refresh();
  labelEditor?.refresh();
}

function startPlayback() {
  if (currentTime >= cueSheet.duration - 0.01) {
    currentTime = 0;
  }
  isPlaying = true;
  lastRafMs = performance.now();
  btnPlayEl.textContent = "Pause";
  audioCtrl.playFrom(currentTime);
  captionEditor?.refresh();
  quickEdit?.refresh();
  titleEditor?.refresh();
  labelEditor?.refresh();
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
const cueStrip = createCueStrip({
  container: document.getElementById("cue-strip"),
  onSeek(t) {
    cueTools.clearNote(); // the playhead moved, so "move the playhead" is out of date
    pausePlayback();
    audioCtrl.seek(t);
    renderFrameAt(t);
  },
  getTime: () => currentTime,
  // Dragging a cue edge writes the new times into the editor text.
  onEdit(edits, expect) {
    const text = applyEdits(cueEditorEl.value, edits, expect);
    if (!text) {
      setStatus("Could not change the times. The editor text no longer matches the timeline. Apply it first.", true);
      return;
    }
    const keep = currentTime;
    const ok = sheetUI.editText(text);
    if (ok) {
      // Applying a sheet rewinds to 0; stay where the person was.
      audioCtrl.seek(keep);
      renderFrameAt(keep);
      setStatus(edits.length > 1 ? "Moved the cut between two cues." : `Cue ${edits[0].index + 1} is now ${edits[0].start.toFixed(2)}s to ${edits[0].end.toFixed(2)}s.`);
    } else {
      setStatus("Those times were not accepted by the validator. See the errors listed below.", true);
    }
  },
});
cueStrip.update(cueSheet, timeline);
renderFrameAt(0);
requestAnimationFrame(tick);

// Writes an edit into the editor (from the buttons under the timeline or the
// panel below it) and keeps the playhead where it was. Returns true, or the
// reason it was refused.
function commitEdit(r) {
  pausePlayback();
  if (r.error) return r.error;
  if (r.unchanged) return true;
  const keep = currentTime;
  const ok = sheetUI.editText(r.text);
  if (!ok) return "That change was not accepted by the validator. See the errors listed below.";
  audioCtrl.seek(keep);
  renderFrameAt(keep);
  setStatus(r.message);
  return true;
}

const RIG_CHOICES = Object.entries(ACTION_REGISTRY).map(([id, e]) => ({ id, category: e.category, summary: e.summary }));

// Add / split / delete at the playhead. Writes through the editor like a drag does.
const cueTools = createCueTools({
  container: document.getElementById("cue-tools"),
  actions: RIG_CHOICES,
  // Pausing first means the playhead the plan is made at is the one still there when it is written.
  getState: () => {
    pausePlayback();
    return { cues: cueSheet.cues, duration: cueSheet.duration, time: currentTime };
  },
  // A refused button shows its reason under the buttons and pulses the playhead.
  onBlocked: () => cueStrip.flashPlayhead(),
  onChange: (plan) => commitEdit(applyCueOp(cueEditorEl.value, plan, cueSheet.cues)),
});

// Title, accent, clip length, caption style, and the rig and caption of the cue at the playhead.
cuePanel = createCuePanel({
  container: document.getElementById("cue-panel"),
  actions: RIG_CHOICES,
  getState: () => ({ sheet: cueSheet }),
  onSheet: (field, value) => commitEdit(applySheetField(cueEditorEl.value, field, value)),
  onCue: (index, field, value) => commitEdit(applyCueField(cueEditorEl.value, cueSheet.cues, index, field, value)),
  onParam: (index, key, value) => commitEdit(applyCueParam(cueEditorEl.value, cueSheet.cues, index, key, value)),
  // Here stamps the playhead as it is when the button is pressed; commitEdit then pauses and keeps it there.
  getTime: () => currentTime,
  onWord: (index, word, seconds) => commitEdit(applyWordTime(cueEditorEl.value, cueSheet.cues, index, word, seconds)),
  onSpread: (index) => commitEdit(applyWordSpread(cueEditorEl.value, cueSheet.cues, index)),
});
cuePanel.refresh();
wideLayout = createWideLayout({
  app: document.getElementById("app"),
  panel: document.getElementById("cue-panel"),
  stageColumn: document.querySelector(".stage-column"),
  editorColumn: document.querySelector(".editor-column"),
  frame: frameEl,
});
wideLayout.apply();
cuePanel.setActive(cueSheet.cues.indexOf(getActiveCue(currentTime)));

// Tap the caption in the preview to edit it there. It writes the same edit as the panel's Caption box.
captionEditor = createCaptionEditor({
  overlay: document.getElementById("safe-zone-overlay"),
  boxes: captionBoxEls,
  getTarget: () => {
    const cue = getActiveCue(currentTime);
    return cue ? { index: cueSheet.cues.indexOf(cue), text: typeof cue.caption === "string" ? cue.caption : "" } : null;
  },
  getTop: () => resolveCaptionY(cueSheet.captionY, resolveCaptionStyle(cueSheet.captionStyle)),
  isPlaying: () => isPlaying,
  isBusy: () => btnApplyCuesEl.disabled, // an export or batch export is running
  isOff: isWide, // a wide sheet edits captions in the full-page card
  pause: pausePlayback,
  onEdit: (index, value) => commitEdit(applyCueField(cueEditorEl.value, cueSheet.cues, index, "caption", value)),
});
captionEditor.refresh();

// Tap the preview to edit the cue at the playhead: rig and badge texts, same edits as the panel.
const cuePanelEl = document.getElementById("cue-panel");
let quickHintSeen = hintSeen(storage);
quickEdit = createQuickEdit({
  overlay: document.getElementById("safe-zone-overlay"),
  viewport: viewportEl,
  actions: RIG_CHOICES,
  getTarget: (index) => {
    const cue = index === undefined ? getActiveCue(currentTime) : cueSheet.cues[index];
    return cue ? { index: cueSheet.cues.indexOf(cue), action: cue.action, caption: cue.caption, params: cue.params, start: cue.start, end: cue.end } : null;
  },
  isPlaying: () => isPlaying,
  isBusy: () => btnApplyCuesEl.disabled, // an export or batch export is running
  isBlocked: () => captionEditor.isOpen() || !!titleEditor?.isOpen() || !!labelEditor?.isOpen(), // the title editor is made just after this card
  labelAt: (e) => {
    const cue = getActiveCue(currentTime);
    if (!cue) return null;
    const box = viewportEl.getBoundingClientRect();
    const hit = stage.labelAt((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    return hit && labelField(cue, hit.slot) ? hit : null;
  },
  onLabel: (hit) => {
    const opened = labelEditor.open(cueSheet.cues.indexOf(getActiveCue(currentTime)), hit.slot, (hit.y0 + hit.y1) / 2);
    quickEdit.refresh();
    return opened;
  },
  pause: pausePlayback,
  onCue: (index, field, value) => commitEdit(applyCueField(cueEditorEl.value, cueSheet.cues, index, field, value)),
  onParam: (index, key, value) => commitEdit(applyCueParam(cueEditorEl.value, cueSheet.cues, index, key, value)),
  onMore: () => {
    if (modeSwitch.mode !== "simple" && !modeSwitch.setMode("simple")) return;
    cuePanelEl.scrollIntoView?.({ block: "start", behavior: "smooth" });
  },
  onNoCue: () => setStatus("Nothing plays at this moment. Move the playhead onto a cue to edit it."),
  isFullPage: isWide,
  getTitle: () => (typeof cueSheet.title === "string" ? cueSheet.title : ""),
  onTitle: (value) => commitEdit(applySheetField(cueEditorEl.value, "title", value)),
  isHintSeen: () => quickHintSeen,
  onSeen: () => { if (!quickHintSeen) { quickHintSeen = true; markHintSeen(storage); } },
});
quickEdit.refresh();

// Tap the title in the preview header to rename the clip there. Same edit as the panel's Sheet title box.
titleEditor = createTitleEditor({
  overlay: document.getElementById("safe-zone-overlay"),
  tag: seriesTagEl,
  getTitle: () => (typeof cueSheet.title === "string" ? cueSheet.title : ""),
  placeholder: "ZERO PRESTIGE", // what a sheet without a title gets (studio/schema.js)
  isBusy: () => btnApplyCuesEl.disabled, // an export or batch export is running
  isBlocked: () => isWide() || captionEditor.isOpen() || quickEdit.isOpen() || !!labelEditor?.isOpen(),
  pause: pausePlayback,
  onEdit: (value) => commitEdit(applySheetField(cueEditorEl.value, "title", value)),
});

labelEditor = createLabelEditor({
  overlay: document.getElementById("safe-zone-overlay"),
  getField: (index, slot) => labelField(cueSheet.cues[index], slot),
  isBusy: () => btnApplyCuesEl.disabled,
  isPlaying: () => isPlaying,
  pause: pausePlayback,
  onEdit: (index, slot, text) => {
    const key = labelField(cueSheet.cues[index], slot)?.key;
    if (!key) return "That label is gone.";
    return commitEdit(applyCueParam(cueEditorEl.value, cueSheet.cues, index, key, labelValue(cueSheet.cues[index], slot, text)));
  },
});

// Event Listeners
btnPlayEl.addEventListener("click", () => {
  if (isPlaying) pausePlayback();
  else startPlayback();
});

scrubberEl.addEventListener("input", (e) => {
  cueTools.clearNote();
  pausePlayback();
  const nextT = Number(e.target.value);
  audioCtrl.seek(nextT);
  renderFrameAt(nextT);
});

// Loads a voiceover from a chosen file or a recording: plays it in the preview
// and analyses it for the visuals, the export and Time to voiceover.
const voiceoverStore = createVoiceoverStore(idbKv());
// Reading window.localStorage can throw when site data is blocked.
const crashStorage = (() => {
  let candidate;
  try { candidate = globalThis.localStorage; } catch { candidate = undefined; }
  return candidate ? pickStorage(candidate).storage : null;
})();

async function loadVoiceoverFile(file, { remember = true } = {}) {
  if (!file) return;
  pausePlayback();
  audioNameEl.textContent = file.name;
  audioCtrl.loadFile(file);
  audioRemoveEl.hidden = !audioCtrl.hasAudio();
  audioCtrl.seek(0);

  // Drop the previous track's data until the new one is analysed.
  const loadId = ++audioLoadId;
  audioBuffer = null;
  audioEnv = null;
  voicePlan = null;
  showSongLeft();
  renderFrameAt(0);
  setStatus(`Analysing ${file.name}...`);

  try {
    const decoded = await decodeAudioFile(file);
    if (loadId !== audioLoadId) return; // a newer file was chosen meanwhile
    audioBuffer = decoded;
    audioEnv = computeEnergyEnvelope(decoded);
    showSongLeft();
    try { voicePlan = planVoiceGain(measureBuffer(decoded, 120)); } catch { voicePlan = null; } // only the readout depends on it
    if (remember) voiceoverStore.save(file); // so a reload (or a crashed tab) keeps it
    renderFrameAt(currentTime);
    setStatus(`Voiceover synced: ${file.name} (visuals react to its loudness).${audioFitNote()}${voiceLevelNote()}`);
  } catch (err) {
    if (loadId !== audioLoadId) return;
    // Playback still works; only reactivity and export audio are unavailable.
    const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] || "unknown").toUpperCase();
    setStatus(
      `Could not read audio from ${file.name} (${ext}${file.type ? `, ${file.type}` : ""}): ${err?.message || "this browser could not decode it"}. ` +
        "It may still play in the preview, but it will not drive the visuals or be added to the MP4. " +
        "Try converting it to MP3, WAV or M4A.",
      true,
    );
  }
}

audioRemoveEl.addEventListener("click", async () => {
  const note = await removeVoiceover({
    pause: pausePlayback,
    cancelLoad: () => { audioLoadId++; }, // a decode still running must not bring the audio back
    clearAudio: () => audioCtrl.clearFile(),
    clearData: () => { audioBuffer = null; audioEnv = null; voicePlan = null; },
    clearSaved: () => voiceoverStore.clear(),
    refresh: () => {
      audioNameEl.textContent = "No audio";
      showSongLeft();
      audioRemoveEl.hidden = true;
      audioCtrl.seek(currentTime);
      renderFrameAt(currentTime);
    },
  });
  setStatus(note);
});

audioInputEl.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  e.target.value = ""; // so choosing the same file again still fires
  loadVoiceoverFile(file);
});

const recorderDialog = createRecorderDialog({ onUse: loadVoiceoverFile, pausePlayback });
document.getElementById("btn-record").addEventListener("click", () => recorderDialog.open());

// Lists errors and warnings under the editor, one box per kind (ui/problem-list.js).
function renderProblems(problems) {
  const { errors } = problems;
  lastProblems = problems;
  const simple = modeSwitch.mode === "simple";
  renderProblemList(cueProblemsEl, problems, {
    editor: cueEditorEl,
    rigs: RIG_CHOICES,
    say: modeSwitch.mode === "simple" ? plainProblem : formatProblem,
    canJump: !simple,
    onFixed: (message) => setStatus(`${message} Press Apply Cue Sheet.`),
  });
  cueEditorEl.classList.toggle("invalid", errors.length > 0);
  modeSwitch.setErrors(errors.length);
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The voiceover is trimmed or padded to the clip length on export; say so.
const songLeftEl = document.getElementById("song-left");
function showSongLeft() {
  const left = songLeftOver(cueSheet, audioBuffer?.duration);
  songLeftEl.hidden = !left;
  if (left) document.getElementById("song-left-text").textContent = `The video stops ${left.toFixed(1)}s before the song ends.`;
}
document.getElementById("btn-play-out").addEventListener("click", () => {
  if (!audioBuffer) return;
  let sheet;
  try { sheet = JSON.parse(appliedText); } catch { return; }
  sheetUI.replaceText(JSON.stringify(extendToSong(sheet, audioBuffer.duration), null, 2), "The video now plays to the end of the song.");
});

function audioFitNote() {
  if (!audioBuffer) return "";
  if (cueSheet.audioStart) return ` This sheet plays it from ${cueSheet.audioStart.toFixed(1)}s.`;
  const diff = audioBuffer.duration - cueSheet.duration;
  if (Math.abs(diff) < 0.25) return "";
  return diff > 0
    ? ` Note: the voiceover is ${audioBuffer.duration.toFixed(1)}s and will be cut at ${cueSheet.duration.toFixed(1)}s.`
    : ` Note: the voiceover is ${audioBuffer.duration.toFixed(1)}s, shorter than the ${cueSheet.duration.toFixed(1)}s clip; the rest will be silent.`;
}

let validateTimer = null;
cueEditorEl.addEventListener("input", () => {
  clearTimeout(validateTimer);
  validateTimer = setTimeout(() => {
    renderProblems(loadCueSheet(cueEditorEl.value));
  }, 250);
});

// Validates the editor text and, if it can be used, puts it on the stage.
// Returns true when it was applied.
function applyCueEditor() {
  clearTimeout(validateTimer);
  const result = loadCueSheet(cueEditorEl.value);
  renderProblems(result);

  if (!result.sheet) {
    setStatus(
      `Cue sheet not applied: ${plural(result.errors.length, "error")}. Details are listed below.`,
      true,
    );
    return false;
  }

  pausePlayback();
  appliedText = cueEditorEl.value;
  cueSheet = result.sheet;
  timeline = makeTimeline(cueSheet);
  cueStrip.update(cueSheet, timeline);
  cuePanel?.refresh();
  showSongLeft();
  audioCtrl.seek(0);
  renderFrameAt(0);
  const warn = result.warnings.length
    ? ` ${plural(result.warnings.length, "warning")} listed below.`
    : "";
  setStatus(
    `Applied cue sheet "${cueSheet.title}" (${cueSheet.duration}s, ${plural(cueSheet.cues.length, "cue")}).${warn}${audioFitNote()}`,
  );
  return true;
}

btnApplyCuesEl.addEventListener("click", applyCueEditor);

// Templates, saved sheets and the autosaved draft. Restores last session's
// editor text (and applies it) if there is one.
const sheetUI = createSheetUI({
  editor: cueEditorEl,
  bar: document.getElementById("sheet-bar"),
  apply: applyCueEditor,
  setStatus,
});

const voiceoverTiming = createVoiceoverTiming({
  getAudio: () => (audioBuffer ? { buffer: audioBuffer, name: audioCtrl.getFileName() } : null),
  getText: () => cueEditorEl.value,
  replaceText: sheetUI.replaceText,
  pausePlayback,
  setStatus,
});
// Auto-captions loads its speech library from a CDN. For tests only, a same-origin
// URL can be given as ?asrlib=... to use a stand-in library instead.
const asrLibOverride = new URLSearchParams(location.search).get("asrlib");
const asrLibUrl = asrLibOverride && new URL(asrLibOverride, location.href).origin === location.origin
  ? new URL(asrLibOverride, location.href).href
  : "";
// Phones close this page while the speech model runs, even with the picture
// freed, so there Auto-captions listens on a plain page and comes back here.
const listenOnCleanPage = defaultLowMemory({
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  maxTouchPoints: navigator.maxTouchPoints,
  deviceMemory: navigator.deviceMemory,
});
const transcribeDialog = createTranscribeDialog({
  getAudio: () => (audioBuffer ? { buffer: audioBuffer, name: audioCtrl.getFileName() } : null),
  getText: () => cueEditorEl.value,
  replaceText: sheetUI.replaceText,
  pausePlayback,
  setStatus,
  crashStorage,
  // Phones close the page when the 3D picture and the speech model are both in
  // memory, so the picture steps aside while Auto-captions runs.
  sleepStage: () => { pausePlayback(); stage.sleep(); },
  wakeStage: () => { if (stage.asleep) { stage.wake(); renderFrameAt(currentTime); } },
  prefStorage: storage,
  handOff: listenOnCleanPage ? async ({ model, language, lowMemory }) => {
    // The plain page reads the voiceover from storage, so it has to be there
    // and be the file that is loaded now; otherwise listen here as before.
    const saved = await voiceoverStore.load();
    if (!saved || !crashStorage || saved.name !== audioCtrl.getFileName()) return false;
    if (!queueJob(crashStorage, { model, language, lowMemory, libUrl: asrLibUrl })) return false;
    location.assign("captions.html");
    return true;
  } : null,
  ...(asrLibOverride && new URL(asrLibOverride, location.href).origin === location.origin
    ? { libUrl: new URL(asrLibOverride, location.href).href }
    : {}),
});
const sheetBarEl = document.getElementById("sheet-bar");
// Both tools time cues from the start of the file, which a clip sheet does not use.
function refuseOnClip(tool) {
  if (!cueSheet.audioStart) return false;
  setStatus(`${tool} works from the start of the audio, and this sheet starts ${cueSheet.audioStart.toFixed(1)}s in. It already has its times.`, true);
  return true;
}
sheetBarEl.insertBefore(
  btn("Auto-captions", () => { if (!refuseOnClip("Auto-captions")) transcribeDialog.open(); }, "secondary small"),
  sheetBarEl.querySelector(".sheet-label"),
);
sheetBarEl.insertBefore(
  btn("Time to voiceover", () => { if (!refuseOnClip("Time to voiceover")) voiceoverTiming.open(); }, "secondary small"),
  sheetBarEl.querySelector(".sheet-label"),
);

// Song builder: a whole music video's cue sheet from typed lyrics.
const songDialog = createSongDialog({
  getAudio: () => (audioBuffer ? { buffer: audioBuffer, name: audioCtrl.getFileName() } : null),
  getText: () => cueEditorEl.value,
  replaceText: sheetUI.replaceText,
  pausePlayback,
  setStatus,
  rigs: Object.entries(ACTION_REGISTRY)
    .filter(([, r]) => r.category === "music" || r.category === "motion")
    .sort(([, a], [, b]) => (a.category === b.category ? 0 : a.category === "music" ? -1 : 1))
    .map(([id, r]) => ({ id, category: r.category })),
  canListen: !listenOnCleanPage,
  storage,
  sleepStage: () => { pausePlayback(); stage.sleep(); },
  wakeStage: () => { if (stage.asleep) { stage.wake(); renderFrameAt(currentTime); } },
  ...(asrLibUrl ? { libUrl: asrLibUrl } : {}),
});
sheetBarEl.insertBefore(
  btn("Song builder", () => songDialog.open(), "secondary small"),
  sheetBarEl.querySelector(".sheet-label"),
);

// Tighten to the beat: cuts onto the beat, transitions to the loudness.
const tightenDialog = createTightenDialog({
  getAudio: () => (audioBuffer ? { buffer: audioBuffer } : null),
  getText: () => cueEditorEl.value,
  apply: (text, message) => commitEdit({ text, message }),
});
sheetBarEl.insertBefore(
  btn("Tighten to the beat", () => { if (!btnApplyCuesEl.disabled) tightenDialog.open(); }, "secondary small"),
  sheetBarEl.querySelector(".sheet-label"),
);

const thumbnailDialog = createThumbnailDialog({
  info: () => {
    pausePlayback();
    return {
      title: cueSheet.title || "", accent: cueSheet.accent || "#FF2975", brand: cueSheet.brand !== false,
      time: currentTime, duration: cueSheet.duration,
    };
  },
  // A still of the moment `time`; the preview moves there too.
  capture: (time, framing) => {
    pausePlayback();
    if (time !== currentTime) {
      cueTools.clearNote();
      audioCtrl.seek(time);
      currentTime = time;
    }
    const frame = stage.captureStill(
      framing, currentTime, getActiveCue(currentTime),
      shiftEnvelope(audioEnv, cueSheet.audioStart), timeline.cameraAt(currentTime),
    );
    renderFrameAt(currentTime); // the preview gets its own shape back
    return frame;
  },
  setStatus,
  isBusy: () => btnApplyCuesEl.disabled,
  storage,
});
sheetBarEl.insertBefore(
  btn("Thumbnail", () => thumbnailDialog.open(), "secondary small"),
  sheetBarEl.querySelector(".sheet-label"),
);

// Batch export: renders several saved sheets in a row. Each sheet brings its own
// accent; the preview's accent and frame are restored afterwards.
const batchDialog = createBatchDialog({
  listSheets: () => sheetUI.lib.list(),
  getSheet: (id) => sheetUI.lib.get(id),
  parse: loadCueSheet,
  getVoiceover: () => (audioBuffer ? { name: audioCtrl.getFileName() } : null),
  begin: () => {
    pausePlayback();
    audioCtrl.beforeExport();
    batchRunning = true;
    smallerEl.disabled = true; // every clip of the batch uses the settings it started with
    louderEl.disabled = true;
    btnExportEl.disabled = true;
    btnApplyCuesEl.disabled = true;
  },
  end: () => {
    batchRunning = false;
    smallerEl.disabled = false;
    louderEl.disabled = false;
    audioCtrl.afterExport();
    renderFrameAt(currentTime);
    btnExportEl.disabled = false;
    btnApplyCuesEl.disabled = false;
  },
  getSmaller: (format) => (format === shownFormat ? smallerEl.checked : loadSmaller(storage, format)),
  exportSheet: async (sheet, { signal, onProgress, withAudio }) => {
    const { exportStudioMp4 } = await import("./studio/exporter.js");
    const format = formatOf(sheet.format);
    stage.setFormat(sheet.format);
    stage.setAccentColor(sheet.accent);
    stage.setBackground(sheet.background, sheet.accent);
    return exportStudioMp4({
      stage,
      cueSheet: sheet,
      audioBuffer: withAudio ? audioBuffer : null,
      audio: withAudio ? audioEnv : null,
      signal,
      onProgress,
      smaller: format === shownFormat ? smallerEl.checked : loadSmaller(storage, format),
      louderVoice: louderEl.checked,
    });
  },
});
sheetBarEl.insertBefore(
  btn("Batch export", () => { if (!exportAbort && !batchRunning) batchDialog.open(); }, "secondary small"),
  sheetBarEl.querySelector(".sheet-label"),
);
sheetUI.restore();
// Bring back the voiceover too, and say so if Auto-captions was cut off last time.
(async () => {
  const interrupted = crashStorage ? takeInterrupted(crashStorage) : null;
  const saved = await voiceoverStore.load();
  if (saved && !audioCtrl.hasAudio()) await loadVoiceoverFile(saved, { remember: false }); // not over a file chosen meanwhile
  if (interrupted) setStatus(INTERRUPTED_MESSAGE, true);
  // Back from the Auto-captions page: show what it heard (or why it could not).
  const outcome = await takeResult(idbKv());
  if (outcome?.ok) transcribeDialog.openWithResult(outcome.output);
  else if (outcome) setStatus(outcome.message, true);
})();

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
  const smaller = smallerEl.checked; // fixed for this export
  const louderVoice = louderEl.checked;
  smallerEl.disabled = true;
  louderEl.disabled = true;
  btnExportEl.disabled = true;
  btnApplyCuesEl.disabled = true;
  btnCancelEl.hidden = false;
  btnCancelEl.disabled = false;
  progressBarEl.hidden = false;
  progressBarEl.value = 0;
  const format = formatOf(cueSheet.format);
  setStatus(`Rendering deterministic ${format.width}×${format.height} @ 30fps MP4${smaller ? " (smaller file)" : ""}...`);

  try {
    // Loaded on demand: the encoder code is only needed when exporting.
    const { exportStudioMp4 } = await import("./studio/exporter.js");
    const mp4Blob = await exportStudioMp4({
      stage,
      cueSheet,
      audioBuffer,
      audio: audioEnv,
      signal: exportAbort.signal,
      smaller,
      louderVoice,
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
    a.download = `${safeName}${fileSuffix(smaller, format)}`;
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
    smallerEl.disabled = false;
    louderEl.disabled = false;
    btnExportEl.disabled = false;
    btnApplyCuesEl.disabled = false;
    setTimeout(() => {
      progressBarEl.hidden = true;
    }, 1500);
  }
});
