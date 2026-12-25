// Tap the title at the top of the preview to rename the clip where it is. The text is
// written through the same edit as the panel's Sheet title box, so the JSON stays the
// one source of truth. Nothing here is drawn into the MP4.

import { MAX_TITLE } from "../studio/sheetEdit.js";
import { h } from "./dom.js";

/**
 * @param {object} o
 * @param {HTMLElement} o.overlay  the preview's overlay layer (the editor sits inside it)
 * @param {HTMLElement} o.tag      the title text in the preview header; a tap on it opens the editor
 * @param {() => string} o.getTitle    the sheet's title as typed ("" when it has none)
 * @param {string} o.placeholder       what the header says when there is no title
 * @param {() => boolean} o.isBusy     true while an export is running: no editing then
 * @param {() => boolean} o.isBlocked  true while another editor or card is open
 * @param {() => void} o.pause
 * @param {(title: string) => true | string} o.onEdit  true when written, or why not
 */
export function createTitleEditor({ overlay, tag, getTitle, placeholder, isBusy, isBlocked, pause, onEdit }) {
  let editing = false;

  const input = h("input", { type: "text", class: "title-edit-input", maxlength: String(MAX_TITLE), placeholder, "aria-label": "Clip title, editing in the preview" });
  const error = h("p", { class: "title-edit-error", role: "alert", hidden: "" });
  const panel = h("div", { class: "title-edit", hidden: "" }, input, error);
  overlay.append(panel);
  overlay.setAttribute("data-title-editing", "false");

  function setError(text) {
    error.textContent = text;
    error.hidden = !text;
  }

  function open() {
    if (editing || isBusy() || isBlocked()) return;
    pause();
    editing = true;
    input.value = getTitle();
    setError("");
    panel.hidden = false;
    overlay.setAttribute("data-title-editing", "true");
    input.focus?.();
    input.select?.();
  }

  function close() {
    editing = false;
    panel.hidden = true;
    setError("");
    overlay.setAttribute("data-title-editing", "false");
  }

  function commit() {
    if (!editing) return;
    if (input.value.trim() === getTitle().trim()) { close(); return; }
    const r = onEdit(input.value);
    if (r === true) close();
    else setError(typeof r === "string" ? r : "That change was not accepted.");
  }

  function cancel() {
    if (editing) close();
  }

  // An export that starts while the box is open closes it without saving.
  function refresh() {
    if (editing && isBusy()) cancel();
  }

  tag.setAttribute("role", "button");
  tag.setAttribute("tabindex", "0");
  tag.setAttribute("aria-label", "Edit the clip title");
  tag.addEventListener("click", open);
  tag.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault?.(); open(); }
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault?.(); cancel(); }
    else if (e.key === "Enter") { e.preventDefault?.(); commit(); }
  });
  // Leaving the box saves it, like the panel's Sheet title box.
  input.addEventListener("blur", () => commit());

  return { open, refresh, isOpen: () => editing, els: { input, error, panel } };
}
