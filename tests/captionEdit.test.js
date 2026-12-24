import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCaptionEditor } from "../src/ui/caption-edit.js";
import { MAX_CAPTION } from "../src/studio/sheetEdit.js";

// A DOM just big enough for h() and the editor. Node has no document.
class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.style = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.value = ""; this.focused = false;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  focus() { this.focused = true; }
  setSelectionRange() {}
  fire(type, extra = {}) {
    const e = { target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of this.listeners[type] || []) fn(e);
    return e;
  }
}

describe("tap the caption to edit it", () => {
  const realDoc = globalThis.document;
  beforeEach(() => { globalThis.document = { createElement: (t) => new FakeEl(t) }; });
  afterEach(() => { globalThis.document = realDoc; });

  function setup({ cue = { index: 0, text: "HELLO" }, playing = false, busy = false, top = 86, onEdit } = {}) {
    const overlay = new FakeEl("div");
    const boxes = [new FakeEl("div"), new FakeEl("div")];
    const s = { cue, playing, busy, top, paused: 0, edits: [] };
    const ed = createCaptionEditor({
      overlay,
      boxes,
      getTarget: () => s.cue,
      getTop: () => s.top,
      isPlaying: () => s.playing,
      isBusy: () => s.busy,
      pause: () => { s.paused++; s.playing = false; },
      onEdit: onEdit ?? ((i, v) => { s.edits.push([i, v]); return true; }),
    });
    return { ed, overlay, boxes, s, e: ed.els };
  }

  it("makes the caption boxes buttons for keyboard and screen readers", () => {
    const { boxes } = setup();
    for (const b of boxes) {
      expect(b.attrs.role).toBe("button");
      expect(b.attrs.tabindex).toBe("0");
      expect(b.attrs["aria-label"]).toBe("Edit this caption");
    }
  });

  it("opens on a tap, pauses first, and shows the current text in the box", () => {
    const { ed, boxes, s, e, overlay } = setup({ playing: true });
    boxes[0].fire("click");
    expect(s.paused).toBe(1);
    expect(ed.isOpen()).toBe(true);
    expect(e.panel.hidden).toBe(false);
    expect(e.area.value).toBe("HELLO");
    expect(e.area.focused).toBe(true);
    expect(overlay.attrs["data-editing"]).toBe("true");
  });

  it("opens from the second caption box and from Enter or Space on a box", () => {
    const a = setup();
    a.boxes[1].fire("click");
    expect(a.ed.isOpen()).toBe(true);
    for (const key of ["Enter", " "]) {
      const b = setup();
      const ev = b.boxes[0].fire("keydown", { key });
      expect(ev.defaultPrevented, key).toBe(true);
      expect(b.ed.isOpen(), key).toBe(true);
    }
    const c = setup();
    c.boxes[0].fire("keydown", { key: "a" });
    expect(c.ed.isOpen()).toBe(false);
  });

  it("puts the box where the caption sits, but inside the frame", () => {
    const a = setup({ top: 70 });
    a.boxes[0].fire("click");
    expect(a.e.panel.style.top).toBe("70%");
    const b = setup({ top: 92 });
    b.boxes[0].fire("click");
    expect(b.e.panel.style.top).toBe("84%");
  });

  it("limits the length like the panel's Caption box", () => {
    const { e } = setup();
    expect(e.area.attrs.maxlength).toBe(String(MAX_CAPTION));
  });

  it("does nothing in a gap with no cue", () => {
    const { ed, boxes, s } = setup({ cue: null });
    boxes[0].fire("click");
    expect(ed.isOpen()).toBe(false);
    expect(s.paused).toBe(0);
  });

  it("does nothing while an export is running", () => {
    const { ed, boxes, s, overlay } = setup({ busy: true });
    ed.refresh();
    expect(overlay.attrs["data-tappable"]).toBe("false");
    boxes[0].fire("click");
    expect(ed.isOpen()).toBe(false);
    expect(s.paused).toBe(0);
  });

  it("Done writes the text to this cue and closes", () => {
    const { ed, boxes, s, e, overlay } = setup({ cue: { index: 2, text: "HELLO" } });
    boxes[0].fire("click");
    e.area.value = "HELLO THERE\nWORLD";
    e.doneBtn.fire("click");
    expect(s.edits).toEqual([[2, "HELLO THERE\nWORLD"]]);
    expect(ed.isOpen()).toBe(false);
    expect(e.panel.hidden).toBe(true);
    expect(overlay.attrs["data-editing"]).toBe("false");
  });

  it("leaving the box saves, like the panel", () => {
    const { ed, boxes, s, e } = setup();
    boxes[0].fire("click");
    e.area.value = "CHANGED";
    e.area.fire("blur");
    expect(s.edits).toEqual([[0, "CHANGED"]]);
    expect(ed.isOpen()).toBe(false);
  });

  it("Ctrl or Cmd with Enter saves; a plain Enter does not (it makes a new line)", () => {
    const a = setup();
    a.boxes[0].fire("click");
    a.e.area.value = "X";
    const plain = a.e.area.fire("keydown", { key: "Enter" });
    expect(plain.defaultPrevented).toBe(false);
    expect(a.ed.isOpen()).toBe(true);
    a.e.area.fire("keydown", { key: "Enter", ctrlKey: true });
    expect(a.s.edits).toEqual([[0, "X"]]);
    const b = setup();
    b.boxes[0].fire("click");
    b.e.area.value = "Y";
    b.e.area.fire("keydown", { key: "Enter", metaKey: true });
    expect(b.s.edits).toEqual([[0, "Y"]]);
  });

  it("Cancel and Escape drop the change, and leaving the box through Cancel does not save it", () => {
    const a = setup();
    a.boxes[0].fire("click");
    a.e.area.value = "NOPE";
    a.e.cancelBtn.fire("pointerdown");
    a.e.area.fire("blur"); // the focus leaves as Cancel is pressed
    a.e.cancelBtn.fire("click");
    expect(a.s.edits).toEqual([]);
    expect(a.ed.isOpen()).toBe(false);
    const b = setup();
    b.boxes[0].fire("click");
    b.e.area.value = "NOPE";
    const ev = b.e.area.fire("keydown", { key: "Escape" });
    expect(ev.defaultPrevented).toBe(true);
    expect(b.s.edits).toEqual([]);
    expect(b.ed.isOpen()).toBe(false);
  });

  it("writes nothing when the text did not change, ignoring spaces at the ends", () => {
    const { ed, boxes, s, e } = setup();
    boxes[0].fire("click");
    e.area.value = "  HELLO ";
    e.doneBtn.fire("click");
    expect(s.edits).toEqual([]);
    expect(ed.isOpen()).toBe(false);
  });

  it("can clear a caption: an empty text is written", () => {
    const { boxes, s, e } = setup();
    boxes[0].fire("click");
    e.area.value = "";
    e.doneBtn.fire("click");
    expect(s.edits).toEqual([[0, ""]]);
  });

  it("keeps the box open and says why when the edit is refused, then saves once fixed", () => {
    let answer = "A caption can be at most 400 characters.";
    const calls = [];
    const { ed, boxes, e } = setup({ onEdit: (i, v) => { calls.push(v); return answer; } });
    boxes[0].fire("click");
    e.area.value = "TOO LONG";
    e.doneBtn.fire("click");
    expect(ed.isOpen()).toBe(true);
    expect(e.error.textContent).toBe("A caption can be at most 400 characters.");
    expect(e.error.hidden).toBe(false);
    answer = true;
    e.doneBtn.fire("click");
    expect(calls).toEqual(["TOO LONG", "TOO LONG"]);
    expect(ed.isOpen()).toBe(false);
    expect(e.error.hidden).toBe(true);
  });

  it("gives a plain reason when the edit is refused without one", () => {
    const { boxes, e } = setup({ onEdit: () => false });
    boxes[0].fire("click");
    e.area.value = "X";
    e.doneBtn.fire("click");
    expect(e.error.textContent).toBe("That change was not accepted.");
  });

  it("keeps Done from taking focus off the box, so it is not read as leaving", () => {
    const { boxes, e } = setup();
    boxes[0].fire("click");
    expect(e.doneBtn.fire("pointerdown").defaultPrevented).toBe(true);
  });

  it("closes without writing if an export starts while it is open", () => {
    const { ed, boxes, s, e } = setup();
    boxes[0].fire("click");
    e.area.value = "HALF";
    s.busy = true;
    ed.refresh();
    expect(ed.isOpen()).toBe(false);
    expect(s.edits).toEqual([]);
  });

  describe("the Tap to add a caption prompt", () => {
    it("shows for a cue with no caption while paused, at the caption's height", () => {
      const { ed, e, s } = setup({ cue: { index: 1, text: "" }, top: 78 });
      ed.refresh();
      expect(e.hint.hidden).toBe(false);
      expect(e.hint.textContent).toBe("Tap to add a caption");
      expect(e.hint.style.top).toBe("78%");
      s.cue = { index: 1, text: "   " };
      ed.refresh();
      expect(e.hint.hidden).toBe(false);
    });

    it("stays away when there is a caption, in a gap, while playing, during an export and while editing", () => {
      const { ed, e, s, boxes } = setup();
      ed.refresh();
      expect(e.hint.hidden).toBe(true); // has a caption
      s.cue = null; ed.refresh();
      expect(e.hint.hidden).toBe(true); // gap
      s.cue = { index: 0, text: "" }; s.playing = true; ed.refresh();
      expect(e.hint.hidden).toBe(true); // playing
      s.playing = false; s.busy = true; ed.refresh();
      expect(e.hint.hidden).toBe(true); // exporting
      s.busy = false; ed.refresh();
      expect(e.hint.hidden).toBe(false);
      boxes[0].fire("click"); // editing hides it
      expect(e.hint.hidden).toBe(true);
    });

    it("opens the editor with an empty box when tapped, and the new text goes to that cue", () => {
      const { ed, e, s } = setup({ cue: { index: 3, text: "" } });
      ed.refresh();
      e.hint.fire("click");
      expect(ed.isOpen()).toBe(true);
      expect(e.area.value).toBe("");
      e.area.value = "NEW LINE";
      e.doneBtn.fire("click");
      expect(s.edits).toEqual([[3, "NEW LINE"]]);
    });

    it("comes back after Cancel on an empty cue", () => {
      const { ed, e, boxes } = setup({ cue: { index: 0, text: "" } });
      ed.refresh();
      e.hint.fire("click");
      e.cancelBtn.fire("click");
      expect(e.hint.hidden).toBe(false);
      expect(boxes.length).toBe(2);
    });
  });
});
