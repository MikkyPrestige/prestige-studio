// "Batch export": pick several saved sheets, render each to an MP4 one after
// another, then download them one by one or as a single ZIP. Text is always set
// with textContent.

import { btn, h, makeDialog } from "./dom.js";
import { MAX_BATCH, fileNames, formatBytes, progressLabel, runBatch } from "../studio/batch.js";
import { formatOf, VERTICAL, WIDE } from "../studio/format.js";
import { createZip } from "../studio/zip.js";

/**
 * @param {object} o
 * @param {() => ({ok:boolean, sheets:object[], error?:string})} o.listSheets  lib.list
 * @param {(id:string) => ({ok:boolean, sheet?:{text:string}})} o.getSheet     lib.get
 * @param {(text:string) => ({sheet:object|null, errors:object[]})} o.parse    loadCueSheet
 * @param {() => ({name:string}|null)} o.getVoiceover      the loaded voiceover, if any
 * @param {(sheet:object, hooks:{signal:AbortSignal,onProgress:(p:number)=>void,withAudio:boolean}) => Promise<Blob>} o.exportSheet
 * @param {() => void} o.begin   called before the run (pause, lock the page)
 * @param {() => void} o.end     called after the run (restore the preview)
 * @param {(blob:Blob, name:string) => void} [o.download]
 */
