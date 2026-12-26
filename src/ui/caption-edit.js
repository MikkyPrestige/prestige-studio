// Tap the caption in the preview to edit it where it is. The text is written to the
// cue at the playhead through the same edit as the panel's Caption box, so the JSON
// stays the one source of truth. A cue with no caption shows a faint "Tap to add a
// caption" while the preview is paused. Nothing here is drawn into the MP4.

import { MAX_CAPTION } from "../studio/sheetEdit.js";
import { btn, h } from "./dom.js";

/**
 * @param {object} o
 * @param {HTMLElement} o.overlay  the preview's overlay layer (the editor sits inside it)
 * @param {HTMLElement[]} o.boxes  the caption elements that can be tapped
 * @param {() => { index: number, text: string } | null} o.getTarget  the cue at the playhead, or null in a gap
 * @param {() => number} o.getTop  where the caption sits, as a percentage of the frame height
 * @param {() => boolean} o.isPlaying
 * @param {() => boolean} o.isBusy  true while an export is running: no editing then
 * @param {() => void} o.pause
 * @param {(index: number, text: string) => true | string} o.onEdit  true when written, or why not
 */
export function createCaptionEditor({ overlay, boxes, getTarget, getTop, isPlaying, isBusy, isOff = () => false, pause, onEdit }) {
  let editing = null; // { index, original }
  let cancelling = false;

  const area = h("textarea", { class: "caption-edit-input", rows: "3", maxlength: String(MAX_CAPTION), "aria-label": "Caption text, editing in the preview" });
  const error = h("p", { class: "caption-edit-error", role: "alert", hidden: "" });
  const cancelBtn = btn("Cancel", () => cancel(), "secondary small");
  const doneBtn = btn("Done", () => commit(), "primary small");
  const panel = h("div", { class: "caption-edit", hidden: "" }, area, error, h("div", { class: "caption-edit-row" }, cancelBtn, doneBtn));
  const hint = h("button", { type: "button", class: "caption-hint", hidden: "", text: "Tap to add a caption" });
  overlay.append(panel, hint);
  overlay.setAttribute("data-editing", "false");

  function setError(text) {
    error.textContent = text;
    error.hidden = !text;
  }

  function open() {
    if (editing || isBusy() || isOff()) return;
    const target = getTarget();
    if (!target) return;
    pause();
    editing = { index: target.index, original: target.text };
    area.value = target.text;
    setError("");
    panel.style.top = `${Math.min(getTop(), 84)}%`; // keeps the box inside the frame
    panel.hidden = false;
    hint.hidden = true;
    overlay.setAttribute("data-editing", "true");
    area.focus?.();
    area.setSelectionRange?.(area.value.length, area.value.length);
  }

  function close() {
    editing = null;
    cancelling = false;
    panel.hidden = true;
    setError("");
    overlay.setAttribute("data-editing", "false");
    refresh();
  }

  function commit() {
    if (!editing) return;
    const { index, original } = editing;
    if (area.value.trim() === original.trim()) { close(); return; }
    const r = onEdit(index, area.value);
    if (r === true) close();
    else setError(typeof r === "string" ? r : "That change was not accepted.");
  }

  function cancel() {
    if (editing) close();
  }

  let tappable = "";
  function refresh() {
    const busy = isBusy();
    const now = busy ? "false" : "true";
    if (now !== tappable) { tappable = now; overlay.setAttribute("data-tappable", now); }
    if (editing && busy) { cancel(); return; }
    const target = editing || busy || isPlaying() ? null : getTarget();
    const show = !!target && target.text.trim() === "";
    if (hint.hidden === show) hint.hidden = !show;
    if (show) hint.style.top = `${getTop()}%`;
  }

  for (const box of boxes) {
    box.setAttribute("role", "button");
    box.setAttribute("tabindex", "0");
    box.setAttribute("aria-label", "Edit this caption");
    box.addEventListener("click", open);
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault?.(); open(); }
    });
  }
  hint.addEventListener("click", open);
  area.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault?.(); cancel(); }
    else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault?.(); commit(); }
  });
  // Leaving the box saves it, like the panel's Caption box. Cancel and Done are pressed
  // without the box losing focus first, so they are not read as "leaving".
  area.addEventListener("blur", () => { if (!cancelling) commit(); });
  cancelBtn.addEventListener("pointerdown", () => { cancelling = true; });
  doneBtn.addEventListener("pointerdown", (e) => e.preventDefault?.());

  return { open, refresh, isOpen: () => editing !== null, els: { area, error, panel, hint, doneBtn, cancelBtn } };
}
