// "Song builder": type the lyrics with [Section] headers, get the timing by
// listening (on a laptop) or tapping along, choose a look and the rigs per
// section, and build the whole cue sheet. All text is set with textContent.

import { btn, h, makeDialog } from "./dom.js";
import { LIB_URL, MAX_SECONDS, transcribe } from "../studio/transcribe.js";
import { LANGUAGES, isCased, isScriptLanguage, loadLanguage, modelChoices } from "../studio/languages.js";
import { toPieces } from "../studio/transcript.js";
import { SECTION_NAMES, buildSong, cutClip, heardWords, parseSong } from "../studio/songBuild.js";
import { createSongDraft } from "../studio/songDraft.js";
import { applyLook } from "../studio/songLooks.js";
import { PALETTES } from "../studio/palettes.js";
import { fontOf } from "../studio/fonts.js";
import { TRANSITION_STYLES } from "../studio/transitions.js";
import { durationFor } from "../studio/voTiming.js";
import { MOODS, moodRigs } from "../studio/moods.js";
import { analyseSong, monoSamples } from "../studio/beatGrid.js";
import { snapTap } from "../studio/tapTiming.js";

const TAP_LAG_SEC = 0.15; // people tap a little after they hear the line start
const LEAD_IN_SEC = 3; // playback starts this far before the first line to tap

const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

/**
 * @param {object} o
 * @param {() => ({ buffer: AudioBuffer, name: string } | null)} o.getAudio
 * @param {() => string} o.getText
 * @param {(text: string, message: string) => void} o.replaceText
 * @param {() => void} o.pausePlayback
 * @param {(msg: string, isError?: boolean) => void} o.setStatus
 * @param {{id:string, category:string}[]} o.rigs  the rigs a section can use
 * @param {boolean} [o.canListen]  false on phones: they close the page while the model runs
 * @param {Storage|null} [o.storage]
 */
