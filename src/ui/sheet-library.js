// Sheet bar and dialogs: templates, saved sheets, autosaved draft, undo.
// All text that came from a person or a file is set with textContent.

import { TEMPLATES, templateText } from "../studio/templates.js";
import { cleanName, createLibrary, formatAgo, pickStorage } from "../studio/library.js";

const DRAFT_DELAY_MS = 400;

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined));
  return el;
}

const btn = (label, onclick, cls = "secondary small", extra = {}) =>
  h("button", { type: "button", class: `btn ${cls}`, onclick, text: label, ...extra });

function download(file) {
  const url = URL.createObjectURL(new Blob([file.text], { type: file.mime }));
  const a = h("a", { href: url, download: file.fileName });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function makeDialog(title, ...body) {
  const dlg = h("dialog", { class: "sheet-dialog" });
  const head = h("div", { class: "dialog-head" }, h("h2", { text: title }), btn("Close", () => dlg.close(), "secondary small"));
  dlg.append(head, ...body);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // backdrop
  document.body.append(dlg);
  return dlg;
}

/**
 * @param {object} o
 * @param {HTMLTextAreaElement} o.editor
 * @param {HTMLElement} o.bar  container the sheet bar is built into
 * @param {() => boolean} o.apply  applies the editor text; true if it was applied
 * @param {(msg: string, isError?: boolean) => void} o.setStatus
 * @param {Storage} [o.storage]
 */
export function createSheetUI({ editor, bar, apply, setStatus, storage }) {
  // Merely reading window.localStorage can throw (blocked cookies/site data).
  let candidate = storage;
  if (candidate === undefined) {
    try { candidate = globalThis.localStorage; } catch { candidate = undefined; }
  }
  const { storage: store, persistent } = pickStorage(candidate);
  const lib = createLibrary(store);

  // What the editor is currently "of": a saved sheet (id) or nothing yet.
  let current = { id: null, name: null, savedText: null };
  let undoState = null;
  let draftTimer = null;

  const isDirty = () => (current.id ? editor.value !== current.savedText : false);

  // ---- sheet bar ----
  const nameEl = h("span", { class: "sheet-name", text: "Untitled" });
  const stateEl = h("span", { class: "sheet-state", text: "Not saved" });
  const undoBtn = btn("Undo replace", () => undo(), "secondary small", { hidden: "" });
  const saveBtn = btn("Save", () => save(), "primary small");
  bar.append(
    btn("Templates", () => openTemplates(), "secondary small"),
    btn("My sheets", () => openLibrary(), "secondary small"),
    saveBtn,
    btn("Save as…", () => saveAs(), "secondary small"),
    h("span", { class: "sheet-label" }, nameEl, stateEl),
    undoBtn,
  );

  function refreshBar() {
    nameEl.textContent = current.name || "Untitled";
    stateEl.textContent = !current.id ? "Not saved" : isDirty() ? "Unsaved changes" : "Saved";
    stateEl.dataset.state = !current.id ? "new" : isDirty() ? "dirty" : "saved";
    undoBtn.hidden = !undoState;
  }

  // ---- autosave of the draft ----
  function flushDraft() {
    clearTimeout(draftTimer);
    lib.writeDraft({ text: editor.value, sheetId: current.id, name: current.name });
  }
  editor.addEventListener("input", () => {
    refreshBar();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(flushDraft, DRAFT_DELAY_MS);
  });
  addEventListener("pagehide", flushDraft);

  // ---- replacing the editor's content, without losing anything ----
  function replaceEditor(text, next, message) {
    const before = { text: editor.value, ...current };
    // Work that would be lost is kept as a "Recovered" sheet.
    // Untouched starter text (the default sheet or any template) is not work.
    const untouched = TEMPLATES.some((t) => templateText(t.id) === before.text);
    const unsavedWork = isDirty() || (!current.id && before.text.trim() && !untouched);
    if (unsavedWork && before.text !== text) {
      lib.stashRecovered({ name: current.name || "Untitled", text: before.text });
    }
    undoState = before;
    current = next;
    editor.value = text;
    flushDraft();
    const applied = apply();
    refreshBar();
    if (applied && message) setStatus(message);
    return applied;
  }

  function undo() {
    if (!undoState) return;
    const prev = undoState;
    undoState = null;
    current = { id: prev.id, name: prev.name, savedText: prev.savedText };
    editor.value = prev.text;
    flushDraft();
    apply();
    refreshBar();
    setStatus("Restored what you had before.");
  }

  // ---- saving ----
  function save() {
    if (current.id && lib.get(current.id).ok) {
      const r = lib.save({ id: current.id, name: current.name, text: editor.value });
      if (!r.ok) return setStatus(r.error, true);
      current.savedText = editor.value;
      flushDraft();
      refreshBar();
      setStatus(`Saved "${r.name}".${persistent ? "" : " This browser blocks storage, so it is kept only until you close the tab. Use Export to keep a copy."}`);
      return;
    }
    saveAs();
  }

  function saveAs() {
    askName({
      title: "Save as",
      initial: current.name || safeTitle() || "My sheet",
      action: "Save",
      onSubmit: (name) => {
        const r = lib.save({ name, text: editor.value });
        if (!r.ok) return r.error;
        current = { id: r.id, name: r.name, savedText: editor.value };
        flushDraft();
        refreshBar();
        setStatus(`Saved "${r.name}".${persistent ? "" : " This browser blocks storage, so it is kept only until you close the tab. Use Export to keep a copy."}`);
        return null;
      },
    });
  }

  function safeTitle() {
    try {
      const t = JSON.parse(editor.value).title;
      return typeof t === "string" ? cleanName(t) : null;
    } catch {
      return null;
    }
  }

  // ---- name dialog (save as, rename) ----
  const nameInput = h("input", { type: "text", class: "name-input", maxlength: "60", "aria-label": "Sheet name" });
  const nameError = h("p", { class: "dialog-error", role: "alert", hidden: "" });
  let nameSubmit = null;
  const nameOk = btn("Save", () => submitName(), "primary small");
  const nameDialog = makeDialog("Name", nameInput, nameError, h("div", { class: "dialog-actions" }, nameOk));
  nameDialog.classList.add("name-dialog");
  nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submitName(); } });
  function submitName() {
    const name = cleanName(nameInput.value);
    if (!name) { nameError.textContent = "Give the sheet a name."; nameError.hidden = false; return; }
    const err = nameSubmit(name);
    if (err) { nameError.textContent = err; nameError.hidden = false; return; }
    nameDialog.close();
  }
  function askName({ title, initial, action, onSubmit }) {
    nameDialog.querySelector("h2").textContent = title;
    nameOk.textContent = action;
    nameInput.value = initial;
    nameError.hidden = true;
    nameSubmit = onSubmit;
    nameDialog.showModal();
    nameInput.select();
  }

  // ---- templates dialog ----
  const tplGrid = h("div", { class: "template-grid" });
  for (const t of TEMPLATES) {
    const total = t.sheet.duration;
    const strip = h("div", { class: "mini-timeline", "aria-hidden": "true" },
      t.sheet.cues.map((c, i) =>
        h("span", { class: "mini-cue", style: `flex:${c.end - c.start};opacity:${1 - i * 0.18}`, title: c.action, text: c.action.replace(/_/g, " ").toLowerCase() })));
    tplGrid.append(h("div", { class: "template-card" },
      h("div", { class: "card-group", text: t.group }),
      h("h3", { text: t.name }),
      h("p", { text: t.description }),
      strip,
      h("div", { class: "card-foot" },
        h("span", { class: "card-meta", text: `${total}s · ${t.sheet.cues.length} cue${t.sheet.cues.length === 1 ? "" : "s"}` }),
        btn("Use template", () => {
          tplDialog.close();
          replaceEditor(templateText(t.id), { id: null, name: null, savedText: null },
            `Loaded template "${t.name}". Your previous text is kept under My sheets → Recovered, and Undo replace brings it back.`);
        }, "primary small")),
    ));
  }
  const tplDialog = makeDialog("Templates", h("p", { class: "dialog-note", text: "Starting points built from the real rigs. Pick one, then edit the JSON." }), tplGrid);
  function openTemplates() { tplDialog.showModal(); }

  // ---- my sheets dialog ----
  const listEl = h("div", { class: "sheet-list" });
  const libMsg = h("p", { class: "dialog-note", role: "status" });
  const fileInput = h("input", { type: "file", accept: ".json,application/json", hidden: "" });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    if (file.size > 2_100_000) { say("That file is too large to be a cue sheet.", true); return; }
    let text;
    try { text = await file.text(); } catch { say("That file could not be read.", true); return; }
    const r = lib.importFile(text, { fileName: file.name });
    if (!r.ok) { say(r.error, true); return; }
    const skipped = r.skipped.length ? ` ${r.skipped.length} skipped (${r.skipped.map((s) => `${s.name}: ${s.reason}`).join("; ")}).` : "";
    say(`Imported ${r.added.length} sheet${r.added.length === 1 ? "" : "s"}.${skipped}`);
    renderList();
  });
  const noStore = h("p", { class: "dialog-error", text: "This browser is blocking storage, so sheets are kept only until you close the tab. Use Export to keep copies.", hidden: "" });
  noStore.hidden = persistent;
  const libDialog = makeDialog("My sheets", noStore, libMsg, listEl,
    h("div", { class: "dialog-actions" },
      btn("Import…", () => fileInput.click()),
      btn("Export all", () => {
        const r = lib.exportFile();
        if (!r.ok) return say(r.error, true);
        download(r);
      }),
      fileInput));

  function say(msg, isError = false) {
    libMsg.textContent = msg;
    libMsg.className = isError ? "dialog-error" : "dialog-note";
  }

  function renderList() {
    const res = lib.list();
    listEl.replaceChildren();
    if (!res.ok) { say(res.error, true); return; }
    if (res.skipped) say(`${res.skipped} unreadable saved item${res.skipped === 1 ? " was" : "s were"} ignored.`, true);
    if (res.sheets.length === 0) {
      listEl.append(h("p", { class: "empty", text: "Nothing saved yet. Use Save to keep the sheet in the editor." }));
      return;
    }
    const now = Date.now();
    for (const s of res.sheets) {
      const meta = [
        s.recovered ? "recovered copy" : null,
        s.cueCount !== null ? `${s.cueCount} cue${s.cueCount === 1 ? "" : "s"}` : null,
        s.duration !== null ? `${s.duration}s` : null,
        formatAgo(now, s.updatedAt),
      ].filter(Boolean).join(" · ");
      const row = h("div", { class: "sheet-row" });
      const info = h("div", { class: "sheet-info" },
        h("strong", { text: s.name }),
        h("span", { class: "sheet-meta", text: meta }),
        s.errors ? h("span", { class: "needs-fixes", text: `needs fixes (${s.errors})` }) : null);
      // Two-step delete: the first click asks, a second click within 4 s deletes.
      let armed = null;
      const del = btn("Delete", () => {
        if (!armed) {
          del.textContent = "Really delete?";
          del.classList.add("danger");
          armed = setTimeout(() => {
            armed = null;
            del.textContent = "Delete";
            del.classList.remove("danger");
          }, 4000);
          return;
        }
        clearTimeout(armed);
        lib.remove(s.id);
        if (current.id === s.id) { current = { id: null, name: current.name, savedText: null }; flushDraft(); refreshBar(); }
        renderList();
      });
      row.append(info, h("div", { class: "sheet-actions" },
        btn("Open", () => {
          const r = lib.get(s.id);
          if (!r.ok) return say(r.error, true);
          libDialog.close();
          replaceEditor(r.sheet.text, { id: s.id, name: r.sheet.name, savedText: r.sheet.text }, `Opened "${r.sheet.name}".`);
        }, "primary small"),
        btn("Duplicate", () => { const r = lib.duplicate(s.id); say(r.ok ? `Created "${r.name}".` : r.error, !r.ok); renderList(); }),
        btn("Rename", () => askName({
          title: "Rename", initial: s.name, action: "Rename",
          onSubmit: (name) => {
            const r = lib.rename(s.id, name);
            if (!r.ok) return r.error;
            if (current.id === s.id) { current.name = r.name; flushDraft(); refreshBar(); }
            renderList();
            return null;
          },
        })),
        btn("Export", () => { const r = lib.exportFile(s.id); r.ok ? download(r) : say(r.error, true); }),
        del));
      listEl.append(row);
    }
  }
  function openLibrary() { say(""); libMsg.className = "dialog-note"; renderList(); libDialog.showModal(); }

  // Ctrl/Cmd+S saves the sheet instead of the page.
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      save();
    }
  });

  // ---- startup: bring back what was in the editor last time ----
  function restore() {
    const d = lib.readDraft();
    if (!d || !d.text.trim()) { refreshBar(); return; }
    let saved = d.sheetId ? lib.get(d.sheetId) : null;
    current = saved && saved.ok
      ? { id: saved.sheet.id, name: saved.sheet.name, savedText: saved.sheet.text }
      : { id: null, name: d.name, savedText: null };
    editor.value = d.text;
    const applied = apply();
    refreshBar();
    if (applied) setStatus(`Restored your last session${d.savedAt ? ` (${formatAgo(Date.now(), d.savedAt)})` : ""}.`);
  }

  return { restore, lib, persistent, save, openTemplates, openLibrary, get current() { return { ...current, dirty: isDirty() }; } };
}
