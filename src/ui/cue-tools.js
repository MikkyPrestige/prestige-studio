// Add / Split / Delete buttons for the cue timeline. They act on the cue (or
// gap) at the playhead and write through `onChange`, which puts the new text
// in the editor. Text from people or the registry is set with textContent.

import { btn, h, makeDialog } from "./dom.js";
import { createInlineNote } from "./inline-note.js";
import { planAdd, planDelete, planSplit, suggestAction } from "../studio/cueOps.js";

/**
 * @param {object} o
 * @param {HTMLElement} o.container
 * @param {{ id: string, category?: string, summary?: string }[]} o.actions  rigs to choose from
 * @param {() => { cues: object[], duration: number, time: number }} o.getState  the sheet on the stage and the playhead
 * @param {(plan: object) => true | string} o.onChange  writes a plan; true if it was accepted, otherwise the reason
 * @param {() => void} [o.onBlocked]  called when a button is refused, so the page can point at the playhead
 */
export function createCueTools({ container, actions, getState, onChange, onBlocked = () => {} }) {
  const addBtn = btn("Add cue", () => openAdd(), "secondary small", { title: "Add a cue at the playhead" });
  const splitBtn = btn("Split", () => run(planSplit), "secondary small", { title: "Cut the cue at the playhead in two" });
  const delBtn = btn("Delete", () => run(planDelete), "secondary small danger", { title: "Delete the cue at the playhead" });
  // The reason a button was refused sits right under the buttons, where the eye already is.
  const noteEl = h("p", { class: "cue-tools-note", role: "alert", hidden: "" });
  container.append(addBtn, splitBtn, delBtn, noteEl);
  const note = createInlineNote(noteEl);

  // One place for every refusal: say why next to the buttons and point at the playhead.
  function refuse(reason) {
    note.show(reason);
    onBlocked();
  }

  function run(planner) {
    note.clear();
    const { cues, duration, time } = getState();
    const plan = planner({ cues, duration, time });
    if (!plan.ok) return refuse(plan.reason);
    const result = onChange(plan);
    if (result !== true) refuse(result);
  }

  // ---- add dialog: pick the rig, optional caption ----
  const select = h("select", { class: "name-input", "aria-label": "Action for the new cue" });
  const groups = new Map();
  for (const a of actions) {
    const key = a.category || "other";
    if (!groups.has(key)) groups.set(key, h("optgroup", { label: key === "lukso" ? "LUKSO" : key[0].toUpperCase() + key.slice(1) }));
    groups.get(key).append(h("option", { value: a.id, text: a.id.replace(/_/g, " ").toLowerCase() }));
  }
  select.append(...groups.values());
  const summary = h("p", { class: "dialog-note" });
  const range = h("p", { class: "dialog-note" });
  const caption = h("input", { type: "text", class: "name-input", maxlength: "200", placeholder: "Caption (optional)", "aria-label": "Caption for the new cue" });
  const error = h("p", { class: "dialog-error", role: "alert", hidden: "" });
  let pending = null;

  const showSummary = () => {
    const a = actions.find((x) => x.id === select.value);
    summary.textContent = a?.summary || "";
  };
  select.addEventListener("change", showSummary);

  const submit = () => {
    if (!pending) return;
    const result = onChange({ ...pending, action: select.value, caption: caption.value });
    if (result === true) dialog.close();
    else {
      error.textContent = result;
      error.hidden = false;
    }
  };
  caption.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } });
  const dialog = makeDialog("Add cue", range, select, summary, caption, error,
    h("div", { class: "dialog-actions" }, btn("Add cue", submit, "primary small")));
  dialog.addEventListener("close", () => { pending = null; });

  function openAdd() {
    note.clear();
    const { cues, duration, time } = getState();
    const plan = planAdd({ cues, time, duration });
    if (!plan.ok) return refuse(plan.reason);
    pending = plan;
    const wanted = suggestAction(cues, time, actions[0]?.id);
    if (actions.some((a) => a.id === wanted)) select.value = wanted;
    caption.value = "";
    error.hidden = true;
    range.textContent = `New cue from ${plan.start.toFixed(2)}s to ${plan.end.toFixed(2)}s (cue ${plan.at + 1}).`;
    showSummary();
    dialog.showModal();
    select.focus();
  }

  return { addBtn, splitBtn, delBtn, clearNote: note.clear };
}
