// The edit panel under the timeline: the sheet's title, accent colour, clip
// length and caption style, and the rig and caption of the cue at the playhead.
// It never holds its own copy of the sheet. Every change goes out through
// `onSheet` / `onCue`, which write the JSON in the editor, and the panel shows
// whatever the sheet says afterwards. Text from people or the registry is set
// with textContent or value.

import { h } from "./dom.js";
import { createInlineNote } from "./inline-note.js";
import { BRAND_PALETTE } from "../studio/schema.js";
import { DURATION_RANGE, MAX_CAPTION, MAX_TITLE } from "../studio/sheetEdit.js";

const SWATCHES = [
  { hex: BRAND_PALETTE.pink, name: "Pink", hint: "LUKSO" },
  { hex: BRAND_PALETTE.gold, name: "Gold", hint: "music" },
  { hex: BRAND_PALETTE.cyan, name: "Cyan", hint: "general" },
  { hex: BRAND_PALETTE.ivory, name: "Ivory", hint: "" },
];
const STYLES = [
  { id: "box", label: "Box", hint: "Small text in a dark box" },
  { id: "lyric", label: "Lyric", hint: "Big outlined text, no box" },
];

const sameHex = (a, b) => typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();
const num = (n) => String(Math.round(n * 100) / 100);

/**
 * @param {object} o
 * @param {HTMLElement} o.container
 * @param {{ id: string, category?: string, summary?: string }[]} o.actions  rigs to choose from
 * @param {() => { sheet: { title: string, accent: string, duration: number, captionStyle?: string, cues: object[] } }} o.getState
 *   the sheet on the stage
 * @param {(field: string, value: any) => true | string} o.onSheet  true if written, otherwise the reason
 * @param {(index: number, field: string, value: any) => true | string} o.onCue
 */
export function createCuePanel({ container, actions, getState, onSheet, onCue }) {
  let active = -1; // index of the cue at the playhead, -1 for none

  // ---- sheet group ----
  const title = h("input", { type: "text", class: "name-input", maxlength: String(MAX_TITLE), placeholder: "Sheet title", "aria-label": "Sheet title" });
  const swatchBtns = SWATCHES.map((s) =>
    h("button", {
      type: "button",
      class: "swatch",
      style: `--swatch:${s.hex}`,
      "aria-label": `${s.name} ${s.hex}`,
      title: `${s.name}${s.hint ? ` (${s.hint})` : ""}`,
      "aria-pressed": "false",
      onclick: () => commit(onSheet("accent", s.hex)),
    }));
  const custom = h("input", { type: "color", class: "swatch-custom", "aria-label": "Custom accent colour", title: "Pick another colour" });
  const duration = h("input", {
    type: "number", class: "name-input", min: String(DURATION_RANGE[0]), max: String(DURATION_RANGE[1]), step: "0.5", inputmode: "decimal", "aria-label": "Clip length in seconds",
  });
  const styleBtns = STYLES.map((s) =>
    h("button", {
      type: "button", class: "btn secondary small seg", text: s.label, title: s.hint, "aria-pressed": "false",
      onclick: () => commit(onSheet("captionStyle", s.id)),
    }));

  title.addEventListener("change", () => commit(onSheet("title", title.value)));
  custom.addEventListener("change", () => commit(onSheet("accent", custom.value)));
  duration.addEventListener("change", () => commit(onSheet("duration", duration.value)));

  const field = (label, ...kids) => h("div", { class: "panel-field" }, h("span", { class: "panel-label", text: label }), ...kids);
  const sheetGroup = h("div", { class: "panel-group" },
    h("h3", { text: "Sheet" }),
    field("Title", title),
    field("Accent", h("div", { class: "swatch-row" }, ...swatchBtns, custom)),
    h("div", { class: "panel-pair" },
      field("Clip length (s)", duration),
      field("Captions", h("div", { class: "seg-row" }, ...styleBtns))));

  // ---- cue group ----
  const cueHeading = h("h3", { text: "Cue" });
  const noCue = h("p", { class: "empty", text: "No cue at the playhead. Move it onto a cue to edit it, or press Add cue." });
  const rig = h("select", { class: "name-input", "aria-label": "Rig for this cue" });
  const groups = new Map();
  for (const a of actions) {
    const key = a.category || "other";
    if (!groups.has(key)) groups.set(key, h("optgroup", { label: key === "lukso" ? "LUKSO" : key[0].toUpperCase() + key.slice(1) }));
    groups.get(key).append(h("option", { value: a.id, text: a.id.replace(/_/g, " ").toLowerCase() }));
  }
  rig.append(...groups.values());
  const rigSummary = h("p", { class: "dialog-note" });
  const caption = h("textarea", { class: "name-input", rows: "2", maxlength: String(MAX_CAPTION), placeholder: "Caption (optional)", "aria-label": "Caption for this cue" });
  rig.addEventListener("change", () => commit(onCue(active, "action", rig.value)));
  caption.addEventListener("change", () => commit(onCue(active, "caption", caption.value)));
  const cueBody = h("div", { class: "panel-body" }, field("Rig", rig), rigSummary, field("Caption", caption));
  const cueGroup = h("div", { class: "panel-group" }, cueHeading, noCue, cueBody);

  const noteEl = h("p", { class: "cue-panel-note", role: "alert", hidden: "" });
  const note = createInlineNote(noteEl);
  container.append(sheetGroup, cueGroup, noteEl);

  // ---- showing what the sheet says ----
  // A control the person is typing in keeps what they typed until they leave it.
  const setValue = (el, v) => { if (globalThis.document?.activeElement !== el) el.value = v; };

  function paintSheet() {
    const { sheet } = getState();
    setValue(title, sheet.title ?? "");
    setValue(duration, num(sheet.duration));
    swatchBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(sameHex(sheet.accent, SWATCHES[i].hex))));
    custom.value = /^#[0-9a-f]{6}$/i.test(sheet.accent) ? sheet.accent.toLowerCase() : "#ff2975";
    const style = sheet.captionStyle === "lyric" ? "lyric" : "box";
    styleBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(STYLES[i].id === style)));
  }

  function paintCue() {
    const { sheet } = getState();
    const cue = active >= 0 ? sheet.cues[active] : null;
    noCue.hidden = !!cue;
    cueBody.hidden = !cue;
    if (!cue) {
      cueHeading.textContent = "Cue";
      return;
    }
    cueHeading.textContent = `Cue ${active + 1} of ${sheet.cues.length} · ${num(cue.start)}s to ${num(cue.end)}s`;
    setValue(rig, cue.action);
    const entry = actions.find((a) => a.id === cue.action);
    rigSummary.textContent = entry?.summary || "";
    setValue(caption, cue.caption || "");
  }

  function commit(result) {
    if (result === true) {
      note.clear();
      return;
    }
    // Refused: say why and put back what the sheet really says.
    note.show(result);
    paintSheet();
    paintCue();
  }

  return {
    /** The sheet was replaced or changed: show it. */
    refresh() { paintSheet(); paintCue(); },
    /** The playhead moved: show the cue under it (-1 for none). */
    setActive(index) {
      if (index === active) return;
      active = index;
      note.clear();
      paintCue();
    },
    clearNote: note.clear,
    // For tests and callers that want the pieces.
    els: { title, duration, rig, caption, swatchBtns, styleBtns, custom, noteEl, cueHeading, noCue, cueBody, rigSummary },
  };
}
