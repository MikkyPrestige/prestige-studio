// "Auto-captions": listens to the loaded voiceover on this device, shows what
// it heard (editable), and writes captions and cue times into the sheet.
// All text is set with textContent.

import { btn, h, makeDialog } from "./dom.js";
import { WARN_SECONDS, MAX_SECONDS, LIB_URL, transcribe } from "../studio/transcribe.js";
import { DEFAULT_LANGUAGE, LANGUAGES, isCased, loadLanguage, modelChoices, saveLanguage } from "../studio/languages.js";
import { markDone, markStart } from "../studio/crashGuard.js";
import { planCues, toPhrases, toPieces } from "../studio/transcript.js";

const fmt = (t) => (Number.isFinite(t) ? t.toFixed(2) : "–");

/**
 * @param {object} o
 * @param {() => ({ buffer: AudioBuffer, name: string } | null)} o.getAudio
 * @param {() => string} o.getText
 * @param {(text: string, message: string) => void} o.replaceText
 * @param {() => void} o.pausePlayback
 * @param {(msg: string, isError?: boolean) => void} o.setStatus
 * @param {string} [o.libUrl]
 * @param {typeof transcribe} [o.run]  injectable for tests
 * @param {Storage|null} [o.prefStorage]  remembers the chosen language
 * @param {(job: { model: string, language: string, lowMemory: boolean }) => Promise<boolean>} [o.handOff]
 *   Phones: leave the studio and listen on a plain page instead. Resolves true
 *   when the page is on its way (nothing more to do here), false to listen here.
 */
