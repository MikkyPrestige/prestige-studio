// Tap a label in the preview to change just that text, in place. Written through the
// same edit as the panel's badge boxes. Nothing here is drawn into the MP4.

import { h } from "./dom.js";

/**
 * @param {object} o
 * @param {HTMLElement} o.overlay  the preview's overlay layer (the editor sits inside it)
 * @param {(index: number, slot: number) => ({ name: string, value: string, placeholder: string, max: number } | null)} o.getField
 * @param {() => boolean} o.isBusy     true while an export is running
 * @param {() => boolean} o.isPlaying
 * @param {() => void} o.pause
 * @param {(index: number, slot: number, text: string) => true | string} o.onEdit
 */
export function createLabelEditor({ overlay, getField, isBusy, isPlaying, pause, onEdit }) {
  let target = null; // { index, slot, was }

  const input = h("input", { type: "text", class: "title-edit-input" });
  const error = h("p", { class: "title-edit-error", role: "alert", hidden: "" });
  const panel = h("div", { class: "label-edit", hidden: "" }, input, error);
  overlay.append(panel);

  function setError(text) {
    error.textContent = text;
    error.hidden = !text;
  }

  /** True when the box opened on that label. `y` is its centre, as a share of the frame height. */
  function open(index, slot, y) {
    if (target || isBusy()) return false;
    pause();
    const field = getField(index, slot);
    if (!field) return false;
    target = { index, slot, was: field.value };
    input.value = field.value;
    input.setAttribute("placeholder", field.placeholder);
    input.setAttribute("maxlength", String(field.max));
    input.setAttribute("aria-label", `${field.name}, editing in the preview`);
    setError("");
    panel.style.top = `${Math.min(92, Math.max(8, y * 100))}%`;
    panel.hidden = false;
    input.focus?.();
    input.select?.();
    return true;
  }

  function close() {
    target = null;
    panel.hidden = true;
    setError("");
  }

  function commit() {
    if (!target) return;
    if (input.value.trim() === target.was.trim()) { close(); return; }
    const r = onEdit(target.index, target.slot, input.value);
    if (r === true) close();
    else setError(typeof r === "string" ? r : "That change was not accepted.");
  }

  // Playing or exporting closes it without saving.
  function refresh() {
    if (target && (isBusy() || isPlaying())) close();
  }

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault?.(); close(); }
    else if (e.key === "Enter") { e.preventDefault?.(); commit(); }
  });
  input.addEventListener("blur", () => commit());

  return { open, refresh, isOpen: () => !!target, els: { input, error, panel } };
}
