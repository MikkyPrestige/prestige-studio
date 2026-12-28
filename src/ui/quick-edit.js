// Tap the preview to edit the cue at the playhead without opening the panel: a small
// card with the rig and the badge texts, and a "More settings" button that jumps to the
// panel. Every change is the same edit the panel makes (onCue / onParam), so the JSON
// stays the one source of truth. Nothing here is drawn into the MP4.
// For a wide sheet the card fills the page and also holds the title and caption.

import { paramSpecs } from "../studio/paramSpecs.js";
import { MAX_CAPTION, MAX_TITLE } from "../studio/sheetEdit.js";
import { btn, h } from "./dom.js";

// Taps on these belong to something else (the caption editor, the card itself).
const OWN_TAPS = ".caption-box, .caption-hint, .caption-edit, .quick-card, .series-tag, .title-edit, .label-edit";

const seconds = (n) => `${(Math.round(n * 10) / 10).toFixed(1)}s`;

/**
 * @param {object} o
 * @param {HTMLElement} o.overlay   the preview's overlay layer (the card sits inside it)
 * @param {HTMLElement} o.viewport  the preview; a tap on it opens the card
 * @param {{ id: string, category?: string }[]} o.actions  rigs to choose from
 * @param {(index?: number) => { index: number, action: string, params?: object, start: number, end: number } | null} o.getTarget
 *        the cue at the playhead, or the cue with that index; null when there is none
 * @param {() => boolean} o.isPlaying
 * @param {() => boolean} o.isBusy     true while an export is running: no editing then
 * @param {() => boolean} o.isBlocked  true while another editor is open (the caption box)
 * @param {() => void} o.pause
 * @param {(index: number, field: string, value: string) => true | string} o.onCue
 * @param {(index: number, key: string, value: unknown) => true | string} o.onParam
 * @param {(index: number) => void} o.onMore      jump to this cue's settings in the panel
 * @param {() => void} o.onNoCue                  a tap with nothing at the playhead
 * @param {() => boolean} [o.isHintSeen]          true once the card has been opened: the hint stays away
 * @param {() => void} [o.onSeen]                 called when the card is opened
 */
