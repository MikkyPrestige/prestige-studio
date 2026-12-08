// The edit panel under the timeline: the sheet's title, accent colour, clip
// length and caption style, and the rig and caption of the cue at the playhead.
// It never holds its own copy of the sheet. Every change goes out through
// `onSheet` / `onCue`, which write the JSON in the editor, and the panel shows
// whatever the sheet says afterwards. Text from people or the registry is set
// with textContent or value.

import { btn, h } from "./dom.js";
import { createInlineNote } from "./inline-note.js";
import { BRAND_PALETTE } from "../studio/schema.js";
import { DURATION_RANGE, MAX_CAPTION, MAX_TITLE } from "../studio/sheetEdit.js";
import { paramSpecs } from "../studio/paramSpecs.js";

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
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * @param {object} o
 * @param {HTMLElement} o.container
 * @param {{ id: string, category?: string, summary?: string }[]} o.actions  rigs to choose from
 * @param {() => { sheet: { title: string, accent: string, duration: number, captionStyle?: string, cues: object[] } }} o.getState
 *   the sheet on the stage
 * @param {(field: string, value: any) => true | string} o.onSheet  true if written, otherwise the reason
 * @param {(index: number, field: string, value: any) => true | string} o.onCue
 * @param {(index: number, key: string, value: any) => true | string} o.onParam  one setting of the cue's params; null puts it back to the default
 */
export function createCuePanel({ container, actions, getState, onSheet, onCue, onParam }) {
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
  // Settings: one row per thing the rig reads, built from paramSpecs. The rows
  // are made once per rig and then only have their values updated, so a slider
  // keeps focus after it is used.
  const settingsSummary = h("summary", { text: "Settings" });
  const settingsBody = h("div", { class: "settings-body" });
  const settings = h("details", { class: "settings" }, settingsSummary, settingsBody);
  let built = null; // { action, rows }

  const hintLine = (text) => (text ? h("p", { class: "setting-hint", text }) : null);

  function sliderRow(f) {
    const out = h("output", { class: "setting-value" });
    const range = h("input", { type: "range", class: "setting-range", min: String(f.min), max: String(f.max), step: String(f.step), "aria-label": f.label });
    const reset = btn("Reset", () => commit(onParam(active, f.key, null)), "secondary small", { title: `Put ${f.label} back to its default` });
    reset.hidden = true;
    range.addEventListener("input", () => { out.textContent = num(Number(range.value)); });
    range.addEventListener("change", () => commit(onParam(active, f.key, Number(range.value))));
    const el = h("div", { class: "setting" },
      h("div", { class: "setting-head" }, h("span", { class: "panel-label", text: f.label }), out, reset),
      range,
      hintLine(f.hint));
    return {
      el,
      update(params, sheet) {
        const raw = params?.[f.key];
        const set = isNum(raw);
        // The sheet can set its own camera ease, which is then the default for every cue.
        const def = f.key === "transition" && isNum(sheet.transition) ? sheet.transition : f.default;
        const shown = set ? raw : def;
        setValue(range, String(shown));
        out.textContent = set ? num(shown) : `${num(shown)} (default)`;
        reset.hidden = !set;
      },
      isSet: (params) => isNum(params?.[f.key]),
    };
  }

  function choiceRow(f) {
    const select = h("select", { class: "name-input", "aria-label": f.label });
    select.append(h("option", { value: "", text: `Default (${f.choices[0]})` }), ...f.choices.map((c) => h("option", { value: c, text: c })));
    select.addEventListener("change", () => commit(onParam(active, f.key, select.value === "" ? null : select.value)));
    return {
      el: h("div", { class: "setting" }, field(f.label, select)),
      update(params) {
        const raw = params?.[f.key];
        setValue(select, typeof raw === "string" && f.choices.includes(raw) ? raw : "");
      },
      isSet: (params) => typeof params?.[f.key] === "string",
    };
  }

  function textRow(f) {
    const input = h("input", { type: "text", class: "name-input", maxlength: String(f.max), placeholder: f.default, "aria-label": f.label });
    input.addEventListener("change", () => commit(onParam(active, f.key, input.value)));
    return {
      el: h("div", { class: "setting" }, field(f.label, input), hintLine("Leave empty to keep the default text.")),
      update(params) {
        const raw = params?.[f.key];
        setValue(input, typeof raw === "string" ? raw : "");
      },
      isSet: (params) => typeof params?.[f.key] === "string" && params[f.key].trim() !== "",
    };
  }

  function textsRow(f) {
    const inputs = f.slots.map((slot, i) =>
      h("input", { type: "text", class: "name-input", maxlength: String(f.max), placeholder: slot.default, "aria-label": `Other badge ${i + 1}` }));
    for (const input of inputs) input.addEventListener("change", () => commit(onParam(active, f.key, inputs.map((x) => x.value))));
    return {
      el: h("div", { class: "setting" }, field(f.label, ...inputs), hintLine(f.note || "In the order they appear. Leave one empty to keep its default text.")),
      update(params) {
        const raw = Array.isArray(params?.[f.key]) ? params[f.key] : [];
        inputs.forEach((input, i) => setValue(input, typeof raw[i] === "string" ? raw[i] : ""));
      },
      isSet: (params) => Array.isArray(params?.[f.key]) && params[f.key].some((t) => typeof t === "string" && t.trim() !== ""),
    };
  }

  const ROW = { number: sliderRow, int: sliderRow, choice: choiceRow, text: textRow, texts: textsRow };

  function paintSettings(cue, sheet) {
    const specs = paramSpecs(cue.action);
    if (!specs) return;
    if (!built || built.action !== cue.action) {
      built = { action: cue.action, rows: specs.fields.map((f) => ROW[f.kind](f)) };
      settingsBody.replaceChildren(...built.rows.map((r) => r.el));
    }
    let changed = 0;
    for (const row of built.rows) {
      row.update(cue.params, sheet);
      if (row.isSet(cue.params)) changed += 1;
    }
    settingsSummary.textContent = changed ? `Settings · ${changed} changed` : "Settings";
  }

  const cueBody = h("div", { class: "panel-body" }, field("Rig", rig), rigSummary, field("Caption", caption), settings);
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
    paintSettings(cue, sheet);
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
    els: { title, duration, rig, caption, swatchBtns, styleBtns, custom, noteEl, cueHeading, noCue, cueBody, rigSummary, settings, settingsSummary, settingsBody },
  };
}
