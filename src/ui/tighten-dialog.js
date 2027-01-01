// The "Tighten to the beat" dialog: says what would change, then changes it.

import { analyseSong, halfBeatLater, monoSamples } from "../studio/beatGrid.js";
import { tighten } from "../studio/tighten.js";
import { pace, samePace } from "../studio/pace.js";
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
  const paceBox = h("input", { type: "checkbox", checked: true });
  const paceText = h("span");
  const rigBox = h("input", { type: "checkbox", checked: true });
  const rigText = h("span");
  const halfBox = h("input", { type: "checkbox" });
  const choices = h("div", { class: "tighten-choices" },
    h("label", {}, cutsBox, cutsText),
    h("label", {}, styleBox, styleText),
    h("label", {}, paceBox, paceText),
    h("label", {}, rigBox, rigText),
    h("label", {}, halfBox, h("span", { text: "Cuts sound off the beat? Move the beat by half" })));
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

  const heard = () => (halfBox.checked ? halfBeatLater(song) : song);
  // cuts and transitions first, so the punches are placed inside the final cues
  const plan = () => {
    const tight = tighten(parse(), heard(), { cuts: cutsBox.checked, transitions: styleBox.checked });
    const paced = pace(tight.sheet, heard(), { punches: paceBox.checked, secondRig: rigBox.checked });
    return { ...tight, ...paced };
  };

  function show() {
    const sheet = parse();
    const all = tighten(sheet, heard());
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
    const full = pace(all.sheet, heard());
    const paced = samePace(all.sheet, full.sheet) && (full.punched.length || full.drifted.length);
    paceText.textContent = paced
      ? `Pacing already applied: ${plural(full.punched.length, "punch-in")}, ${plural(full.drifted.length, "slow move")}`
      : full.punched.length || full.drifted.length
      ? `Pace by loudness: ${plural(full.punched.length, "punch-in")} on chorus and loud lines, ${plural(full.drifted.length, "slow move")} on quiet ones`
      : "No line stands out enough to change the pace";
    rigText.textContent = paced && full.swapped.length
      ? "Second rig already applied"
      : full.swapped.length
      ? `Second rig on the last chorus (${plural(full.swapped.length, "line")})`
      : "No second rig for the last chorus";
    rigBox.disabled = !paceBox.checked || !full.swapped.length;
    const chosen = plan();
    if (samePace(all.sheet, chosen.sheet)) { chosen.punched = []; chosen.drifted = []; }
    list.replaceChildren(
      ...chosen.moved.map((m) => h("li", { text: `Cue ${m.cue}: starts ${m.from.toFixed(2)} → ${m.to.toFixed(2)} s` })),
      ...chosen.styled.map((s) => h("li", { text: `Cue ${s.cue}: ${styleName(s.style)} (song ${s.kind === "hit" ? "jumps" : "drops"})` })),
      ...chosen.punched.map((p) => h("li", { text: `Cue ${p.cue}: closer at ${p.at.toFixed(2)} s${chosen.swapped.some((w) => w.cue === p.cue) ? `, as ${chosen.swapped.find((w) => w.cue === p.cue).rig}` : ""}` })),
      ...chosen.drifted.map((d) => h("li", { text: `Cue ${d.cue}: slow move in` })));
    details.hidden = !list.children.length;
    go.disabled = !list.children.length;
    undo.hidden = !(last && last.after === getText());
  }
  cutsBox.addEventListener("change", show);
  styleBox.addEventListener("change", show);
  paceBox.addEventListener("change", show);
  rigBox.addEventListener("change", show);
  halfBox.addEventListener("change", show);

  function run() {
    const before = getText();
    const done = plan();
    const after = JSON.stringify(done.sheet, null, 2);
    const result = apply(after, `Moved ${plural(done.moved.length, "cut")}, changed ${plural(done.styled.length, "transition")}, added ${plural(done.punched.length, "punch-in")}.`);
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
          halfBox.checked = false;
        }
        for (const node of [choices, actions]) node.hidden = false;
        show();
      }, 30);
    },
  };
}
