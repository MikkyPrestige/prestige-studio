import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCuePanel } from "../src/ui/cue-panel.js";

class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.value = "";
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  replaceChildren(...kids) { this.children = kids; }
  fire(type) { for (const fn of this.listeners[type] || []) fn({ target: this }); }
}
const walk = (el, out = []) => { out.push(el); for (const c of el.children) if (c instanceof FakeEl) walk(c, out); return out; };
const ACTIONS = [{ id: "PORTAL_TUNNEL", category: "motion", summary: "Tunnel." }];

const sheetWith = (cue) => ({ title: "T", accent: "#ff2975", duration: 12, cues: [{ start: 4, end: 8, action: "PORTAL_TUNNEL", ...cue }] });

describe("word timing in the edit panel", () => {
  const realDoc = globalThis.document;
  let doc;
  beforeEach(() => {
    vi.useFakeTimers();
    doc = { createElement: (t) => new FakeEl(t), activeElement: null };
    globalThis.document = doc;
  });
  afterEach(() => {
    vi.useRealTimers();
    globalThis.document = realDoc;
  });

  function setup(cue, { onWord = () => true, onSpread = () => true, time = 5.123 } = {}) {
    const container = new FakeEl("div");
    const state = { sheet: sheetWith(cue) };
    const calls = { word: [], spread: [] };
    const panel = createCuePanel({
      container,
      actions: ACTIONS,
      getState: () => state,
      onSheet: () => true, onCue: () => true, onParam: () => true,
      getTime: () => time,
      onWord: (i, w, v) => { calls.word.push([i, w, v]); return onWord(i, w, v); },
      onSpread: (i) => { calls.spread.push(i); return onSpread(i); },
    });
    panel.refresh();
    panel.setActive(0);
    const e = panel.els;
    const find = (label) => walk(e.wtList).find((n) => n.attrs?.["aria-label"] === label);
    return { panel, state, calls, e, find };
  }
  const TIMED = { caption: "hold the line", wordStarts: [4.2, 4.8, 5.6] };

  it("a cue without a caption says so and offers nothing to time", () => {
    const { e } = setup({});
    expect(e.wtSummary.textContent).toBe("Word timing");
    expect(e.wtHint.textContent).toMatch(/Add a caption/);
    expect(e.wtList.children).toHaveLength(0);
    expect(e.spreadBtn.hidden).toBe(true);
  });

  it("a caption with no usable timing offers Spread evenly and no rows", () => {
    const { e, calls } = setup({ caption: "hold the line" });
    expect(e.wtSummary.textContent).toBe("Word timing · not set");
    expect(e.wtHint.textContent).toMatch(/not highlighted/);
    expect(e.wtList.children).toHaveLength(0);
    expect(e.spreadBtn.hidden).toBe(false);
    e.spreadBtn.fire("click");
    expect(calls.spread).toEqual([0]);
  });

  it("timing that does not fit the words counts as not set", () => {
    const { e } = setup({ caption: "hold the line", wordStarts: [4.2, 4.8] });
    expect(e.wtSummary.textContent).toMatch(/not set/);
    expect(e.wtList.children).toHaveLength(0);
  });

  it("shows one row per word with its time", () => {
    const { e, find } = setup(TIMED);
    expect(e.wtSummary.textContent).toBe("Word timing · 3 words");
    expect(e.wtList.children).toHaveLength(3);
    expect(find("Start time of word 1, hold").value).toBe("4.2");
    expect(find("Start time of word 3, line").value).toBe("5.6");
    expect(walk(e.wtList).filter((n) => n.className === "word-text").map((n) => n.textContent)).toEqual(["hold", "the", "line"]);
  });

  it("a one-word caption says '1 word'", () => {
    expect(setup({ caption: "go", wordStarts: [4] }).e.wtSummary.textContent).toBe("Word timing · 1 word");
  });

  it("typing a time sends that word and its text", () => {
    const { find, calls } = setup(TIMED);
    const input = find("Start time of word 2, the");
    input.value = "5";
    input.fire("change");
    expect(calls.word).toEqual([[0, 1, "5"]]);
  });

  it("minus and plus move a word by 0.05s from what the sheet says", () => {
    const { find, calls } = setup(TIMED);
    find("Word 2 earlier").fire("click");
    find("Word 2 later").fire("click");
    expect(calls.word).toEqual([[0, 1, 4.75], [0, 1, 4.85]]);
  });

  it("Here sends the playhead", () => {
    const { find, calls } = setup(TIMED, { time: 5.123 });
    find("Word 3 starts here").fire("click");
    expect(calls.word).toEqual([[0, 2, 5.123]]);
  });

  it("a refused change shows the reason and puts the sheet's time back", () => {
    const { e, find } = setup(TIMED, { onWord: () => "No, that passes the next word." });
    const input = find("Start time of word 2, the");
    input.value = "9";
    input.fire("change");
    expect(e.noteEl.hidden).toBe(false);
    expect(e.noteEl.textContent).toBe("No, that passes the next word.");
    expect(input.value).toBe("4.8");
  });

  it("keeps what is being typed while the panel repaints", () => {
    const { panel, find, state } = setup(TIMED);
    const input = find("Start time of word 2, the");
    input.value = "4.9";
    doc.activeElement = input;
    state.sheet.cues[0].wordStarts = [4.2, 4.85, 5.6];
    panel.refresh();
    expect(input.value).toBe("4.9");
    doc.activeElement = null;
    panel.refresh();
    expect(input.value).toBe("4.85");
  });

  it("repaints times in place and builds the rows again only when the words change", () => {
    const { panel, e, state } = setup(TIMED);
    const first = e.wtList.children[0];
    state.sheet.cues[0].wordStarts = [4.3, 4.8, 5.6];
    panel.refresh();
    expect(e.wtList.children[0]).toBe(first);
    state.sheet.cues[0].caption = "hold the line now";
    state.sheet.cues[0].wordStarts = [4.3, 4.8, 5.6, 6];
    panel.refresh();
    expect(e.wtList.children).toHaveLength(4);
    expect(e.wtList.children[0]).not.toBe(first);
  });

  it("goes back to Spread evenly when the caption is edited away from its timing", () => {
    const { panel, e, state } = setup(TIMED);
    state.sheet.cues[0].caption = "hold the line now"; // 4 words, 3 times
    panel.refresh();
    expect(e.wtList.children).toHaveLength(0);
    expect(e.wtSummary.textContent).toMatch(/not set/);
  });

  it("with the playhead in a gap there is nothing to edit", () => {
    const { panel, e } = setup(TIMED);
    panel.setActive(-1);
    expect(e.cueBody.hidden).toBe(true);
  });
});
