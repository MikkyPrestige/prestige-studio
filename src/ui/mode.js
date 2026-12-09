// Simple and Code views. Simple hides the JSON box and the Apply button (the
// panel and the timeline buttons write the sheet and apply it themselves); Code
// shows them. The JSON editor stays in the page either way, only hidden, so
// everything that reads it keeps working. The choice is remembered.

import { h, btn } from "./dom.js";

export const MODES = ["simple", "code"];
export const DEFAULT_MODE = "simple";
export const MODE_KEY = "prestigeStudio.viewMode";

/** The remembered mode, or the default if nothing valid is stored (or storage is blocked). */
export function readMode(storage) {
  try {
    const v = storage?.getItem(MODE_KEY);
    return MODES.includes(v) ? v : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

export function writeMode(storage, mode) {
  try {
    storage?.setItem(MODE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}

const LEAVE_FAILED = "The JSON has errors, so it cannot be applied yet. They are listed below. Fix them, then switch to Simple.";

/**
 * @param {object} o
 * @param {HTMLElement} o.app       gets data-mode="simple" | "code" (CSS hides the code-only parts)
 * @param {HTMLElement} o.mount     where the two buttons and the note go
 * @param {Storage|null} o.storage  where the choice is remembered
 * @param {() => boolean} o.leaveCode  called when going from Code to Simple: applies the JSON text; true if it is applied
 * @param {(mode: string) => void} [o.onChange]  called after the view has changed
 */
export function createModeSwitch({ app, mount, storage, leaveCode, onChange = () => {} }) {
  let mode = null;
  let errorCount = 0;
  let ready = false; // onChange is for later changes, not the first paint

  const simpleBtn = btn("Simple", () => setMode("simple"), "secondary small seg", {
    title: "Use the panel and the buttons. The JSON is hidden.",
    "aria-pressed": "false",
  });
  const codeBtn = btn("Code", () => setMode("code"), "secondary small seg", {
    title: "Show the JSON and edit it directly.",
    "aria-pressed": "false",
  });
  const group = h("div", { class: "seg-row mode-switch", role: "group", "aria-label": "View" }, simpleBtn, codeBtn);
  const noteText = h("span", { class: "mode-note-text" });
  const noteBtn = btn("Open Code view", () => setMode("code"), "secondary small");
  const note = h("p", { class: "mode-note", role: "alert", hidden: "" }, noteText, noteBtn);
  mount.append(group, note);

  function showNote(text, withButton) {
    noteText.textContent = text;
    noteBtn.hidden = !withButton;
    note.hidden = false;
  }
  function hideNote() {
    note.hidden = true;
  }

  // In Simple a sheet with errors cannot be fixed with the panel; say where to go.
  function refreshErrorNote() {
    if (mode === "simple" && errorCount > 0) {
      showNote("This sheet has errors the panel cannot fix. They are listed below. Open Code view to fix them.", true);
    } else if (mode !== null) {
      hideNote();
    }
  }

  function setMode(next) {
    if (!MODES.includes(next)) return false;
    if (next === mode) return true;
    // Whatever was typed in the JSON must be on the stage before the JSON goes away.
    if (next === "simple" && mode === "code" && leaveCode() !== true) {
      showNote(LEAVE_FAILED, false);
      return false;
    }
    mode = next;
    app.dataset.mode = mode;
    simpleBtn.setAttribute("aria-pressed", String(mode === "simple"));
    codeBtn.setAttribute("aria-pressed", String(mode === "code"));
    writeMode(storage, mode);
    hideNote();
    refreshErrorNote();
    if (ready) onChange(mode);
    return true;
  }

  setMode(readMode(storage));
  ready = true;

  return {
    get mode() { return mode; },
    setMode,
    /** Tell it how many errors the sheet has now (after every validation). */
    setErrors(n) {
      errorCount = n;
      refreshErrorNote();
    },
    els: { group, simpleBtn, codeBtn, note, noteText, noteBtn },
  };
}
