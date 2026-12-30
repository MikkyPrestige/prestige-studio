// The "Tighten to the beat" dialog: says what would change, then changes it.

import { analyseSong, monoSamples } from "../studio/beatGrid.js";
import { tighten } from "../studio/tighten.js";
import { TRANSITION_STYLES } from "../studio/transitions.js";
import { btn, h, makeDialog } from "./dom.js";

const styleName = (id) => TRANSITION_STYLES.find((s) => s.id === id)?.label ?? id;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * @param {object} o  getAudio() -> {buffer}|null, getText() -> the sheet's JSON,
 *                    apply(text, message) -> true or why not
 */
export function createTightenDialog({ getAudio, getText, apply }) {
  const summary = h("p", { class: "dialog-note" });
  const cutsBox = h("input", { type: "checkbox", checked: true });
  const styleBox = h("input", { type: "checkbox", checked: true });
  const cutsText = h("span");
  const styleText = h("span");
  const choices = h("div", { class: "tighten-choices" },
    h("label", {}, cutsBox, cutsText),
    h("label", {}, styleBox, styleText));
  const list = h("ul", { class: "tighten-list" });
  const details = h("details", {}, h("summary", { text: "Show each change" }), list);
  const go = btn("Apply", () => run());
  const undo = btn("Undo last tighten", () => {
    if (apply(last.before, "Put the cuts and transitions back.") === true) dlg.close();
  }, "secondary");
  const actions = h("div", { class: "dialog-actions" }, go, undo);
  const dlg = makeDialog("Tighten to the beat", summary, choices, details, actions);

  let song = null;
  let analysed = null; // the AudioBuffer `song` belongs to
  let last = null; // { before, after } of the last change made here

  const parse = () => {
    try {
      const sheet = JSON.parse(getText());
      return Array.isArray(sheet?.cues) && sheet.cues.every((c) => c && Number.isFinite(c.start) && Number.isFinite(c.end)) ? sheet : null;
    } catch { return null; }
  };

  const plan = () => tighten(parse(), song, { cuts: cutsBox.checked, transitions: styleBox.checked });

  function show() {
    const sheet = parse();
    const all = tighten(sheet, song);
    const largest = Math.max(0, ...all.moved.map((m) => Math.abs(m.to - m.from)));
    cutsText.textContent = all.moved.length
      ? `Move ${plural(all.moved.length, "cut")} onto the beat (at most ${largest.toFixed(2)} s)`
      : "No cuts need moving";
    const hits = all.styled.filter((s) => s.kind === "hit").length;
    styleText.textContent = all.styled.length
      ? `Change ${plural(all.styled.length, "transition")}: ${hits} where the song jumps, ${all.styled.length - hits} where it drops`
      : "Transitions already follow the loudness";
    const clear = song.clear.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(", ");
    summary.textContent = `${Math.round(song.bpm)} BPM. ${clear ? `Beat clear from ${clear}.` : "No clear beat found, so cuts stay where they are."}`
      + (all.unclear && clear ? ` ${plural(all.unclear, "cut")} outside that ${all.unclear === 1 ? "is" : "are"} left alone.` : "");
    const chosen = plan();
    list.replaceChildren(
      ...chosen.moved.map((m) => h("li", { text: `Cue ${m.cue}: starts ${m.from.toFixed(2)} → ${m.to.toFixed(2)} s` })),
      ...chosen.styled.map((s) => h("li", { text: `Cue ${s.cue}: ${styleName(s.style)} (song ${s.kind === "hit" ? "jumps" : "drops"})` })));
    details.hidden = !list.children.length;
    go.disabled = !list.children.length;
    undo.hidden = !(last && last.after === getText());
  }
  cutsBox.addEventListener("change", show);
  styleBox.addEventListener("change", show);

  function run() {
    const before = getText();
    const done = plan();
    const after = JSON.stringify(done.sheet, null, 2);
    const result = apply(after, `Moved ${plural(done.moved.length, "cut")}, changed ${plural(done.styled.length, "transition")}.`);
    if (result !== true) { summary.textContent = result; return; }
    last = { before, after };
    dlg.close();
  }

  return {
    open() {
      const audio = getAudio();
      const ready = audio && parse();
      for (const node of [choices, details, actions]) node.hidden = !ready;
      if (!ready) summary.textContent = audio ? "Fix the sheet's errors first." : "Load the song with the Audio button first.";
      dlg.showModal();
      if (!ready) return;
      summary.textContent = "Listening for the beat…";
      for (const node of [choices, details, actions]) node.hidden = true;
      // a moment for the dialog to paint before the work starts
      setTimeout(() => {
        if (analysed !== audio.buffer) {
          const { samples, sampleRate } = monoSamples(audio.buffer);
          song = analyseSong(samples, sampleRate);
          analysed = audio.buffer;
        }
        for (const node of [choices, actions]) node.hidden = false;
        show();
      }, 30);
    },
  };
}
