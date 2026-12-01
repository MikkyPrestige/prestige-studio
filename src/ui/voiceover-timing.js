// "Time to voiceover": finds where each line of a voiceover starts and writes
// those times into the cue sheet. Cue 1 is line 1, cue 2 is line 2, and so on.
// The person can let it detect pauses, tap along while it plays, or drag the
// markers, then apply. All text is set with textContent.

import { btn, h, makeDialog } from "./dom.js";
import { timeFromX } from "../studio/cueLayout.js";
import {
  MIN_CUE_SEC, applyStarts, detectPauses, durationFor, frameLevels, normalizeStarts,
  proposeStarts, startsFromTaps, waveformPeaks,
} from "../studio/voTiming.js";

const TAP_LAG_SEC = 0.15; // people tap a little after they hear the line start
const HOP = 0.02;
const WAVE_HEIGHT = 96;

const levelsCache = new WeakMap();
const pausesOf = (buffer) => {
  if (!levelsCache.has(buffer)) levelsCache.set(buffer, detectPauses(frameLevels(buffer, HOP), HOP));
  return levelsCache.get(buffer);
};

const fmt = (t) => (Number.isFinite(t) ? t.toFixed(2) : "–");
const str = (v) => (typeof v === "string" ? v : "");

/**
 * @param {object} o
 * @param {() => ({ buffer: AudioBuffer, name: string } | null)} o.getAudio
 * @param {() => string} o.getText  the cue editor's text
 * @param {(text: string, message: string) => void} o.replaceText
 * @param {() => void} o.pausePlayback
 * @param {(msg: string, isError?: boolean) => void} o.setStatus
 */
