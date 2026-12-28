// The edit panel under the timeline: the sheet's title, accent colour, clip
// length and caption style, and the rig and caption of the cue at the playhead.
// It never holds its own copy of the sheet. Every change goes out through
// `onSheet` / `onCue`, which write the JSON in the editor, and the panel shows
// whatever the sheet says afterwards. Text from people or the registry is set
// with textContent or value.

import { AUTO, SHEET_STYLE_IDS, STYLE_IDS, STYLED_SEC, TRANSITION_STYLES } from "../studio/transitions.js";
import { PARAM_LIMITS } from "../studio/rigs/limits.js";
import { CAPTION_Y_PERCENT, resolveCaptionY } from "../studio/captions.js";
import { formatOf } from "../studio/format.js";
import { CAPTION_FONTS, CAPTION_SIZE, fontOf } from "../studio/fonts.js";
import { btn, h } from "./dom.js";
import { createInlineNote } from "./inline-note.js";
import { ACCENT_GROUPS, ACCENT_GROUP_LABEL, ACCENT_SWATCHES, accentNote, accentStatus, autoAccent } from "../studio/looks.js";
import { BACKGROUND_CHOICES, BACKGROUND_GROUPS, swatchCss } from "../studio/background.js";
import { DURATION_RANGE, MAX_CAPTION, MAX_TITLE } from "../studio/sheetEdit.js";
import { paramSpecs } from "../studio/paramSpecs.js";
import { captionText, captionWords, cueWordStarts } from "../studio/captions.js";

const SWATCHES = ACCENT_SWATCHES;
const BACKDROPS = BACKGROUND_CHOICES;
const LOGO_CHOICES = [
  { id: true, label: "On", hint: "The P logo in the header" },
  { id: false, label: "Off", hint: "No logo in the header" },
];

const BRAND_CHOICES = [
  { id: true, label: "On", hint: "\"PRESTIGE //\" before the title" },
  { id: false, label: "Off", hint: "Only your title" },
];

const FORMAT_CHOICES = [
  { id: "9:16", label: "Vertical", hint: "9:16, for Shorts, Reels and TikTok" },
  { id: "16:9", label: "Wide", hint: "16:9, for YouTube" },
];

const STYLES = [
  { id: "box", label: "Box", hint: "Small text in a dark box" },
  { id: "lyric", label: "Lyric", hint: "Big outlined text, no box" },
];

const sameHex = (a, b) => typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();
const num = (n) => String(Math.round(n * 100) / 100);
/** How long a change takes when no length is set anywhere. "auto" is mostly styled ones. */
const usualSeconds = (style) => (!style || style === "fade" ? PARAM_LIMITS.transition.default : STYLED_SEC);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * @param {object} o
 * @param {HTMLElement} o.container
 * @param {{ id: string, category?: string, summary?: string }[]} o.actions  rigs to choose from
 * @param {() => { sheet: { title: string, accent: string, duration: number, captionStyle?: string, background?: string, logo?: boolean, brand?: boolean, format?: string, cues: object[] } }} o.getState
 *   the sheet on the stage
 * @param {(field: string, value: any) => true | string} o.onSheet  true if written, otherwise the reason
 * @param {(index: number, field: string, value: any) => true | string} o.onCue
 * @param {(index: number, key: string, value: any) => true | string} o.onParam  one setting of the cue's params; null puts it back to the default
 * @param {(index: number, word: number, seconds: number) => true | string} o.onWord  when one word of the caption starts
 * @param {(index: number) => true | string} o.onSpread  spread the caption's words evenly across the cue
 * @param {() => number} o.getTime  the playhead, in seconds (for the Here button)
 */