export function createTranscribeDialog({ getAudio, getText, replaceText, pausePlayback, setStatus, libUrl = LIB_URL, run = transcribe, crashStorage = null, prefStorage = null, sleepStage = () => {}, wakeStage = () => {}, handOff = null }) {
  let audio = null;
  let sheet = null;
  let job = null;
  let phrases = []; // [{ text, start, end, keep }]
  let language = loadLanguage(prefStorage);

  const intro = h("p", {
    class: "dialog-note",
    text: "Listens to your voiceover on this device and writes what it hears as captions, with times. Nothing is uploaded. The first time, the speech model downloads once (free) and is then kept in your browser.",
  });
  const fileInfo = h("p", { class: "dialog-note" });
  const languageSelect = h("select", { class: "name-input", "aria-label": "Language of the voiceover" },
    ...Object.entries(LANGUAGES).map(([code, l]) => h("option", { value: code, text: l.name === l.native ? l.name : `${l.name} (${l.native})` })));
  languageSelect.value = language;
  const languageNote = h("p", { class: "dialog-note", text: "Other languages use a larger speech model, so the first download is bigger. Quick is fastest; Better is noticeably more accurate." });
  const modelSelect = h("select", { class: "name-input", "aria-label": "Speech model" });
  const fillModels = () => {
    const keep = modelSelect.value;
    modelSelect.replaceChildren(...modelChoices(language).map(([key, m]) => h("option", { value: key, text: m.label })));
    if (keep) modelSelect.value = keep;
    languageNote.hidden = language === DEFAULT_LANGUAGE;
    upperLabel.hidden = !isCased(language);
  };
  languageSelect.addEventListener("change", () => {
    language = languageSelect.value;
    saveLanguage(prefStorage, language);
    fillModels();
  });
  const startBtn = btn("Start", () => start(), "primary small");
  const setup = h("div", { class: "tr-setup" }, fileInfo, languageSelect, languageNote, modelSelect, h("div", { class: "dialog-actions" }, startBtn));

  const progressText = h("p", { class: "dialog-note", role: "status" });
  const bar = h("progress", { class: "tr-bar", max: "100", value: "0" });
  const cancelBtn = btn("Cancel", () => cancel(), "secondary small");
  const working = h("div", { class: "tr-working", hidden: "" }, progressText, bar, h("div", { class: "dialog-actions" }, cancelBtn));

  const listEl = h("ol", { class: "tr-list" });
  const modeFit = h("input", { type: "radio", name: "tr-mode", id: "tr-fit", value: "fit" });
  const modePhrases = h("input", { type: "radio", name: "tr-mode", id: "tr-phrases", value: "phrases" });
  const fitLabel = h("label", { for: "tr-fit" }, modeFit, h("span"));
  const phrasesLabel = h("label", { for: "tr-phrases" }, modePhrases, h("span"));
  const upperBox = h("input", { type: "checkbox", id: "tr-upper" });
  upperBox.checked = true;
  const upperLabel = h("label", { class: "vo-check", for: "tr-upper" }, upperBox, h("span", { text: "UPPERCASE captions" }));
  const lengthBox = h("input", { type: "checkbox", id: "tr-length" });
  lengthBox.checked = true;
  const previewEl = h("ol", { class: "vo-list tr-preview" });
  const notesEl = h("p", { class: "dialog-note", role: "status" });
  const applyBtn = btn("Apply to cue sheet", () => apply(), "primary small");
  const againBtn = btn("Listen again", () => showSetup(), "secondary small");
  const result = h("div", { class: "tr-result", hidden: "" },
    h("p", { class: "dialog-note", text: "Fix any wrong words, and remove lines that are not speech." }),
    listEl,
    h("div", { class: "tr-options" },
      h("div", { class: "tr-radios" }, fitLabel, phrasesLabel),
      upperLabel,
      h("label", { class: "vo-check", for: "tr-length" }, lengthBox, h("span", { class: "tr-length-text" }))),
    h("p", { class: "dialog-note", text: "Result:" }), previewEl, notesEl,
    h("div", { class: "dialog-actions" }, applyBtn, againBtn));

  const errorEl = h("p", { class: "dialog-error", role: "alert", hidden: "" });
  const dlg = makeDialog("Auto-captions", intro, setup, working, errorEl, result);
  dlg.classList.add("tr-dialog");
  fillModels();
  dlg.addEventListener("close", () => { job?.cancel(); job = null; if (crashStorage) markDone(crashStorage); wakeStage(); });

  const setError = (text) => { errorEl.textContent = text || ""; errorEl.hidden = !text; };
  const panel = (name) => {
    setup.hidden = name !== "setup";
    working.hidden = name !== "working";
    result.hidden = name !== "result";
    intro.hidden = name === "result";
  };

  function showSetup() {
    setError("");
    const secs = audio.buffer.duration;
    fileInfo.textContent = `${audio.name || "Voiceover"}: ${secs.toFixed(1)}s.${secs > WARN_SECONDS ? " That is long, so it may take several minutes." : ""}`;
    startBtn.disabled = secs > MAX_SECONDS;
    if (secs > MAX_SECONDS) setError(`Auto-captions works on audio up to ${MAX_SECONDS / 60} minutes.`);
    panel("setup");
  }

  async function start() {
    setError("");
    panel("working");
    bar.removeAttribute("value");
    progressText.textContent = "Preparing the audio...";
    if (handOff) {
      progressText.textContent = "Opening a clean page to listen on...";
      let away = false;
      try { away = await handOff({ model: modelSelect.value, language, lowMemory: false }); } catch { away = false; }
      if (away) return;
      progressText.textContent = "Preparing the audio...";
    }
    if (crashStorage) markStart(crashStorage);
    sleepStage();
    job = run({
      buffer: audio.buffer,
      model: modelSelect.value,
      language,
      libUrl,
      onProgress: (p) => {
        progressText.textContent = p.message;
        if (typeof p.pct === "number") bar.value = Math.max(0, Math.min(100, p.pct));
        else bar.removeAttribute("value");
      },
    });
    const mine = job;
    try {
      const output = await mine.promise;
      if (crashStorage) markDone(crashStorage);
      wakeStage();
      if (job !== mine) return;
      job = null;
      phrases = toPhrases(toPieces(output)).map((p) => ({ ...p, keep: true }));
      if (phrases.length === 0) {
        setError("No speech was found in that audio. Check the recording level, or try the Better model.");
        panel("setup");
        return;
      }
      showResult();
    } catch (err) {
      if (crashStorage) markDone(crashStorage);
      wakeStage();
      if (job !== mine) return;
      job = null;
      if (err?.code === "cancelled") { panel("setup"); return; }
      setError(err?.message || "Transcription failed.");
      panel("setup");
    }
  }

  function cancel() {
    if (crashStorage) markDone(crashStorage);
    wakeStage();
    job?.cancel();
    job = null;
    panel("setup");
  }

  // ---- the result: editable phrases and a live preview of the cues ----
  function showResult() {
    const n = sheet.cues.length;
    fitLabel.querySelector("span").textContent = `Fit my ${n} cue${n === 1 ? "" : "s"}`;
    phrasesLabel.querySelector("span").textContent = "One cue per line";
    (n >= 2 ? modeFit : modePhrases).checked = true;
    if (n < 2) modeFit.checked = false;
    lengthBox.parentElement.querySelector(".tr-length-text").textContent = "Set the clip length to the voiceover";
    renderList();
    renderPreview();
    panel("result");
  }

  function renderList() {
    listEl.replaceChildren(
      ...phrases.map((p, i) => {
        const input = h("input", { type: "text", class: "name-input tr-text", maxlength: "300", "aria-label": `Line ${i + 1}, from ${fmt(p.start)} seconds` });
        input.value = p.text;
        input.addEventListener("input", () => { p.text = input.value; renderPreview(); });
        const keep = h("input", { type: "checkbox", "aria-label": `Use line ${i + 1}` });
        keep.checked = p.keep;
        keep.addEventListener("change", () => { p.keep = keep.checked; li.classList.toggle("off", !p.keep); renderPreview(); });
        const li = h("li", { class: p.keep ? "" : "off" },
          h("span", { class: "vo-times", text: `${fmt(p.start)}s` }), keep, input);
        return li;
      }),
    );
  }

  const options = () => ({
    mode: modePhrases.checked ? "phrases" : "fit",
    upper: isCased(language) && upperBox.checked,
    glossary: language === DEFAULT_LANGUAGE, // the word fixes (LUKSO, LYX, LSP6) are English
    matchLength: lengthBox.checked,
    audioSeconds: audio.buffer.duration,
  });

  function currentPlan() {
    let current;
    try { current = JSON.parse(getText()); } catch { return { error: "The cue sheet is no longer valid JSON. Fix it in the editor first." }; }
    const used = phrases.filter((p) => p.keep && p.text.trim()).map(({ text, start, end, wordStarts }) => ({ text, start, end, wordStarts }));
    return { current, plan: planCues(current, used, options()) };
  }

  function renderPreview() {
    const { error, current, plan } = currentPlan();
    previewEl.replaceChildren();
    if (error) { notesEl.textContent = error; applyBtn.disabled = true; return; }
    applyBtn.disabled = !plan.sheet;
    notesEl.textContent = plan.notes.join(" ");
    if (current.cues.length !== sheet.cues.length) notesEl.textContent += " The cues in the editor changed; close this and reopen it.";
    if (!plan.sheet) return;
    plan.sheet.cues.forEach((c, i) => {
      previewEl.append(h("li", {},
        h("strong", { text: c.action || "(no action)" }),
        h("span", { class: "vo-times", text: `${fmt(c.start)}s to ${fmt(c.end)}s` }),
        h("span", { class: "vo-caption", text: c.caption })));
    });
  }
  for (const el of [modeFit, modePhrases, upperBox, lengthBox]) el.addEventListener("change", renderPreview);

  function apply() {
    const { plan } = currentPlan();
    if (!plan?.sheet) return;
    const count = plan.sheet.cues.length;
    dlg.close();
    replaceText(
      JSON.stringify(plan.sheet, null, 2),
      `Wrote captions and times for ${count} cue${count === 1 ? "" : "s"} from ${audio.name || "the voiceover"}. Check the wording, then Undo replace brings back the old sheet if needed.`,
    );
  }

  function open() {
    if (!prepare()) return;
    showSetup();
    dlg.showModal();
  }

  /** Opens straight on a finished run (the result came back from the captions page). */
  function openWithResult(output) {
    if (!prepare()) return false;
    phrases = toPhrases(toPieces(output)).map((p) => ({ ...p, keep: true }));
    if (phrases.length === 0) {
      setStatus("No speech was found in that audio. Check the recording level, or try the Better model.", true);
      return false;
    }
    showResult();
    dlg.showModal();
    return true;
  }

  function prepare() {
    const a = getAudio();
    if (!a || !a.buffer) {
      setStatus("Load or record a voiceover first, and wait for it to finish analysing.", true);
      return false;
    }
    let parsed;
    try { parsed = JSON.parse(getText()); } catch { parsed = null; }
    if (!parsed || !Array.isArray(parsed.cues) || parsed.cues.length === 0) {
      setStatus("Auto-captions needs a cue sheet with at least one cue. Fix the editor text first.", true);
      return false;
    }
    pausePlayback();
    audio = a;
    sheet = parsed;
    phrases = [];
    return true;
  }

  return { open, openWithResult };
}