export function createBatchDialog({ listSheets, getSheet, parse, getVoiceover, exportSheet, begin, end, getSmaller = () => false, download = defaultDownload }) {
  let abort = null;
  let results = [];
  let names = [];

  const note = h("p", { class: "dialog-note", text: "Renders each selected sheet to its own MP4 (1080×1920, or 1920×1080 for wide sheets), one after another. Keep this tab open and in front while it runs." });
  const sizeNote = h("p", { class: "dialog-note" });
  const filesNote = h("p", { class: "dialog-note", text: "Only want the sheets as files, without video? Close this and use My sheets, then Export all." });
  const listEl = h("div", { class: "sheet-list" });
  const audioBox = h("input", { type: "checkbox", id: "batch-audio" });
  const audioRow = h("label", { class: "dialog-note" }, audioBox, " ");
  const audioText = h("span", {});
  audioRow.append(audioText);
  const msg = h("p", { class: "dialog-note" });
  const bar = h("progress", { max: "1", value: "0", hidden: "" });
  const outEl = h("div", { class: "sheet-list" });
  const selectAll = btn("Select all", () => { for (const c of boxes()) if (!c.disabled) c.checked = true; refreshCount(); });
  const selectNone = btn("None", () => { for (const c of boxes()) c.checked = false; refreshCount(); });
  const startBtn = btn("Export selected", () => start(), "primary small");
  const cancelBtn = btn("Cancel", () => { abort?.abort(); cancelBtn.disabled = true; say("Canceling…"); }, "secondary small", { hidden: "" });
  const zipBtn = btn("Download all as ZIP", () => zip(), "primary small", { hidden: "" });
  const dlg = makeDialog("Batch export", note, filesNote, h("div", { class: "sheet-actions" }, selectAll, selectNone), listEl, sizeNote, audioRow, h("div", { class: "sheet-actions" }, startBtn, cancelBtn), bar, msg, outEl, zipBtn);

  const boxes = () => [...listEl.querySelectorAll("input[type=checkbox]")];
  const say = (m, isError = false) => { msg.textContent = m; msg.className = isError ? "dialog-error" : "dialog-note"; };
  const refreshCount = () => {
    const n = boxes().filter((c) => c.checked).length;
    startBtn.textContent = n ? `Export selected (${n})` : "Export selected";
    startBtn.disabled = n === 0 || !!abort;
  };

  function render() {
    listEl.replaceChildren();
    const res = listSheets();
    if (!res.ok) { say(res.error || "Saved sheets could not be read.", true); return; }
    if (res.sheets.length === 0) {
      listEl.append(h("p", { class: "empty", text: "Nothing saved yet. Save a sheet first, then it will appear here." }));
      startBtn.disabled = true;
      return;
    }
    for (const s of res.sheets) {
      const bad = s.errors > 0;
      const cb = h("input", { type: "checkbox", "data-id": s.id });
      if (bad) cb.disabled = true;
      cb.addEventListener("change", refreshCount);
      const meta = [s.cueCount !== null ? `${s.cueCount} cues` : null, s.duration !== null ? `${s.duration}s` : null].filter(Boolean).join(" · ");
      listEl.append(h("label", { class: "sheet-row" },
        h("span", { class: "sheet-info" }, h("strong", { text: s.name }), h("span", { class: "sheet-meta", text: meta }),
          bad ? h("span", { class: "needs-fixes", text: `needs fixes (${s.errors}), can't export` }) : null),
        cb));
    }
    refreshCount();
  }

  async function start() {
    const picked = boxes().filter((c) => c.checked).map((c) => c.dataset.id);
    if (picked.length === 0) return;
    if (picked.length > MAX_BATCH) { say(`Pick at most ${MAX_BATCH} sheets at a time.`, true); return; }
    const items = [];
    const all = listSheets().sheets;
    for (const id of picked) {
      const rec = getSheet(id);
      const parsed = rec.ok ? parse(rec.sheet.text) : { sheet: null };
      const name = all.find((s) => s.id === id)?.name || "Untitled";
      if (!parsed.sheet) { say(`"${name}" could not be read. Leave it out or fix it first.`, true); return; }
      items.push({ id, name, sheet: parsed.sheet });
    }
    const files = fileNames(items.map((i) => i.name), getSmaller, items.map((i) => formatOf(i.sheet.format)));
    const withAudio = audioBox.checked && !!getVoiceover();
    abort = new AbortController();
    results = [];
    outEl.replaceChildren();
    zipBtn.hidden = true;
    cancelBtn.hidden = false;
    cancelBtn.disabled = false;
    startBtn.disabled = true;
    bar.hidden = false;
    bar.value = 0;
    begin();
    try {
      results = await runBatch(items, (item, { onProgress }) => exportSheet(item.sheet, { signal: abort.signal, onProgress, withAudio }), {
        signal: abort.signal,
        onItem: (i, state) => { if (state === "running") { say(`Exporting ${progressLabel(i, items.length, items[i].name)}…`); bar.value = 0; } },
        onProgress: (i, p) => { bar.value = p; say(`Exporting ${progressLabel(i, items.length, items[i].name)} · ${Math.round(p * 100)}%`); },
      });
    } finally {
      abort = null;
      end();
    }
    names = files;
    showResults();
  }

  function showResults() {
    cancelBtn.hidden = true;
    bar.hidden = true;
    outEl.replaceChildren();
    const done = results.filter((r) => r.status === "done");
    const failed = results.filter((r) => r.status === "failed").length;
    const stopped = results.some((r) => r.status === "cancelled" || r.status === "skipped");
    say(`${done.length} of ${results.length} exported${failed ? `, ${failed} failed` : ""}${stopped ? ", the rest were canceled" : ""}.`, failed > 0);
    results.forEach((r, i) => {
      const row = h("div", { class: "sheet-row" });
      const info = h("div", { class: "sheet-info" }, h("strong", { text: r.name }),
        h("span", { class: "sheet-meta", text: r.status === "done" ? `${names[i]} · ${formatBytes(r.blob.size)}` : r.status === "failed" ? `Failed: ${r.error}` : r.status === "cancelled" ? "Canceled" : "Not started" }));
      row.append(info);
      if (r.status === "done") row.append(btn("Download", () => download(r.blob, names[i])));
      outEl.append(row);
    });
    zipBtn.hidden = done.length < 2;
    refreshCount();
  }

  async function zip() {
    const done = results.map((r, i) => ({ r, i })).filter(({ r }) => r.status === "done");
    zipBtn.disabled = true;
    try {
      const blob = await createZip(done.map(({ r, i }) => ({ name: names[i], blob: r.blob })));
      download(blob, "prestige-studio-batch.zip");
    } catch (e) {
      say(String(e?.message || e), true);
    } finally {
      zipBtn.disabled = false;
    }
  }

  function open() {
    results = [];
    outEl.replaceChildren();
    zipBtn.hidden = true;
    bar.hidden = true;
    say("");
    const vo = getVoiceover();
    audioRow.hidden = !vo;
    audioBox.checked = false;
    const on = [VERTICAL, WIDE].filter((f) => getSmaller(f));
    sizeNote.hidden = on.length === 0;
    sizeNote.textContent = on.length ? `Smaller file is on for ${on.map((f) => (f === WIDE ? "wide" : "vertical")).join(" and ")} clips: they are encoded at a lower bitrate and get “small” added to the name.` : "";
    audioText.textContent = vo ? `Add the loaded voiceover (${vo.name}) to every clip. Only tick this if it fits all of them.` : "";
    render();
    dlg.showModal();
  }

  return { open, dialog: dlg };
}

function defaultDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