export function createSongDialog({ getAudio, getText, replaceText, pausePlayback, setStatus, rigs, canListen = true, storage = null, libUrl = LIB_URL, run = transcribe, sleepStage = () => {}, wakeStage = () => {} }) {
  const draft = createSongDraft(storage);
  let audio = null;
  let job = null;
  let tapping = null; // index of the next line to tap

  // ---- playback for tapping: its own audio path, so the stage is left alone ----
  let ctx = null;
  let source = null;
  let startedAt = 0;
  let offset = 0;
  const playTime = () => offset + ctx.currentTime - startedAt;
  function stopPlayback() {
    if (!source) return;
    source.onended = null;
    try { source.stop(); } catch { /* already stopped */ }
    source.disconnect();
    source = null;
  }
  function play(from) {
    stopPlayback();
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.();
    offset = from;
    source = ctx.createBufferSource();
    source.buffer = audio.buffer;
    source.connect(ctx.destination);
    source.onended = () => stopTapping();
    startedAt = ctx.currentTime;
    source.start(0, from);
  }

  // ---- the parts ----
  const intro = h("p", { class: "dialog-note", text: "Put a header above each part; long rows are split at their punctuation: [Intro], [Verse], [Pre-chorus], [Chorus], [Bridge], [Break], [Outro]. Write a repeated chorus out again." });
  const fileInfo = h("p", { class: "dialog-note" });
  const lyricsBox = h("textarea", { class: "name-input tr-script sb-lyrics", rows: "10", spellcheck: "false", "aria-label": "Lyrics with section headers", placeholder: "[Intro]\n[Verse]\nfirst line\nsecond line\n[Chorus]\n..." });
  const languageSelect = h("select", { class: "name-input", "aria-label": "Language of the song" },
    ...Object.entries(LANGUAGES).filter(([code]) => !isScriptLanguage(code)).map(([code, l]) => h("option", { value: code, text: l.name })));
  const modelSelect = h("select", { class: "name-input", "aria-label": "Speech model" });
  const fillModels = () => {
    modelSelect.replaceChildren(...modelChoices(languageSelect.value).map(([key, m]) => h("option", { value: key, text: m.label })));
    modelSelect.value = "better";
  };
  languageSelect.addEventListener("change", fillModels);
  const listenBtn = btn("Listen for timing", () => listen(), "primary small");
  const tapAllBtn = btn("Tap along", () => startTapping(0), "secondary small");
  const listenNote = h("p", { class: "dialog-note", text: "Listening needs a laptop: a phone closes the page while the model runs. Tap along works here." });
  const listenRow = h("div", { class: "sb-listen" }, languageSelect, modelSelect);
  listenNote.hidden = canListen;
  listenRow.hidden = !canListen;
  listenBtn.hidden = !canListen;

  const progressText = h("p", { class: "dialog-note", role: "status" });
  const bar = h("progress", { class: "tr-bar", max: "100" });
  const working = h("div", { class: "sb-working" }, progressText, bar, btn("Cancel", () => cancel(), "secondary small"));

  const nextLine = h("p", { class: "sb-next-text", role: "status" });
  const nextBtn = btn("This line starts now", () => tap(), "primary sb-next");
  const backBtn = btn("Back one line", () => backOne(), "secondary small");
  const tapPanel = h("div", { class: "sb-tap" }, nextLine, nextBtn,
    h("div", { class: "dialog-actions" }, backBtn, btn("Stop", () => stopTapping(), "secondary small")));

  const summary = h("p", { class: "dialog-note", role: "status" });
  const listEl = h("ol", { class: "tr-list sb-lines" });
  const rigsEl = h("div", { class: "sb-rigs" });
  const lookSelect = h("select", { class: "name-input", "aria-label": "Look set" },
    h("option", { value: "Music", text: "Music looks" }),
    h("option", { value: "LUKSO", text: "LUKSO looks" }),
    h("option", { value: "keep", text: "Keep the sheet's look" }));
  const moodSelect = h("select", { class: "name-input", "aria-label": "Mood" },
    h("option", { value: "", text: "No mood" }),
    ...MOODS.map((m) => h("option", { value: m.id, text: `${m.name} mood` })));
  moodSelect.addEventListener("change", () => { draft.setMood(moodSelect.value); render(); });
  // the rig lists are grouped by mood; a rig in two moods is listed under the first
  const rigGroups = () => {
    const left = new Map(rigs.map((r) => [r.id, r]));
    const groups = MOODS.map((m) => [m.name, moodRigs(m).map((id) => left.get(id)).filter((r) => r && left.delete(r.id))]);
    if (left.size) groups.push(["Other", [...left.values()]]);
    return groups.filter(([, list]) => list.length).map(([label, list]) => h("optgroup", { label }, ...list.map((r) => h("option", { value: r.id, text: r.id }))));
  };
  const chip = h("span", { class: "sb-chip", "aria-hidden": "true" });
  const lookName = h("strong", {});
  const lookDetail = h("span", {});
  const lookText = h("p", { class: "sb-look-text", role: "status" }, lookName, lookDetail);
  const shuffleBtn = btn("Shuffle", () => { draft.shuffle(); render(); }, "secondary small");
  const lookRow = h("div", { class: "sb-look" }, moodSelect, lookSelect,
    h("div", { class: "sb-look-now" }, chip, lookText, shuffleBtn));
  lookSelect.addEventListener("change", () => { draft.setLookSet(lookSelect.value); render(); });
  const upperBox = h("input", { type: "checkbox", id: "sb-upper" });
  upperBox.checked = true;
  const upperLabel = h("label", { class: "vo-check", for: "sb-upper" }, upperBox, h("span", { text: "UPPERCASE lyrics" }));
  const buildBtn = btn("Build the sheet", () => apply(), "primary small");
  const wordsBox = h("input", { type: "checkbox", id: "sb-words" });
  wordsBox.checked = true;
  const wordsLabel = h("label", { class: "vo-check", for: "sb-words" }, wordsBox, h("span", { text: "Light up each word on tapped lines (estimated)" }));
  const errorEl = h("p", { class: "dialog-error", role: "alert" });
  const chorusSelect = h("select", { class: "name-input", "aria-label": "Which chorus" });
  const shortBtn = btn("Make a chorus Short", () => makeShort(), "secondary small");
  const shortRow = h("div", { class: "sb-short" },
    h("p", { class: "dialog-note", text: "A vertical sheet of one chorus with that part of the song. It replaces the sheet in the editor, so save the full video first. Rigs and words you changed there carry over." }),
    chorusSelect, shortBtn);

  const main = h("div", { class: "sb-main" },
    intro, fileInfo, lyricsBox, listenRow, listenNote,
    h("div", { class: "dialog-actions" }, listenBtn, tapAllBtn),
    summary, listEl, lookRow, rigsEl, upperLabel, wordsLabel,
    h("div", { class: "dialog-actions" }, buildBtn),
    shortRow);
  const dlg = makeDialog("Song builder", main, working, tapPanel, errorEl);
  dlg.classList.add("tr-dialog", "sb-dialog");
  dlg.addEventListener("close", () => {
    cancel();
    stopTapping();
    ctx?.close?.();
    ctx = null;
  });

  const setError = (text) => { errorEl.textContent = text || ""; errorEl.hidden = !text; };
  const panel = (name) => {
    main.hidden = name !== "main";
    working.hidden = name !== "working";
    tapPanel.hidden = name !== "tap";
  };

  // ---- the line times and the rigs ----
  function render() {
    const { song, times } = draft.timed(audio.buffer.duration, timing());
    const timed = draft.hasHeard() || times.some((t) => t.source === "tap");
    const guesses = times.filter((t) => t.source === "guess").length;
    summary.textContent = [
      song.lines.length === 0 ? "" : !timed ? "No timing yet. Listen, or tap along." : guesses ? `${song.lines.length - guesses} of ${song.lines.length} lines timed. Lines marked ? are guesses: tap from there.` : `All ${song.lines.length} lines timed.`,
      ...song.notes,
    ].filter(Boolean).join(" ");
    listEl.replaceChildren(...(timed ? song.lines.map((l, i) => h("li", { class: times[i].source === "guess" ? "guess" : "" },
      h("span", { class: "vo-times", text: `${clock(times[i].start)}${times[i].source === "guess" ? " ?" : ""}` }),
      h("span", { class: "sb-text", text: l.text }),
      btn("Tap from here", () => startTapping(i), "secondary small"))) : []));
    const kinds = [...new Set(song.sections.map((s) => s.kind))];
    if (song.lines.length) {
      // silences get visuals even when no header names them
      for (const k of ["intro", "break", "outro"]) if (!kinds.includes(k)) kinds.push(k);
    }
    showLook();
    const sets = draft.sets;
    const open = new Set([...rigsEl.children].filter((d) => d.open).map((d) => d.dataset.kind));
    rigsEl.replaceChildren(...kinds.map((kind) => h("details", { "data-kind": kind, ...(open.has(kind) ? { open: "" } : {}) },
      h("summary", { text: `${SECTION_NAMES[kind]} rigs` }),
      ...sets[kind].map((id, i) => {
        const select = h("select", { class: "name-input", "aria-label": `${SECTION_NAMES[kind]} rig ${i + 1}` },
          ...rigGroups());
        select.value = id;
        select.addEventListener("change", () => draft.setRig(kind, i, select.value));
        return select;
      }))));
    listenBtn.disabled = song.lines.length === 0 || audio.buffer.duration > MAX_SECONDS;
    listenBtn.textContent = draft.hasHeard() ? "Listen again" : "Listen for timing";
    tapAllBtn.disabled = song.lines.length === 0;
    buildBtn.disabled = !timed || song.lines.length === 0;
    const choruses = timed ? fresh(current() ?? {}).spans?.filter((s) => s.kind === "chorus") ?? [] : [];
    shortRow.hidden = choruses.length === 0;
    const picked = chorusSelect.selectedIndex;
    chorusSelect.replaceChildren(...choruses.map((s, i) => h("option", { value: String(i), text: `Chorus ${i + 1} at ${clock(s.start)}, ${Math.round(s.end - s.start)}s` })));
    chorusSelect.selectedIndex = picked >= 0 && picked < choruses.length ? picked : 0;
  }
  function showLook() {
    const look = draft.look;
    lookSelect.value = draft.lookSet;
    moodSelect.value = draft.mood;
    chip.hidden = !look;
    if (look) {
      chip.style.background = `linear-gradient(${PALETTES[look.background].stops.map(([at, hex]) => `${hex} ${at * 100}%`).join(", ")})`;
      chip.style.borderColor = look.accent;
    }
    lookName.textContent = look ? look.name : "Your own look";
    lookDetail.textContent = look
      ? `${PALETTES[look.background].label}, ${fontOf(look.font).label}, ${TRANSITION_STYLES.find((t) => t.id === look.transition).label}, chorus ${look.chorus === `${look.background}-lift` ? "brighter" : `in ${PALETTES[look.chorus.replace("-lift", "")].label}`}, instrumentals in ${PALETTES[look.rest].label}`
      : "Shuffle still changes the rig order.";
  }
  lyricsBox.addEventListener("input", () => { draft.setLyrics(lyricsBox.value); render(); });

  // ---- listening ----
  async function listen() {
    setError("");
    panel("working");
    bar.removeAttribute("value");
    progressText.textContent = "Preparing the audio...";
    sleepStage();
    const mine = run({
      buffer: audio.buffer,
      model: modelSelect.value,
      language: languageSelect.value,
      libUrl,
      onProgress: (p) => {
        progressText.textContent = p.message;
        if (typeof p.pct === "number") bar.value = Math.max(0, Math.min(100, p.pct));
        else bar.removeAttribute("value");
      },
    });
    job = mine;
    try {
      const words = heardWords(toPieces(await mine.promise));
      if (job !== mine) return;
      if (words.length) draft.setHeard(words);
      else setError("No singing was recognised. Tap along instead.");
    } catch (err) {
      if (job !== mine) return;
      if (err?.code !== "cancelled") setError(err?.message || "Listening failed. Tap along instead.");
    }
    job = null;
    wakeStage();
    panel("main");
    render();
  }
  function cancel() {
    if (!job) return;
    job.cancel();
    job = null;
    wakeStage();
    panel("main");
  }

  // ---- tapping ----
  let history = [];
  let song = null; // the loaded song's beat
  let beatFor = null;
  function showNext() {
    const { lines } = parseSong(draft.lyrics);
    nextLine.textContent = `${tapping + 1} of ${lines.length}: ${lines[tapping].text}`;
    backBtn.disabled = history.length === 0;
  }
  function startTapping(from) {
    setError("");
    const { times } = draft.timed(audio.buffer.duration, timing());
    if (!times.length) return;
    const lead = from === 0 && !draft.hasHeard() ? 0 : Math.max(0, times[from].start - LEAD_IN_SEC);
    tapping = from;
    history = [];
    beat(); // worked out before the song starts, so no tap waits for it
    panel("tap");
    showNext();
    play(Math.min(lead, audio.buffer.duration - 0.1));
    nextBtn.focus();
  }
  function tap() {
    if (tapping === null) return;
    const at = playTime() - TAP_LAG_SEC;
    history.push({ before: draft.tapAt(tapping), at });
    draft.tap(tapping, snapTap(beat(), at));
    tapping += 1;
    if (tapping >= parseSong(draft.lyrics).lines.length) stopTapping();
    else showNext();
  }
  // the last tap is taken back and the song replays from just before it
  function backOne() {
    const last = history.pop();
    if (tapping === null || !last) return;
    tapping -= 1;
    draft.tap(tapping, last.before);
    showNext();
    play(Math.max(0, last.at - LEAD_IN_SEC));
    nextBtn.focus();
  }
  function beat() {
    if (beatFor !== audio.buffer) {
      beatFor = audio.buffer;
      try { song = analyseSong(monoSamples(audio.buffer), audio.buffer.sampleRate); } catch { song = null; }
    }
    return song;
  }
  function stopTapping() {
    stopPlayback();
    if (tapping === null) return;
    tapping = null;
    panel("main");
    render();
  }

  // ---- build ----
  const timing = () => ({ estimateWords: wordsBox.checked });
  function current() {
    try {
      const sheet = JSON.parse(getText());
      return sheet && typeof sheet === "object" && !Array.isArray(sheet) ? sheet : null;
    } catch { return null; }
  }
  function fresh(base) {
    const { song, times } = draft.timed(audio.buffer.duration, timing());
    return buildSong(applyLook(base, draft.look), song, times, audio.buffer.duration, { sets: draft.sets, spares: draft.spares, upper: upperBox.checked && isCased(languageSelect.value), chorusBackground: draft.look?.chorus, verseBackground: draft.look?.verse, restBackground: draft.look?.rest });
  }
  function makeShort() {
    const base = current();
    if (!base) { setError("The cue sheet is not valid JSON. Fix it in the editor first."); return; }
    const built = fresh(base);
    const span = built.spans?.filter((s) => s.kind === "chorus")[Number(chorusSelect.value)];
    if (!span) { setError(built.notes.join(" ")); return; }
    // cut the video in the editor when it is this song's, so hand changes are kept
    const own = base.captionStyle === "lyric" && !base.audioStart && base.duration === durationFor(audio.buffer.duration);
    const clip = cutClip(own ? base : built.sheet, span.start, span.end);
    if (!clip) { setError("That chorus has no cues in the sheet."); return; }
    if (!own) draft.markBuilt();
    dlg.close();
    replaceText(
      JSON.stringify(clip, null, 2),
      `Made a ${Math.round(clip.duration)}s vertical chorus sheet. Undo replace brings back the old sheet.`,
    );
  }
  function apply() {
    const base = current();
    if (!base) { setError("The cue sheet is not valid JSON. Fix it in the editor first."); return; }
    const built = fresh(base);
    if (!built.sheet) { setError(built.notes.join(" ")); return; }
    const look = draft.look;
    draft.markBuilt();
    dlg.close();
    replaceText(
      JSON.stringify(built.sheet, null, 2),
      `Built ${built.sheet.cues.length} cues from ${audio.name || "the song"}${look ? ` in the ${look.name} look` : ""}. ${built.notes.join(" ")} Undo replace brings back the old sheet.`,
    );
  }

  function open() {
    const a = getAudio();
    if (!a?.buffer) { setStatus("Load the song first (the Audio button), and wait for it to finish analysing.", true); return; }
    pausePlayback();
    audio = a;
    draft.useSong(a.name || "song", a.buffer.duration);
    lyricsBox.value = draft.lyrics;
    languageSelect.value = loadLanguage(storage);
    if (!languageSelect.value) languageSelect.value = "en";
    fillModels();
    fileInfo.textContent = `${a.name || "Song"}: ${clock(a.buffer.duration)}${a.buffer.duration > MAX_SECONDS ? `. Listening works up to ${MAX_SECONDS / 60} minutes.` : ""}`;
    setError("");
    panel("main");
    render();
    dlg.showModal();
  }

  return { open };
}
