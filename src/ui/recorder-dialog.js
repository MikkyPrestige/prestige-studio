// "Record" dialog: record the microphone, listen back, then use it as the
// voiceover. Nothing is uploaded; the recording stays in the browser.

import { btn, h, makeDialog } from "./dom.js";
import { RecorderError, explainMicError, recordingFileName, startRecording } from "../studio/recorder.js";

const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * @param {object} o
 * @param {(file: File) => void} o.onUse  receives the recording as a File
 * @param {() => void} o.pausePlayback
 */
export function createRecorderDialog({ onUse, pausePlayback, start = startRecording }) {
  let session = null;
  let timerId = 0;
  let meterCtx = null;
  let meterRaf = 0;
  let result = null; // { blob, mime, seconds } once stopped
  let reviewUrl = null;

  const stateEl = h("p", { class: "rec-state", role: "status" });
  const clockEl = h("div", { class: "rec-clock", "aria-hidden": "true", text: "0:00" });
  const meterFill = h("div", { class: "rec-meter-fill" });
  const meter = h("div", { class: "rec-meter", "aria-hidden": "true" }, meterFill);
  const errorEl = h("p", { class: "dialog-error", role: "alert", hidden: "" });
  const player = h("audio", { controls: "", class: "rec-player", hidden: "" });

  const recordBtn = btn("Start recording", () => begin(), "primary rec-big");
  const stopBtn = btn("Stop", () => stop(), "primary rec-big", { hidden: "" });
  const againBtn = btn("Record again", () => begin(), "secondary small", { hidden: "" });
  const useBtn = btn("Use this recording", () => use(), "primary small", { hidden: "" });

  const dlg = makeDialog(
    "Record voiceover",
    h("p", { class: "dialog-note", text: "Speak one line per cue, with a clear pause between lines, so Time to voiceover can find where each starts. Your recording stays on this device." }),
    stateEl, clockEl, meter, errorEl, player,
    h("div", { class: "dialog-actions" }, recordBtn, stopBtn, againBtn, useBtn),
  );
  dlg.classList.add("rec-dialog");
  dlg.addEventListener("close", () => teardown());

  function setError(text) {
    errorEl.textContent = text || "";
    errorEl.hidden = !text;
  }

  function show(mode) {
    recordBtn.hidden = mode !== "idle";
    stopBtn.hidden = mode !== "recording";
    againBtn.hidden = mode !== "review";
    useBtn.hidden = mode !== "review";
    player.hidden = mode !== "review";
    meter.hidden = mode === "review";
    clockEl.hidden = mode === "idle";
  }

  function releaseReview() {
    if (reviewUrl) { URL.revokeObjectURL(reviewUrl); reviewUrl = null; }
    player.removeAttribute("src");
    player.load?.();
    result = null;
  }

  function stopMeter() {
    cancelAnimationFrame(meterRaf);
    clearInterval(timerId);
    if (meterCtx) { meterCtx.close?.(); meterCtx = null; }
    meterFill.style.width = "0%";
  }

  function teardown() {
    stopMeter();
    if (session) { session.cancel(); session = null; }
    releaseReview();
    setError("");
  }

  function watchLevel(stream) {
    try {
      meterCtx = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = meterCtx.createAnalyser();
      analyser.fftSize = 512;
      meterCtx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        meterFill.style.width = `${Math.min(100, (peak / 128) * 140)}%`;
        meterRaf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // No level meter is not a reason to stop recording.
    }
  }

  async function begin() {
    setError("");
    releaseReview();
    pausePlayback();
    recordBtn.disabled = true;
    stateEl.textContent = "Waiting for microphone permission...";
    try {
      session = await start({ onLimit: () => stop(true) });
    } catch (err) {
      recordBtn.disabled = false;
      session = null;
      stateEl.textContent = "Could not start recording.";
      setError(err instanceof RecorderError ? err.message : explainMicError(err));
      show("idle");
      return;
    }
    recordBtn.disabled = false;
    stateEl.textContent = "Recording. Speak now.";
    clockEl.textContent = "0:00";
    show("recording");
    watchLevel(session.stream);
    const s = session;
    timerId = setInterval(() => { clockEl.textContent = fmtClock(s.elapsed()); }, 250);
    stopBtn.focus();
  }

  async function stop(hitLimit = false) {
    if (!session) return;
    const s = session;
    session = null;
    stopMeter();
    stopBtn.disabled = true;
    try {
      result = await s.stop();
    } catch (err) {
      stopBtn.disabled = false;
      stateEl.textContent = "Nothing to keep.";
      setError(err instanceof RecorderError ? err.message : explainMicError(err));
      show("idle");
      return;
    }
    stopBtn.disabled = false;
    reviewUrl = URL.createObjectURL(result.blob);
    player.src = reviewUrl;
    clockEl.textContent = fmtClock(result.seconds);
    stateEl.textContent = `${hitLimit ? "Reached the length limit. " : ""}Recorded ${result.seconds.toFixed(1)}s. Listen back, then use it or record again.`;
    show("review");
    useBtn.focus();
  }

  function use() {
    if (!result) return;
    const file = new File([result.blob], recordingFileName(new Date(), result.mime), { type: result.mime });
    dlg.close();
    onUse(file);
  }

  function open() {
    teardown();
    stateEl.textContent = "Press Start, then speak.";
    clockEl.textContent = "0:00";
    show("idle");
    dlg.showModal();
  }

  return { open };
}
