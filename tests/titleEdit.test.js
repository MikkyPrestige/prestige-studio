import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTitleEditor } from "../src/ui/title-edit.js";
import { MAX_TITLE } from "../src/studio/sheetEdit.js";

const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const quick = readFileSync(new URL("../src/ui/quick-edit.js", import.meta.url), "utf8");

// A DOM just big enough for h() and the editor. Node has no document.
class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.style = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.value = ""; this.focused = false; this.selected = false;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  fire(type, extra = {}) {
    const e = { target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of this.listeners[type] || []) fn(e);
    return e;
  }
}

describe("tap the title to rename the clip", () => {
  const realDoc = globalThis.document;
  beforeEach(() => { globalThis.document = { createElement: (t) => new FakeEl(t) }; });
  afterEach(() => { globalThis.document = realDoc; });

  function setup({ title = "Gasless explained", busy = false, blocked = false, onEdit } = {}) {
    const overlay = new FakeEl("div");
    const tag = new FakeEl("span");
    const s = { title, busy, blocked, paused: 0, edits: [] };
    const ed = createTitleEditor({
      overlay,
      tag,
      getTitle: () => s.title,
      placeholder: "ZERO PRESTIGE",
      isBusy: () => s.busy,
      isBlocked: () => s.blocked,
      pause: () => { s.paused++; },
      onEdit: onEdit ?? ((v) => { s.edits.push(v); return true; }),
    });
    return { ed, overlay, tag, s, e: ed.els };
  }

  it("makes the title a button for keyboard and screen readers", () => {
    const { tag } = setup();
    expect(tag.attrs.role).toBe("button");
    expect(tag.attrs.tabindex).toBe("0");
    expect(tag.attrs["aria-label"]).toBe("Edit the clip title");
  });

  it("opens on a tap, pauses, and shows the title as typed, selected", () => {
    const { ed, tag, s, e, overlay } = setup();
    tag.fire("click");
    expect(s.paused).toBe(1);
    expect(ed.isOpen()).toBe(true);
    expect(e.panel.hidden).toBe(false);
    expect(e.input.value).toBe("Gasless explained");
    expect(e.input.focused).toBe(true);
    expect(e.input.selected).toBe(true);
    expect(overlay.attrs["data-title-editing"]).toBe("true");
  });

  it("opens from Enter or Space on the title", () => {
    for (const key of ["Enter", " "]) {
      const { ed, tag } = setup();
      const ev = tag.fire("keydown", { key });
      expect(ev.defaultPrevented, key).toBe(true);
      expect(ed.isOpen(), key).toBe(true);
    }
  });

  it("does nothing during an export or while another editor or the card is open", () => {
    const a = setup({ busy: true }); a.tag.fire("click");
    expect(a.ed.isOpen()).toBe(false); expect(a.s.paused).toBe(0);
    const b = setup({ blocked: true }); b.tag.fire("click");
    expect(b.ed.isOpen()).toBe(false); expect(b.s.paused).toBe(0);
  });

  it("limits the length and shows the default title as the placeholder", () => {
    const { e } = setup();
    expect(e.input.attrs.maxlength).toBe(String(MAX_TITLE));
    expect(e.input.attrs.placeholder).toBe("ZERO PRESTIGE");
  });

  it("saves on Enter exactly as typed and closes", () => {
    const { ed, tag, s, e, overlay } = setup();
    tag.fire("click");
    e.input.value = "Gasless, in 30 seconds";
    const ev = e.input.fire("keydown", { key: "Enter" });
    expect(ev.defaultPrevented).toBe(true);
    expect(s.edits).toEqual(["Gasless, in 30 seconds"]);
    expect(ed.isOpen()).toBe(false);
    expect(e.panel.hidden).toBe(true);
    expect(overlay.attrs["data-title-editing"]).toBe("false");
  });

  it("saves when the box is left", () => {
    const { tag, s, e } = setup();
    tag.fire("click");
    e.input.value = "New name";
    e.input.fire("blur");
    expect(s.edits).toEqual(["New name"]);
  });

  it("clearing the title is written, so the default title comes back", () => {
    const { tag, s, e } = setup();
    tag.fire("click");
    e.input.value = "   ";
    e.input.fire("blur");
    expect(s.edits).toEqual(["   "]);
  });

  it("writes nothing when the text did not change, spaces aside", () => {
    const { ed, tag, s, e } = setup();
    tag.fire("click");
    e.input.value = "  Gasless explained ";
    e.input.fire("keydown", { key: "Enter" });
    expect(s.edits).toEqual([]);
    expect(ed.isOpen()).toBe(false);
  });

  it("Escape drops the change, and the blur that follows saves nothing", () => {
    const { ed, tag, s, e } = setup();
    tag.fire("click");
    e.input.value = "Should not save";
    const ev = e.input.fire("keydown", { key: "Escape" });
    expect(ev.defaultPrevented).toBe(true);
    e.input.fire("blur");
    expect(s.edits).toEqual([]);
    expect(ed.isOpen()).toBe(false);
  });

  it("a refused edit stays open and says why; a fixed one saves", () => {
    let answer = "The editor text no longer matches the timeline. Apply it first.";
    const { ed, tag, e } = setup({ onEdit: () => answer });
    tag.fire("click");
    e.input.value = "X";
    e.input.fire("keydown", { key: "Enter" });
    expect(ed.isOpen()).toBe(true);
    expect(e.error.hidden).toBe(false);
    expect(e.error.textContent).toBe(answer);
    answer = true;
    e.input.fire("keydown", { key: "Enter" });
    expect(ed.isOpen()).toBe(false);
    expect(e.error.hidden).toBe(true);
  });

  it("gives a plain message when the refusal has no text", () => {
    const { tag, e } = setup({ onEdit: () => false });
    tag.fire("click");
    e.input.value = "X";
    e.input.fire("blur");
    expect(e.error.textContent).toBe("That change was not accepted.");
  });

  it("an export that starts while it is open closes it without saving", () => {
    const { ed, tag, s, e } = setup();
    tag.fire("click");
    e.input.value = "Typed but not saved";
    s.busy = true;
    ed.refresh();
    expect(ed.isOpen()).toBe(false);
    expect(s.edits).toEqual([]);
  });

  it("the placeholder is the title a sheet without one really gets", async () => {
    const { loadCueSheet } = await import("../src/studio/schema.js");
    const { sheet } = loadCueSheet({ duration: 5, cues: [{ start: 0, end: 5, action: "LUKSO_NETWORK" }] });
    expect(sheet.title).toBeTruthy();
    expect(main).toContain(`placeholder: "${sheet.title}"`);
  });

  it("is wired in: the title takes taps, the quick card leaves them alone, and the preview header hides while editing", () => {
    expect(css).toMatch(/\[data-tappable="true"\]\s*\.series-tag\s*\{[^}]*pointer-events:\s*auto/);
    expect(css).toMatch(/\[data-title-editing="true"\]\s*\.top-header\s*\{[^}]*visibility:\s*hidden/);
    expect(quick).toMatch(/OWN_TAPS = "[^"]*\.series-tag[^"]*\.title-edit/);
    expect(main).toMatch(/applySheetField\(cueEditorEl\.value, "title", value\)/);
    expect(main).toMatch(/isBlocked: \(\) => captionEditor\.isOpen\(\) \|\| !!titleEditor\?\.isOpen\(\)/);
  });
});
