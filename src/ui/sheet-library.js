// Sheet bar and dialogs: templates, saved sheets, autosaved draft, undo.
// All text that came from a person or a file is set with textContent.

import { btn, h, makeDialog } from "./dom.js";
import { TEMPLATES, templateText } from "../studio/templates.js";
import { isStarterText, loadedNote } from "../studio/loadNote.js";
import { newTemplateText } from "../studio/newSheet.js";
import { DEFAULT_CUE_SHEET } from "../studio/schema.js";
import { cleanName, createLibrary, formatAgo, pickStorage, previewCues, buildExport } from "../studio/library.js";
import {
  GROUP_CHIPS, PAGE_SIZE, TABS, emptyNote, filterTemplates, moreLabel, pageOf, resolveTab, showMore,
} from "../studio/templateList.js";

const DRAFT_DELAY_MS = 400;

function download(file) {
  const url = URL.createObjectURL(new Blob([file.text], { type: file.mime }));
  const a = h("a", { href: url, download: file.fileName });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
    btn("New", () => newDialog.showModal(), "secondary small", { title: "Start a new sheet" }),
    btn("Templates", () => openTemplates(), "secondary small"),
    btn("My sheets", () => openLibrary(), "secondary small"),
    saveBtn,
    btn("Save as…", () => saveAs(), "secondary small"),
    btn("Download sheet", () => downloadSheet(), "secondary small", { title: "Save the sheet in the editor as a file (the cue sheet only, no video)" }),
    h("span", { class: "sheet-label" }, nameEl, stateEl),
    undoBtn,
  );

  function refreshBar() {
    nameEl.textContent = current.name || "Untitled";
    stateEl.textContent = !current.id ? "Not saved" : isDirty() ? "Unsaved changes" : "Saved";
    stateEl.dataset.state = !current.id ? "new" : isDirty() ? "dirty" : "saved";
    undoBtn.hidden = !undoState;
  }

  // The sheet in the editor as a file, saved or not. "Import…" reads it back.
  function downloadSheet() {
    const text = editor.value;
    if (!text.trim()) return setStatus("There is no sheet to download.", true);
    let title = null;
    try { title = JSON.parse(text)?.title; } catch { /* kept as text in the file */ }
    const file = buildExport([{ name: current.name || cleanName(title) || "sheet", text }]);
    download(file);
    setStatus(`Downloaded ${file.fileName} (the sheet only, no video).`);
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
  // True from "Add template" until the sheet is saved or replaced: Save as then
  // has "Also show in Templates" ticked already.
  let templateDraft = false;

  function replaceEditor(text, next, message) {
    templateDraft = false;
    const before = { text: editor.value, ...current };
    // Work that would be lost is kept as a "Recovered" sheet.
    // Untouched starter text (the default sheet or any template) is not work.
    const untouched = isStarterText(before.text, [
      JSON.stringify(DEFAULT_CUE_SHEET, null, 2),
      newTemplateText(),
      ...TEMPLATES.map((t) => templateText(t.id)),
      ...lib.templates().templates.map((t) => t.text),
    ]);
    const unsavedWork = isDirty() || (!current.id && before.text.trim() && !untouched);
    let kept = false; // true only if a Recovered copy was really saved
    if (unsavedWork && before.text !== text) {
      kept = lib.stashRecovered({ name: current.name || "Untitled", text: before.text }).ok === true;
    }
    undoState = before;
    current = next;
    editor.value = text;
    flushDraft();
    const applied = apply();
    refreshBar();
    if (applied && message) setStatus(typeof message === "function" ? message(kept) : message);
    return applied;
  }

  // A small edit to the same sheet (a dragged cue edge): no "Recovered" copy is
  // stashed, and one step of undo is kept.
  function editText(text, message) {
    undoState = { text: editor.value, ...current };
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
      withTemplate: true,
      ticked: templateDraft,
      onSubmit: (name, asTemplate) => {
        const r = lib.save({ name, text: editor.value, template: asTemplate });
        if (!r.ok) return r.error;
        templateDraft = false;
        current = { id: r.id, name: r.name, savedText: editor.value };
        flushDraft();
        refreshBar();
        const listed = r.template ? " It is listed under Templates." : "";
        setStatus(`Saved "${r.name}".${listed}${persistent ? "" : " This browser blocks storage, so it is kept only until you close the tab. Use Export to keep a copy."}`);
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
  // Only Save as shows this; Rename does not.
  const tplCheck = h("input", { type: "checkbox", "aria-label": "Also show in Templates" });
  const tplRow = h("label", { class: "check-row", hidden: "" }, tplCheck, h("span", { text: "Also show in Templates" }));
  const nameDialog = makeDialog("Name", nameInput, tplRow, nameError, h("div", { class: "dialog-actions" }, nameOk));
  nameDialog.classList.add("name-dialog");
  nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submitName(); } });
  function submitName() {
    const name = cleanName(nameInput.value);
    if (!name) { nameError.textContent = "Give the sheet a name."; nameError.hidden = false; return; }
    const err = nameSubmit(name, tplCheck.checked);
    if (err) { nameError.textContent = err; nameError.hidden = false; return; }
    nameDialog.close();
  }
  function askName({ title, initial, action, onSubmit, withTemplate = false, ticked = false }) {
    nameDialog.querySelector("h2").textContent = title;
    nameOk.textContent = action;
    nameInput.value = initial;
    tplRow.hidden = !withTemplate;
    tplCheck.checked = withTemplate && ticked;
    nameError.hidden = true;
    nameSubmit = onSubmit;
    nameDialog.showModal();
    nameInput.select();
  }

  // ---- templates dialog: your own first, then the built-in ones ----
  // One card layout for both. `cues` is [{ action, length }] for the little strip.
  function templateCard({ group, name, description, cues, meta, warning = null, actions }) {
    const strip = h("div", { class: "mini-timeline", "aria-hidden": "true" },
      cues.map((c, i) =>
        h("span", { class: "mini-cue", style: `flex:${c.length};opacity:${Math.max(0.3, 1 - i * 0.18)}`, title: c.action, text: c.action.replace(/_/g, " ").toLowerCase() })));
    return h("div", { class: "template-card" },
      h("div", { class: "card-group", text: group }),
      h("h3", { text: name }),
      h("p", { text: description }),
      strip,
      warning ? h("span", { class: "needs-fixes", text: warning }) : null,
      h("div", { class: "card-foot" }, h("span", { class: "card-meta", text: meta }), h("div", { class: "card-actions" }, ...actions)));
  }
  const cueWord = (n) => `${n} cue${n === 1 ? "" : "s"}`;

  // ---- the Templates dialog: two tabs, group chips, search, "Show more" ----
  // Built-in (the ones that ship, with Hide / Show) and Yours (saved from My sheets,
  // with Add template). The tab used last is remembered; the chip, the search and
  // the number of cards out start fresh each time it opens.
  const view = { tab: "builtin", group: "All", query: "", shown: { builtin: PAGE_SIZE, yours: PAGE_SIZE } };
  const tplNote = h("p", { class: "dialog-error", hidden: "" });
  const tabBtns = TABS.map((id) => h("button", {
    type: "button", class: "btn secondary small seg", role: "tab", "aria-selected": "false",
    onclick: () => setTab(id),
  }));
  const tabRow = h("div", { class: "template-tabs", role: "tablist" }, ...tabBtns);
  const searchBox = h("input", {
    type: "search", class: "template-search", placeholder: "Search templates", "aria-label": "Search templates",
    autocomplete: "off", maxlength: "60",
  });
  searchBox.addEventListener("input", () => { view.query = searchBox.value; resetShown(); renderTemplates(); });
  const chipBtns = GROUP_CHIPS.map((g) => h("button", {
    type: "button", class: "btn secondary small seg", text: g, "aria-pressed": "false",
    onclick: () => { view.group = g; resetShown(); renderTemplates(); },
  }));
  const chipRow = h("div", { class: "template-filters" }, ...chipBtns);
  const panel = h("div", { class: "template-panel", role: "tabpanel" });
  const hiddenBox = h("div", { class: "template-hidden" });
  const tplDialog = makeDialog("Templates",
    h("p", { class: "dialog-note", text: "Starting points. Pick one, then change it to suit." }),
    tabRow, searchBox, chipRow, tplNote, panel, hiddenBox);

  function resetShown() { view.shown = { builtin: PAGE_SIZE, yours: PAGE_SIZE }; }
  function setTab(id) {
    view.tab = resolveTab(id);
    lib.setTemplatesTab(view.tab);
    renderTemplates();
  }
  function setHidden(id, flag) {
    const r = lib.setTemplateHidden(id, flag);
    if (!r.ok) { tplNote.textContent = r.error; tplNote.hidden = false; return; }
    tplNote.hidden = true;
    renderTemplates();
  }

  // The cards that pass the chip and the search, a few at a time, then "Show more".
  function cardsWithMore(all, shownKey, makeCard) {
    const { count, remaining } = pageOf(all.length, view.shown[shownKey]);
    const grid = h("div", { class: "template-grid" }, ...all.slice(0, count).map(makeCard));
    const more = remaining > 0
      ? btn(moreLabel(remaining), () => { view.shown[shownKey] = showMore(view.shown[shownKey], all.length); renderTemplates(); },
        "secondary small show-more")
      : null;
    return [grid, more];
  }

  function builtinPanel() {
    const hidden = new Set(lib.hiddenTemplates());
    const visible = TEMPLATES.filter((t) => !hidden.has(t.id));
    const shown = filterTemplates(visible, { group: view.group, query: view.query });
    const nodes = [];
    if (shown.length === 0) nodes.push(h("p", { class: "empty", text: emptyNote(view) }));
    else {
      nodes.push(...cardsWithMore(shown, "builtin", (t) => templateCard({
        group: t.group,
        name: t.name,
        description: t.description,
        cues: t.sheet.cues.map((c) => ({ action: c.action, length: c.end - c.start })),
        meta: `${t.sheet.duration}s · ${cueWord(t.sheet.cues.length)}`,
        actions: [
          btn("Use template", () => {
            tplDialog.close();
            replaceEditor(templateText(t.id), { id: null, name: null, savedText: null },
              (kept) => loadedNote(`Loaded template "${t.name}".`, kept));
          }, "primary small"),
          btn("Hide", () => setHidden(t.id, true), "secondary small",
            { title: "Take it off this list. You can show it again at the bottom." }),
        ],
      })));
    }
    const hiddenOnes = TEMPLATES.filter((t) => hidden.has(t.id));
    const hiddenNodes = hiddenOnes.length === 0 ? [] : [
      h("h3", { class: "template-heading", text: `Hidden (${hiddenOnes.length})` }),
      ...hiddenOnes.map((t) => h("div", { class: "hidden-row" },
        h("span", { text: t.name }),
        btn("Show", () => setHidden(t.id, false), "secondary small"))),
    ];
    return { nodes, hiddenNodes };
  }

  function yoursPanel() {
    const res = lib.templates();
    const head = h("div", { class: "template-head-row" },
      h("h3", { class: "template-heading", text: "Your templates" }),
      btn("Add template", addTemplate, "primary small", { title: "Open a new sheet to write a template in" }));
    if (!res.ok) return { nodes: [head, h("p", { class: "dialog-error", text: res.error })], hiddenNodes: [] };
    if (res.templates.length === 0) {
      return {
        nodes: [head, h("p", { class: "empty", text: "Nothing here yet. Press Add template to write one, or tick “Also show in Templates” in Save as…, or press Add to Templates on a sheet in My sheets." })],
        hiddenNodes: [],
      };
    }
    const items = res.templates.map((t) => ({
      t,
      name: t.name,
      description: t.title ? `Title: ${t.title}` : "Saved from My sheets.",
    }));
    const shown = filterTemplates(items, { query: view.query });
    const nodes = [head];
    if (shown.length === 0) nodes.push(h("p", { class: "empty", text: emptyNote({ query: view.query }) }));
    else {
      nodes.push(...cardsWithMore(shown, "yours", ({ t, description }) => {
        const parts = [t.duration !== null ? `${t.duration}s` : null, t.cueCount !== null ? cueWord(t.cueCount) : null].filter(Boolean);
        return templateCard({
          group: "Yours",
          name: t.name,
          description,
          cues: previewCues(t.text),
          meta: parts.join(" · "),
          warning: t.errors ? `needs fixes (${t.errors})` : null,
          actions: [
            btn("Use template", () => {
              tplDialog.close();
              // A new sheet that starts from the template: saving it does not change the template.
              replaceEditor(t.text, { id: null, name: null, savedText: null },
                (kept) => loadedNote(`Loaded your template "${t.name}".`, kept));
            }, "primary small"),
            btn("Remove", () => { lib.setTemplate(t.id, false); renderTemplates(); }, "secondary small",
              { title: "Take it off this list. The sheet stays in My sheets." }),
          ],
        });
      }));
    }
    return { nodes, hiddenNodes: [] };
  }

  function renderTemplates() {
    const out = view.tab === "yours" ? yoursPanel() : builtinPanel();
    panel.replaceChildren(...out.nodes.filter(Boolean));
    hiddenBox.replaceChildren(...out.hiddenNodes);
    const yoursRes = lib.templates();
    const hidden = new Set(lib.hiddenTemplates());
    const counts = {
      builtin: TEMPLATES.filter((t) => !hidden.has(t.id)).length,
      yours: yoursRes.ok ? yoursRes.templates.length : 0,
    };
    tabBtns.forEach((b, i) => {
      const id = TABS[i];
      b.textContent = `${id === "builtin" ? "Built-in" : "Yours"} (${counts[id]})`;
      b.setAttribute("aria-selected", String(id === view.tab));
      b.setAttribute("aria-pressed", String(id === view.tab));
    });
    chipRow.hidden = view.tab !== "builtin";
    chipBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(GROUP_CHIPS[i] === view.group)));
  }

  // New sheet: a blank one, or pick a template to start from. Anything unsaved in
  // the editor is kept as for every other replacement (Recovered / Undo replace).
  const newDialog = makeDialog("New sheet",
    h("p", { class: "dialog-note", text: "Whatever is in the editor now is kept: see Undo replace and My sheets \u2192 Recovered." }),
    h("div", { class: "new-choices" },
      h("button", { type: "button", class: "btn primary new-choice", onclick: () => startBlank() },
        h("span", { class: "new-choice-title", text: "Blank sheet" }),
        h("span", { class: "new-choice-note", text: "One cue, 6 seconds. Add your own cues." })),
      h("button", { type: "button", class: "btn secondary new-choice", onclick: () => { newDialog.close(); openTemplates(); } },
        h("span", { class: "new-choice-title", text: "From a template" }),
        h("span", { class: "new-choice-note", text: "Pick a starting point, then change it to suit." }))));

  function startBlank() {
    newDialog.close();
    replaceEditor(templateText("blank-starter"), { id: null, name: null, savedText: null },
      (kept) => loadedNote("New blank sheet.", kept));
  }

  // Opens a fresh sheet to write a template in. Whatever is in the editor is kept
  // as usual (Recovered / Undo replace), and Save as is ready to list it.
  function addTemplate() {
    tplDialog.close();
    const ok = replaceEditor(newTemplateText(), { id: null, name: null, savedText: null },
      (kept) => loadedNote("New template sheet opened. Edit it, then press Save as… (\u201cAlso show in Templates\u201d is already ticked).", kept));
    if (ok) templateDraft = true;
    editor.scrollIntoView?.({ block: "nearest" });
  }

  function openTemplates() {
    view.tab = lib.templatesTab();
    view.group = "All";
    view.query = "";
    searchBox.value = "";
    tplNote.hidden = true;
    resetShown();
    renderTemplates();
    tplDialog.showModal();
  }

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
        s.template ? "template" : null,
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
        s.recovered ? null : btn(s.template ? "Remove from Templates" : "Add to Templates", () => {
          const r = lib.setTemplate(s.id, !s.template);
          say(r.ok ? (r.template ? `"${r.name}" is now listed under Templates.` : `"${r.name}" is no longer under Templates. The sheet is still here.`) : r.error, !r.ok);
          renderList();
        }),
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

  /** Replaces the editor text with a changed version of the same sheet (keeps its name; one-level undo). */
  function replaceText(text, message) {
    return replaceEditor(text, { id: current.id, name: current.name, savedText: current.savedText }, message);
  }

  return { restore, replaceText, editText, lib, persistent, save, openTemplates, openLibrary, get current() { return { ...current, dirty: isDirty() }; } };
}