export function createCuePanel({ container, actions, getState, onSheet, onCue, onParam, onWord, onSpread, getTime }) {
  let active = -1; // index of the cue at the playhead, -1 for none

  // ---- sheet group ----
  const title = h("input", { type: "text", class: "name-input", maxlength: String(MAX_TITLE), placeholder: "Sheet title", "aria-label": "Sheet title" });
  // One button per accent: a colour dot with its name under it, in rows by group.
  const swatchBtns = SWATCHES.map((s) =>
    h("button", {
      type: "button",
      class: "accent-btn",
      style: `--swatch:${s.hex}`,
      "aria-label": `${s.name} ${s.hex}`,
      title: s.name,
      "aria-pressed": "false",
      onclick: () => commit(onSheet("accent", s.hex)),
    }, h("span", { class: "swatch-dot" }), h("span", { class: "accent-name", text: s.name })));
  const accentPicker = h("div", { class: "accent-picker" },
    ...ACCENT_GROUPS.map((g) => h("div", { class: "accent-group" },
      h("span", { class: "backdrop-group-name", text: ACCENT_GROUP_LABEL[g] }),
      h("div", { class: "accent-row" }, ...swatchBtns.filter((_, i) => SWATCHES[i].group === g)))));
  const custom = h("input", { type: "color", class: "swatch-custom", "aria-label": "Custom accent colour", title: "Pick another colour" });
  // Auto colour: keeps the accent if it reads on this background, otherwise suggests
  // one that does. A button, never automatic. Its answer sits in a card that stays
  // until the sheet changes, and a switch can be undone.
  let lastAuto = null; // { text, kind, accent, previous, background }
  const autoBtn = btn("Auto colour", () => onAuto(), "secondary small", { title: "Check that the accent can be seen on this background, and switch to one that can if not" });
  const fitNote = h("span", { class: "accent-card-text" });
  const undoBtn = btn("Undo", () => onUndo(), "secondary small", { title: "Go back to the colour you had" });
  const accentCard = h("div", { class: "accent-card", role: "status", hidden: "" }, fitNote, undoBtn);
  function onAuto() {
    const { sheet } = getState();
    const r = autoAccent(sheet.background, sheet.accent);
    lastAuto = { text: r.text, kind: r.kind, accent: r.accent, previous: sheet.accent, background: sheet.background };
    if (r.changed) commit(onSheet("accent", r.accent));
    else paintSheet();
    accentCard.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }
  function onUndo() {
    if (!lastAuto) return;
    const previous = lastAuto.previous;
    lastAuto = null;
    commit(onSheet("accent", previous));
  }
  const duration = h("input", {
    type: "number", class: "name-input", min: String(DURATION_RANGE[0]), max: String(DURATION_RANGE[1]), step: "0.5", inputmode: "decimal", "aria-label": "Clip length in seconds",
  });
  const styleBtns = STYLES.map((s) =>
    h("button", {
      type: "button", class: "btn secondary small seg", text: s.label, title: s.hint, "aria-pressed": "false",
      onclick: () => commit(onSheet("captionStyle", s.id)),
    }));

  const height = h("input", {
    type: "range", class: "cy-range", min: String(CAPTION_Y_PERCENT.min), max: String(CAPTION_Y_PERCENT.max), step: "1", "aria-label": "Caption height: further right is lower in the frame",
  });
  height.addEventListener("change", () => commit(onSheet("captionY", Number(height.value))));
  const heightReset = h("button", { type: "button", class: "btn secondary small", text: "Default", onclick: () => commit(onSheet("captionY", null)) });

  const fontSel = h("select", { class: "name-input", "aria-label": "Font for captions and lyrics" });
  fontSel.append(...CAPTION_FONTS.map((f) => h("option", { value: f.id, text: f.label })));
  fontSel.addEventListener("change", () => commit(onSheet("captionFont", fontSel.value)));
  const size = h("input", { type: "range", class: "cy-range", min: String(CAPTION_SIZE.min), max: String(CAPTION_SIZE.max), step: "5", "aria-label": "Caption and lyric size, percent" });
  const sizeOut = h("output", { class: "setting-value" });
  size.addEventListener("input", () => { sizeOut.textContent = `${size.value}%`; });
  size.addEventListener("change", () => commit(onSheet("captionSize", Number(size.value))));
  const sizeReset = h("button", { type: "button", class: "btn secondary small", text: "Default", onclick: () => commit(onSheet("captionSize", null)) });

  const styleOptions = (list) => list.map((s) => h("option", { value: s.id, text: s.label, title: s.hint }));
  const transitionSel = h("select", { class: "name-input", "aria-label": "Transition between cues" });
  transitionSel.append(...styleOptions([...TRANSITION_STYLES, AUTO]));
  transitionSel.addEventListener("change", () => commit(onSheet("transitionStyle", transitionSel.value)));

  const length = h("input", { type: "range", class: "cy-range", min: "0.2", max: String(PARAM_LIMITS.transition.max), step: "0.1", "aria-label": "Transition length in seconds, for every cue" });
  const lengthOut = h("output", { class: "setting-value" });
  length.addEventListener("input", () => { lengthOut.textContent = `${num(Number(length.value))} s`; });
  length.addEventListener("change", () => commit(onSheet("transition", Number(length.value))));
  const lengthReset = h("button", { type: "button", class: "btn secondary small", text: "Default", onclick: () => commit(onSheet("transition", null)) });

  const logoBtns = LOGO_CHOICES.map((c) =>
    h("button", {
      type: "button", class: "btn secondary small seg", text: c.label, title: c.hint, "aria-pressed": "false", "data-logo": String(c.id),
      onclick: () => commit(onSheet("logo", c.id)),
    }));

  const brandBtns = BRAND_CHOICES.map((c) =>
    h("button", {
      type: "button", class: "btn secondary small seg", text: c.label, title: c.hint, "aria-pressed": "false", "data-brand": String(c.id),
      onclick: () => commit(onSheet("brand", c.id)),
    }));

  const formatBtns = FORMAT_CHOICES.map((c) =>
    h("button", {
      type: "button", class: "btn secondary small seg", text: c.label, title: c.hint, "aria-pressed": "false", "data-format": c.id,
      onclick: () => commit(onSheet("format", c.id)),
    }));

  // One swatch button per background, grouped Basic / LUKSO / Music. The swatch is a
  // little picture of the gradient; the name is under it.
  const backdropBtns = BACKDROPS.map((s) =>
    h("button", {
      type: "button", class: "backdrop-btn", "data-background": s.id, "aria-pressed": "false",
      title: `${s.label}: ${s.hint}`, "aria-label": `${s.label}, ${s.hint}`,
      onclick: () => commit(onSheet("background", s.id)),
    }, h("span", { class: "backdrop-swatch", style: `background:${swatchCss(s.id)}` }), h("span", { class: "backdrop-name", text: s.label })));
  const backdropPicker = h("div", { class: "backdrop-picker" },
    ...BACKGROUND_GROUPS.map((g) => h("div", { class: "backdrop-group" },
      h("span", { class: "backdrop-group-name", text: g }),
      h("div", { class: "backdrop-row" }, ...backdropBtns.filter((_, i) => BACKDROPS[i].group === g)))));

  title.addEventListener("change", () => commit(onSheet("title", title.value)));
  custom.addEventListener("change", () => commit(onSheet("accent", custom.value)));
  duration.addEventListener("change", () => commit(onSheet("duration", duration.value)));

  const field = (label, ...kids) => h("div", { class: "panel-field" }, h("span", { class: "panel-label", text: label }), ...kids);
  const sheetGroup = h("div", { class: "panel-group" },
    h("h3", { text: "Sheet" }),
    // the shape of the video first: it changes everything below it
    h("div", { class: "panel-row panel-row-top" },
      field("Format", h("div", { class: "seg-row" }, ...formatBtns)),
      field("Clip length (s)", duration)),
    field("Title", title),
    field("Accent", accentPicker, h("div", { class: "swatch-row" }, custom, h("span", { class: "accent-custom-label", text: "Custom" }), autoBtn), accentCard),
    h("div", { class: "panel-row" },
      field("Logo", h("div", { class: "seg-row" }, ...logoBtns)),
      field("Prestige tag", h("div", { class: "seg-row" }, ...brandBtns)),
      field("Captions", h("div", { class: "seg-row" }, ...styleBtns))),
    field("Caption and lyric font", fontSel),
    field("Caption and lyric size", h("div", { class: "cy-row" }, size, sizeOut, sizeReset)),
    field("Transition", transitionSel),
    field("Transition length", h("div", { class: "cy-row" }, length, lengthOut, lengthReset)),
    field("Caption position (higher to lower)", h("div", { class: "cy-row" }, height, heightReset)),
    field("Background", backdropPicker));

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
  const enter = h("select", { class: "name-input", "aria-label": "Transition into this cue" });
  enter.append(h("option", { value: "", text: "Same as sheet" }), ...styleOptions(TRANSITION_STYLES));
  enter.addEventListener("change", () => commit(onCue(active, "transitionStyle", enter.value)));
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
      update(params, sheet, cue) {
        const raw = params?.[f.key];
        const set = isNum(raw);
        // The sheet can set its own camera ease, which is then the default for every cue.
        const def = f.key !== "transition" ? f.default
          : isNum(sheet.transition) ? sheet.transition : usualSeconds(cue?.transitionStyle ?? sheet.transitionStyle);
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
      row.update(cue.params, sheet, cue);
      if (row.isSet(cue.params)) changed += 1;
    }
    settingsSummary.textContent = changed ? `Settings · ${changed} changed` : "Settings";
  }

  // Word timing: one row per caption word with its start time. Built again only
  // when the words change, so a time field keeps focus while it is used.
  const NUDGE = 0.05;
  const wtSummary = h("summary", { text: "Word timing" });
  const wtHint = h("p", { class: "setting-hint" });
  const wtList = h("div", { class: "word-list" });
  const spreadBtn = btn("Spread evenly", () => commit(onSpread(active)), "secondary small", { title: "Give every word a start time, spread across the cue by word length. Replaces the current timing." });
  const wtBody = h("div", { class: "settings-body" }, wtHint, wtList, spreadBtn);
  const wtDetails = h("details", { class: "settings word-timing" }, wtSummary, wtBody);
  let wtBuilt = null; // { key, rows }

  function wordRow(word, i) {
    let time = 0;
    const input = h("input", { type: "number", class: "name-input word-time", step: "0.01", inputmode: "decimal", "aria-label": `Start time of word ${i + 1}, ${word}` });
    input.addEventListener("change", () => commit(onWord(active, i, input.value)));
    const move = (by) => () => commit(onWord(active, i, Math.round((time + by) * 100) / 100));
    const el = h("div", { class: "word-row" },
      h("span", { class: "word-text", text: word }),
      input,
      h("div", { class: "word-btns" },
        btn("\u2212", move(-NUDGE), "secondary small", { title: `${word}: ${NUDGE}s earlier`, "aria-label": `Word ${i + 1} earlier` }),
        btn("+", move(NUDGE), "secondary small", { title: `${word}: ${NUDGE}s later`, "aria-label": `Word ${i + 1} later` }),
        btn("Here", () => commit(onWord(active, i, getTime())), "secondary small", { title: "Start this word at the playhead", "aria-label": `Word ${i + 1} starts here` })));
    return { el, update(t) { time = t; setValue(input, num(t)); } };
  }

  function paintWordTiming(cue) {
    const words = captionWords(captionText(cue));
    const times = words.length ? cueWordStarts(cue) : null;
    spreadBtn.hidden = words.length === 0;
    if (!times) {
      wtBuilt = null;
      wtList.replaceChildren();
      wtSummary.textContent = words.length ? "Word timing \u00b7 not set" : "Word timing";
      wtHint.textContent = words.length
        ? "The words are not highlighted: this cue has no timing that fits its words. Spread evenly gives each word a start you can then fix by hand."
        : "Add a caption to time its words.";
      return;
    }
    const key = words.join("\u0001");
    if (!wtBuilt || wtBuilt.key !== key) {
      wtBuilt = { key, rows: words.map(wordRow) };
      wtList.replaceChildren(...wtBuilt.rows.map((r) => r.el));
    }
    wtBuilt.rows.forEach((r, i) => r.update(times[i]));
    wtSummary.textContent = `Word timing \u00b7 ${words.length} word${words.length === 1 ? "" : "s"}`;
    wtHint.textContent = `Move the playhead to where a word starts and press Here, or type a time. \u2212 and + move a word by ${NUDGE}s. A word cannot pass the ones next to it.`;
  }

  const cueBody = h("div", { class: "panel-body" }, field("Rig", rig), rigSummary, field("Caption", caption), field("Comes in with", enter), wtDetails, settings);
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
    // How each accent reads on the current background; one that does not gets a mark and says so.
    const bg = typeof sheet.background === "string" ? sheet.background : "void";
    swatchBtns.forEach((b, i) => {
      const sw = SWATCHES[i];
      const level = accentStatus(bg, sw.hex)?.level ?? "good";
      const bad = level === "low" || level === "locked";
      const why = level === "locked" ? "for LUKSO clips" : "hard to see on this background";
      b.setAttribute("data-fit", bad ? level : "ok");
      b.setAttribute("aria-label", `${sw.name} ${sw.hex}${bad ? `, ${why}` : ""}`);
      b.setAttribute("title", `${sw.name}${bad ? `: ${why}` : ""}`);
    });
    const mine = lastAuto && sameHex(lastAuto.accent, sheet.accent) && lastAuto.background === sheet.background;
    if (!mine) lastAuto = null;
    const warn = accentNote(bg, sheet.accent);
    const card = mine ? { kind: lastAuto.kind, text: lastAuto.text } : warn;
    fitNote.textContent = card ? card.text : "";
    fitNote.hidden = !card;
    accentCard.hidden = !card;
    accentCard.setAttribute("data-kind", card ? card.kind : "");
    undoBtn.hidden = !(mine && lastAuto.kind === "changed");
    custom.value = /^#[0-9a-f]{6}$/i.test(sheet.accent) ? sheet.accent.toLowerCase() : "#ff2975";
    const style = sheet.captionStyle === "lyric" ? "lyric" : "box";
    styleBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(STYLES[i].id === style)));
    setValue(transitionSel, SHEET_STYLE_IDS.includes(sheet.transitionStyle) ? sheet.transitionStyle : "fade");
    const sec = isNum(sheet.transition) ? sheet.transition : usualSeconds(sheet.transitionStyle);
    length.value = String(sec);
    lengthOut.textContent = `${num(sec)} s`;
    lengthReset.disabled = !isNum(sheet.transition);
    setValue(fontSel, fontOf(sheet.captionFont).id);
    const percent = isNum(sheet.captionSize) ? sheet.captionSize : CAPTION_SIZE.default;
    size.value = String(percent);
    sizeOut.textContent = `${percent}%`;
    sizeReset.disabled = !isNum(sheet.captionSize);
    height.value = String(resolveCaptionY(sheet.captionY, style, formatOf(sheet.format)));
    heightReset.disabled = sheet.captionY === undefined || sheet.captionY === null;
    const logoOn = sheet.logo !== false;
    logoBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(LOGO_CHOICES[i].id === logoOn)));
    const brandOn = sheet.brand !== false;
    brandBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(BRAND_CHOICES[i].id === brandOn)));
    const format = sheet.format === "16:9" ? "16:9" : "9:16";
    formatBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(FORMAT_CHOICES[i].id === format)));
    const backdrop = BACKDROPS.some((b) => b.id === sheet.background) ? sheet.background : "void";
    backdropBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(BACKDROPS[i].id === backdrop)));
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
    enter.disabled = sheet.cues.every((c) => c.start >= cue.start); // the first cue has nothing to change from
    setValue(enter, STYLE_IDS.includes(cue.transitionStyle) ? cue.transitionStyle : "");
    paintWordTiming(cue);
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
    els: { transitionSel, enter, title, duration, height, heightReset, rig, caption, swatchBtns, styleBtns, logoBtns, brandBtns, formatBtns, backdropBtns, custom, autoBtn, undoBtn, accentCard, fitNote, noteEl, cueHeading, noCue, cueBody, rigSummary, settings, settingsSummary, settingsBody, wtDetails, wtSummary, wtHint, wtList, spreadBtn },
  };
}