export function createVoiceoverTiming({ getAudio, getText, replaceText, pausePlayback, setStatus }) {
  // ---- state for the open dialog ----
  let audio = null;
  let sheet = null;
  let labels = [];
  let starts = [];
  let clipDuration = 0;
  let axis = 1; // seconds the waveform spans
  let peaks = null;
  let taps = null; // array while tapping along, otherwise null

  // ---- playback (its own audio path, so it never disturbs the stage) ----
  let ctx = null;
  let source = null;
  let playStart = 0; // ctx time at offset
  let playOffset = 0;
  let playing = false;
  let raf = 0;

  const playTime = () => (playing ? Math.min(audio.buffer.duration, playOffset + ctx.currentTime - playStart) : playOffset);

  function stopSource() {
    if (source) {
      source.onended = null;
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
      source = null;
    }
  }
  function play(from = playOffset) {
    if (!audio) return;
    stopSource();
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.();
    playOffset = Math.max(0, Math.min(from, audio.buffer.duration - 0.01));
    source = ctx.createBufferSource();
    source.buffer = audio.buffer;
    source.connect(ctx.destination);
    source.onended = () => { if (source) finishPlayback(true); };
    playStart = ctx.currentTime;
    source.start(0, playOffset);
    playing = true;
    playBtn.textContent = "Pause";
    loop();
  }
  function pause() {
    if (!playing) return;
    playOffset = playTime();
    stopSource();
    playing = false;
    playBtn.textContent = "Play";
    cancelAnimationFrame(raf);
    drawPlayhead();
  }
  function finishPlayback(atEnd) {
    stopSource();
    playing = false;
    if (atEnd) playOffset = 0;
    playBtn.textContent = "Play";
    cancelAnimationFrame(raf);
    if (taps) endTapping("The voiceover ended before every line was marked.");
    drawPlayhead();
  }
  function loop() {
    drawPlayhead();
    if (playing) raf = requestAnimationFrame(loop);
  }

  // ---- dialog parts ----
  const intro = h("p", {
    class: "dialog-note",
    text: "Each cue is one line of the voiceover, in order. Detect the pauses, or tap along while it plays, then drag the numbered markers to fine-tune. Arrow keys nudge a focused marker.",
  });
  const canvas = h("canvas", { class: "vo-canvas", height: String(WAVE_HEIGHT), "aria-hidden": "true" });
  const playhead = h("div", { class: "vo-playhead", "aria-hidden": "true" });
  const markersEl = h("div", { class: "vo-markers" });
  const wave = h("div", { class: "vo-wave", role: "group", "aria-label": "Voiceover waveform with a marker where each cue starts. Click to move the playhead." }, canvas, markersEl, playhead);
  const playBtn = btn("Play", () => (playing ? pause() : play()), "secondary small");
  const detectBtn = btn("Detect pauses", () => detect(true), "primary small");
  const tapBtn = btn("Tap along", () => startTapping(), "secondary small");
  const resetBtn = btn("Spread evenly", () => { setStarts(evenStarts()); say("Spread the cues evenly. Drag the markers to the real line starts."); }, "secondary small");
  const nextBtn = btn("Next line", () => tap(), "primary", { hidden: "" });
  nextBtn.classList.add("vo-next");
  const lengthBox = h("input", { type: "checkbox", id: "vo-length" });
  const lengthLabel = h("label", { class: "vo-check", for: "vo-length" }, lengthBox, h("span", {}));
  const listEl = h("ol", { class: "vo-list" });
  const msg = h("p", { class: "dialog-note", role: "status" });
  const applyBtn = btn("Apply to cue sheet", () => apply(), "primary small");
  const dlg = makeDialog("Time to voiceover", intro, wave, h("div", { class: "dialog-actions" }, playBtn, detectBtn, tapBtn, resetBtn), nextBtn, lengthLabel, listEl, msg, h("div", { class: "dialog-actions" }, applyBtn));
  dlg.classList.add("vo-dialog");
  dlg.addEventListener("close", () => {
    pause();
    taps = null;
    cancelAnimationFrame(raf);
    if (ctx) { ctx.close?.(); ctx = null; }
  });

  const say = (text, isError = false) => {
    msg.textContent = text;
    msg.className = isError ? "dialog-error" : "dialog-note";
  };

  // ---- waveform ----
  function drawWave() {
    const cssW = Math.max(200, Math.floor(wave.clientWidth));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(WAVE_HEIGHT * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${WAVE_HEIGHT}px`;
    const g = canvas.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    peaks = waveformPeaks(audio.buffer, canvas.width);
    const audioW = Math.round((audio.buffer.duration / axis) * canvas.width);
    const mid = canvas.height / 2;
    g.fillStyle = "#ff2975";
    for (let x = 0; x < Math.min(audioW, canvas.width); x++) {
      const p = peaks[Math.min(peaks.length - 1, Math.floor((x / audioW) * peaks.length))];
      const half = Math.max(1, p * mid * 0.95);
      g.fillRect(x, mid - half, 1, half * 2);
    }
    // the clip's end, where the last cue stops
    if (clipDuration < axis - 1e-6) {
      g.fillStyle = "rgba(244,241,234,0.9)";
      g.fillRect(Math.round((clipDuration / axis) * canvas.width) - 1, 0, 2, canvas.height);
    }
  }

  function drawPlayhead() {
    playhead.style.left = `${Math.min(1, playTime() / axis) * 100}%`;
  }

  // ---- markers ----
  function renderMarkers() {
    markersEl.replaceChildren();
    starts.forEach((t, i) => {
      if (i === 0 || !Number.isFinite(t)) return;
      const m = h("button", {
        type: "button",
        class: "vo-marker",
        "aria-label": `Cue ${i + 1} starts at ${fmt(t)} seconds. Use the arrow keys to move it.`,
      }, h("span", { class: "vo-pill", text: String(i + 1) }));
      m.style.left = `${(t / axis) * 100}%`;
      m.dataset.index = String(i);
      markersEl.append(m);
    });
  }

  function limitsFor(i) {
    const lo = starts[i - 1] + MIN_CUE_SEC;
    const next = starts[i + 1];
    const hi = (Number.isFinite(next) ? next : clipDuration) - MIN_CUE_SEC;
    return [lo, Math.max(lo, hi)];
  }
  function moveMarker(i, time) {
    const [lo, hi] = limitsFor(i);
    starts[i] = Math.round(Math.min(hi, Math.max(lo, time)) * 100) / 100;
    renderMarkers();
    renderList();
  }

  let dragIndex = -1;
  markersEl.addEventListener("pointerdown", (e) => {
    const m = e.target.closest(".vo-marker");
    if (!m) return;
    e.stopPropagation();
    dragIndex = Number(m.dataset.index);
    try { markersEl.setPointerCapture(e.pointerId); } catch { /* optional */ }
  });
  markersEl.addEventListener("pointermove", (e) => {
    if (dragIndex < 0) return;
    const rect = wave.getBoundingClientRect();
    moveMarker(dragIndex, timeFromX(e.clientX - rect.left, rect.width, axis));
  });
  const endDrag = () => {
    if (dragIndex < 0) return;
    const i = dragIndex;
    dragIndex = -1;
    markersEl.querySelector(`[data-index="${i}"]`)?.focus();
  };
  markersEl.addEventListener("pointerup", endDrag);
  markersEl.addEventListener("pointercancel", endDrag);
  markersEl.addEventListener("keydown", (e) => {
    const m = e.target.closest(".vo-marker");
    if (!m || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const i = Number(m.dataset.index);
    const step = e.shiftKey ? 0.25 : 0.05;
    moveMarker(i, starts[i] + (e.key === "ArrowRight" ? step : -step));
    markersEl.querySelector(`[data-index="${i}"]`)?.focus();
  });

  // click on the waveform moves the playhead (and keeps playing from there)
  wave.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".vo-marker")) return;
    const rect = wave.getBoundingClientRect();
    const t = Math.min(audio.buffer.duration, timeFromX(e.clientX - rect.left, rect.width, axis));
    if (playing) play(t);
    else { playOffset = t; drawPlayhead(); }
  });

  // ---- the list of cues and their times ----
  function renderList() {
    listEl.replaceChildren(
      ...labels.map((l, i) => {
        const t0 = starts[i];
        const t1 = i + 1 < starts.length ? starts[i + 1] : clipDuration;
        return h("li", {},
          h("strong", { text: l.action || "(no action)" }),
          h("span", { class: "vo-times", text: Number.isFinite(t0) && Number.isFinite(t1) ? `${fmt(t0)}s to ${fmt(t1)}s` : "not marked yet" }),
          l.caption ? h("span", { class: "vo-caption", text: l.caption }) : null);
      }),
    );
    applyBtn.disabled = starts.some((t) => !Number.isFinite(t));
  }

  function setStarts(next) {
    starts = next;
    renderMarkers();
    renderList();
  }
  const evenStarts = () => labels.map((_, i) => Math.round(((i * clipDuration) / labels.length) * 100) / 100);

  // ---- detect ----
  function detect(announce) {
    const found = pausesOf(audio.buffer);
    const usable = found.pauses.filter((p) => p.start < clipDuration - MIN_CUE_SEC);
    const r = proposeStarts(usable, labels.length, clipDuration);
    setStarts(r.starts);
    if (!announce) return r;
    if (labels.length === 1) say("There is only one cue, so there is nothing to split.");
    else if (r.filled === 0) say(`Found ${r.found} pause${r.found === 1 ? "" : "s"} and put each cue start just before the next line. Press Play to check it, then drag any marker that is off.`);
    else say(`Found only ${r.found} clear pause${r.found === 1 ? "" : "s"} for ${labels.length - 1} cue changes, so ${r.filled} ${r.filled === 1 ? "was" : "were"} spread evenly. Try Tap along, or drag the markers.`, true);
    return r;
  }

  // ---- tap along ----
  function startTapping() {
    if (labels.length < 2) { say("There is only one cue, so there is nothing to tap.", true); return; }
    taps = [];
    setStarts(startsFromTaps([], labels.length, clipDuration));
    nextBtn.hidden = false;
    nextBtn.textContent = `Next line: cue 2`;
    nextBtn.focus();
    say("Playing from the start. Press Next line (or the space bar) the moment each new line begins.");
    play(0);
  }
  function tap() {
    if (!taps) return;
    taps.push(Math.max(0, playTime() - TAP_LAG_SEC));
    setStarts(startsFromTaps(taps, labels.length, clipDuration));
    if (taps.length >= labels.length - 1) endTapping(`Marked all ${labels.length - 1} cue changes. Press Play to check, and drag any marker that is off.`);
    else nextBtn.textContent = `Next line: cue ${taps.length + 2}`;
  }
  function endTapping(text) {
    taps = null;
    nextBtn.hidden = true;
    if (playing) pause();
    say(text, starts.some((t) => !Number.isFinite(t)));
  }
  dlg.addEventListener("keydown", (e) => {
    if (taps && e.key === " " && !e.target.closest("button:not(.vo-next)")) {
      e.preventDefault();
      tap();
    }
  });

  // ---- length option ----
  function refreshLengthLabel() {
    lengthLabel.querySelector("span").textContent =
      `Set the clip length to the voiceover (${durationFor(audio.buffer.duration)}s; the sheet says ${sheet.duration ?? "?"}s)`;
  }
  lengthBox.addEventListener("change", () => {
    clipDuration = lengthBox.checked ? durationFor(audio.buffer.duration) : Number(sheet.duration) || durationFor(audio.buffer.duration);
    axis = Math.max(audio.buffer.duration, clipDuration);
    setStarts(normalizeStarts(starts.map((t, i) => (Number.isFinite(t) ? t : (i * clipDuration) / labels.length)), clipDuration));
    drawWave();
    drawPlayhead();
  });

  // ---- apply ----
  function apply() {
    let current;
    try { current = JSON.parse(getText()); } catch { say("The cue sheet is no longer valid JSON. Fix it in the editor first.", true); return; }
    if (!Array.isArray(current?.cues) || current.cues.length !== labels.length) {
      say("The cues in the editor changed while this was open. Close it and try again.", true);
      return;
    }
    const next = applyStarts(current, starts, clipDuration);
    if (!next) { say("Could not apply those times.", true); return; }
    dlg.close();
    replaceText(
      JSON.stringify(next, null, 2),
      `Timed ${labels.length} cue${labels.length === 1 ? "" : "s"} to ${audio.name || "the voiceover"} (clip ${next.duration}s). Undo replace brings back the old times.`,
    );
  }

  // ---- open ----
  function open() {
    const a = getAudio();
    if (!a || !a.buffer) {
      setStatus("Load a voiceover first (the Audio button), and wait for it to finish analysing.", true);
      return;
    }
    let parsed;
    try { parsed = JSON.parse(getText()); } catch { parsed = null; }
    if (!parsed || !Array.isArray(parsed.cues) || parsed.cues.length === 0) {
      setStatus("Time to voiceover needs a cue sheet with at least one cue. Fix the editor text first.", true);
      return;
    }
    pausePlayback();
    audio = a;
    sheet = parsed;
    labels = parsed.cues.map((c) => ({ action: str(c?.action), caption: str(c?.caption) }));
    taps = null;
    nextBtn.hidden = true;
    playOffset = 0;
    playing = false;
    playBtn.textContent = "Play";
    lengthBox.checked = true;
    clipDuration = durationFor(audio.buffer.duration);
    axis = Math.max(audio.buffer.duration, clipDuration);
    refreshLengthLabel();
    dlg.showModal();
    drawWave();
    drawPlayhead();
    const r = detect(false);
    say(
      labels.length === 1
        ? "There is only one cue, so applying will just set its length."
        : r.filled === 0
          ? `Proposed times from ${r.found} detected pause${r.found === 1 ? "" : "s"}. Press Play to check, and drag any marker that is off.`
          : `Found only ${r.found} clear pause${r.found === 1 ? "" : "s"} for ${labels.length - 1} cue changes; ${r.filled} ${r.filled === 1 ? "was" : "were"} spread evenly. Try Tap along, or drag the markers.`,
      labels.length > 1 && r.filled > 0,
    );
  }

  window.addEventListener("resize", () => { if (dlg.open) { drawWave(); drawPlayhead(); } });
  return { open };
}