export function createQuickEdit({ overlay, viewport, actions, getTarget, isPlaying, isBusy, isBlocked, pause, onCue, onParam, onMore, onNoCue, isHintSeen = () => true, onSeen = () => {}, isFullPage = () => false, getTitle = () => "", onTitle = () => true, labelAt = () => null, onLabel = () => false }) {
  let openIndex = null;
  let fullPage = false;
  let built = null; // { action, rows }

  const title = h("span", { class: "quick-title" });
  const doneBtn = btn("Done", () => close(), "primary small");
  const rig = h("select", { class: "name-input", "aria-label": "Rig for this cue" });
  const groups = new Map();
  for (const a of actions) {
    const key = a.category || "other";
    if (!groups.has(key)) groups.set(key, h("optgroup", { label: key === "lukso" ? "LUKSO" : key[0].toUpperCase() + key.slice(1) }));
    groups.get(key).append(h("option", { value: a.id, text: a.id.replace(/_/g, " ").toLowerCase() }));
  }
  rig.append(...groups.values());
  const fields = h("div", { class: "quick-fields" });
  const error = h("p", { class: "quick-error", role: "alert", hidden: "" });
  const moreBtn = btn("More settings", () => more(), "secondary small");
  // Full page only (wide sheets): the preview is too small to type on, so the title
  // and the caption are edited here too.
  const nameInput = h("input", { type: "text", class: "name-input", maxlength: String(MAX_TITLE), placeholder: "ZERO PRESTIGE", "aria-label": "Clip title" });
  const captionArea = h("textarea", { class: "name-input", rows: "3", maxlength: String(MAX_CAPTION), "aria-label": "Caption for this cue" });
  const titleRow = h("label", { class: "quick-field", hidden: "" }, h("span", { class: "quick-label", text: "Clip title" }), nameInput);
  const captionRow = h("label", { class: "quick-field", hidden: "" }, h("span", { class: "quick-label", text: "Caption" }), captionArea);
  nameInput.addEventListener("change", () => { if (openIndex !== null) report(onTitle(nameInput.value)); });
  captionArea.addEventListener("change", () => { if (openIndex !== null) report(onCue(openIndex, "caption", captionArea.value)); });
  const card = h(
    "div",
    { class: "quick-card", role: "dialog", "aria-label": "Quick edit", hidden: "" },
    h("div", { class: "quick-head" }, title, h("div", { class: "quick-actions" }, moreBtn, doneBtn)),
    titleRow,
    captionRow,
    rig,
    fields,
    error,
  );
  // A faint pointer to the feature, until it has been used once. It lets taps through.
  const hint = h("div", { class: "quick-hint", hidden: "", text: "Tap the preview to edit" });
  overlay.append(card, hint);
  overlay.setAttribute("data-quick", "false");

  function setError(text) {
    error.textContent = text;
    error.hidden = !text;
  }

  // The result of a panel-style edit: true, or why it was refused.
  function report(r) {
    if (r === true) { setError(""); return true; }
    setError(typeof r === "string" ? r : "That change was not accepted.");
    return false;
  }

  // One input per badge text the rig has. Built once per rig, then only given values.
  function buildRows(action) {
    const specs = paramSpecs(action);
    const rows = [];
    for (const f of specs?.fields || []) {
      if (f.kind === "text") {
        const input = h("input", { type: "text", class: "name-input", maxlength: String(f.max), placeholder: f.default, "aria-label": f.label });
        input.addEventListener("change", () => { if (openIndex !== null) report(onParam(openIndex, f.key, input.value)); });
        rows.push({
          el: h("label", { class: "quick-field" }, h("span", { class: "quick-label", text: f.label }), input),
          update: (params) => setValue(input, typeof params?.[f.key] === "string" ? params[f.key] : ""),
        });
      } else if (f.kind === "texts") {
        const inputs = f.slots.map((slot, i) =>
          h("input", { type: "text", class: "name-input", maxlength: String(f.max), placeholder: slot.default, "aria-label": `Other badge ${i + 1}` }));
        for (const input of inputs) {
          input.addEventListener("change", () => { if (openIndex !== null) report(onParam(openIndex, f.key, inputs.map((x) => x.value))); });
        }
        rows.push({
          el: h("div", { class: "quick-field" }, h("span", { class: "quick-label", text: f.label }), ...inputs),
          update: (params) => {
            const raw = Array.isArray(params?.[f.key]) ? params[f.key] : [];
            inputs.forEach((input, i) => setValue(input, typeof raw[i] === "string" ? raw[i] : ""));
          },
        });
      }
    }
    return rows;
  }

  // Never overwrite what is being typed.
  function setValue(el, value) {
    if (el.ownerDocument?.activeElement === el) return;
    if (el.value !== value) el.value = value;
  }

  function paint(cue) {
    title.textContent = `Cue ${cue.index + 1} \u00b7 ${seconds(cue.start)} to ${seconds(cue.end)}`;
    if (rig.value !== cue.action) rig.value = cue.action;
    if (!built || built.action !== cue.action) {
      built = { action: cue.action, rows: buildRows(cue.action) };
      const kids = built.rows.map((r) => r.el);
      if (fields.replaceChildren) fields.replaceChildren(...kids);
      else { fields.children.length = 0; fields.append(...kids); } // the test DOM has no replaceChildren
    }
    for (const r of built.rows) r.update(cue.params);
    if (!titleRow.hidden) setValue(nameInput, getTitle());
    if (!captionRow.hidden) setValue(captionArea, typeof cue.caption === "string" ? cue.caption : "");
  }

  // Escape closes the card wherever the focus is, not only inside it.
  const onEscape = (e) => { if (e.key === "Escape") { e.preventDefault?.(); close(); } };
  const doc = () => viewport.ownerDocument;

  function open() {
    if (openIndex !== null || isBusy()) return;
    pause();
    const cue = getTarget();
    if (!cue) { onNoCue(); return; }
    openIndex = cue.index;
    setError("");
    fullPage = isFullPage();
    titleRow.hidden = !fullPage;
    captionRow.hidden = !fullPage;
    card.setAttribute("data-full", String(fullPage));
    // The preview's layer is scaled down for a wide frame, so a full-page card lives outside it.
    if (fullPage) doc().body.append(card);
    paint(cue);
    card.hidden = false;
    overlay.setAttribute("data-quick", "true");
    doc()?.addEventListener("keydown", onEscape);
    onSeen();
    paintHint();
  }

  function close() {
    if (openIndex === null) return;
    openIndex = null;
    card.hidden = true;
    if (fullPage) { fullPage = false; card.setAttribute("data-full", "false"); overlay.append(card); }
    setError("");
    overlay.setAttribute("data-quick", "false");
    doc()?.removeEventListener("keydown", onEscape);
    paintHint();
  }

  function more() {
    const index = openIndex;
    close();
    if (index !== null) onMore(index);
  }

  // Shown only while there is something to tap: paused, a cue under the playhead, nothing else open.
  function paintHint() {
    const show = openIndex === null && !isHintSeen() && !isPlaying() && !isBusy() && !isBlocked() && !!getTarget();
    if (hint.hidden === show) hint.hidden = !show;
  }

  // Called after every frame draw and edit: follow the sheet, or step aside.
  function refresh() {
    if (openIndex !== null) {
      if (isBusy() || isPlaying()) close();
      else {
        const cue = getTarget(openIndex);
        if (cue) paint(cue);
        else close();
      }
    }
    paintHint();
  }

  rig.addEventListener("change", () => {
    if (openIndex === null) return;
    const wanted = rig.value;
    if (!report(onCue(openIndex, "action", wanted))) {
      const cue = getTarget(openIndex);
      if (cue) rig.value = cue.action;
    }
  });
  card.addEventListener("keydown", onEscape);

  // A tap on the preview itself. What was open when the finger went down decides: a tap
  // that only leaves the caption box is not also a request for this card.
  let blockedAtDown = false;
  viewport.addEventListener("pointerdown", () => { blockedAtDown = isBlocked(); }, true);
  viewport.addEventListener("click", (e) => {
    if (e.target?.closest?.(OWN_TAPS)) return;
    if (blockedAtDown) { blockedAtDown = false; return; }
    if (openIndex !== null) { close(); return; }
    // A tap on a label edits that label; on a wide preview the card opens on its box.
    const hit = isBusy() ? null : labelAt(e);
    if (hit && !isFullPage() && onLabel(hit)) return;
    open();
    if (hit && openIndex !== null) focusLabel(hit.slot);
  });

  function focusLabel(slot) {
    const input = fields.querySelectorAll?.("input")?.[slot];
    input?.focus?.();
    input?.select?.();
    input?.scrollIntoView?.({ block: "center" });
  }

  return { open, close, refresh, isOpen: () => openIndex !== null, els: { card, nameInput, captionArea, titleRow, captionRow, rig, fields, error, doneBtn, moreBtn, title, hint } };
}
