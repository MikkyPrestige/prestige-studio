import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCuePanel } from "../src/ui/cue-panel.js";

// A DOM just big enough for h() and the panel. Node has no document.
class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.value = "";
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  fire(type) { for (const fn of this.listeners[type] || []) fn({ target: this }); }
}
const walk = (el, out = []) => { out.push(el); for (const c of el.children) if (c instanceof FakeEl) walk(c, out); return out; };

const ACTIONS = [
  { id: "LUKSO_NETWORK", category: "lukso", summary: "Network core." },
  { id: "UP_PROFILE_HUB", category: "lukso", summary: "Profile hub." },
  { id: "PORTAL_TUNNEL", category: "motion", summary: "Tunnel." },
  { id: "VINYL_RECORD", category: "music", summary: "Record." },
];
const baseSheet = () => ({
  title: "My sheet",
  accent: "#ff2975", // lower case on purpose: the match must ignore case
  duration: 12,
  captionStyle: undefined,
  cues: [
    { start: 0, end: 4, action: "LUKSO_NETWORK", caption: "ONE" },
    { start: 4, end: 8, action: "PORTAL_TUNNEL", caption: "" },
  ],
});

describe("cue panel", () => {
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

  function setup({ sheet = baseSheet(), onSheet = () => true, onCue = () => true } = {}) {
    const container = new FakeEl("div");
    const state = { sheet };
    const calls = { sheet: [], cue: [] };
    const panel = createCuePanel({
      container,
      actions: ACTIONS,
      getState: () => state,
      onSheet: (f, v) => { calls.sheet.push([f, v]); return onSheet(f, v); },
      onCue: (i, f, v) => { calls.cue.push([i, f, v]); return onCue(i, f, v); },
    });
    panel.refresh();
    return { panel, container, state, calls, e: panel.els };
  }

  it("builds a sheet group, a cue group and a note, in that order", () => {
    const { container, e } = setup();
    expect(container.children).toHaveLength(3);
    expect(container.children[2]).toBe(e.noteEl);
    expect(e.noteEl.attrs.role).toBe("alert");
    expect(e.noteEl.hidden).toBe(true);
    expect(e.swatchBtns).toHaveLength(4);
  });

  it("lists the rigs in groups with readable names", () => {
    const { e } = setup();
    const groups = e.rig.children;
    expect(groups.map((g) => g.attrs.label)).toEqual(["LUKSO", "Motion", "Music"]);
    expect(groups[0].children.map((o) => o.attrs.value)).toEqual(["LUKSO_NETWORK", "UP_PROFILE_HUB"]);
    expect(groups[0].children[0].textContent).toBe("lukso network");
  });

  describe("showing the sheet", () => {
    it("fills title, length, accent and caption style", () => {
      const { e } = setup();
      expect(e.title.value).toBe("My sheet");
      expect(e.duration.value).toBe("12");
      expect(e.swatchBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", "false", "false", "false"]);
      expect(e.styleBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", "false"]);
      expect(e.custom.value).toBe("#ff2975");
    });
    it("marks the lyric style and another accent", () => {
      const { e } = setup({ sheet: { ...baseSheet(), accent: "#D4AF37", captionStyle: "lyric", duration: 7.5 } });
      expect(e.swatchBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["false", "true", "false", "false"]);
      expect(e.styleBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["false", "true"]);
      expect(e.duration.value).toBe("7.5");
    });
    it("an accent that is not a palette colour marks no swatch", () => {
      const { e } = setup({ sheet: { ...baseSheet(), accent: "#22CC88" } });
      expect(e.swatchBtns.every((b) => b.attrs["aria-pressed"] === "false")).toBe(true);
      expect(e.custom.value).toBe("#22cc88");
    });
    it("follows the sheet when it changes", () => {
      const { panel, state, e } = setup();
      state.sheet = { ...baseSheet(), title: "Other", duration: 30 };
      panel.refresh();
      expect(e.title.value).toBe("Other");
      expect(e.duration.value).toBe("30");
    });
    it("a control being typed in keeps its text", () => {
      const { panel, state, e } = setup();
      doc.activeElement = e.title;
      e.title.value = "half typed";
      state.sheet = { ...baseSheet(), title: "From sheet" };
      panel.refresh();
      expect(e.title.value).toBe("half typed");
      doc.activeElement = null;
      panel.refresh();
      expect(e.title.value).toBe("From sheet");
    });
  });

  describe("showing the cue at the playhead", () => {
    it("starts with no cue", () => {
      const { e } = setup();
      expect(e.noCue.hidden).toBe(false);
      expect(e.cueBody.hidden).toBe(true);
    });
    it("shows its number, times, rig, summary and caption", () => {
      const { panel, e } = setup();
      panel.setActive(0);
      expect(e.cueHeading.textContent).toBe("Cue 1 of 2 · 0s to 4s");
      expect(e.rig.value).toBe("LUKSO_NETWORK");
      expect(e.rigSummary.textContent).toBe("Network core.");
      expect(e.caption.value).toBe("ONE");
      expect(e.noCue.hidden).toBe(true);
      expect(e.cueBody.hidden).toBe(false);
    });
    it("shows times and clip length to 10 ms, not as raw floats", () => {
      const sheet = { ...baseSheet(), duration: 7.123456, cues: [{ start: 1.23456, end: 4.98765, action: "LUKSO_NETWORK" }] };
      const { panel, e } = setup({ sheet });
      panel.setActive(0);
      expect(e.duration.value).toBe("7.12");
      expect(e.cueHeading.textContent).toBe("Cue 1 of 1 · 1.23s to 4.99s");
    });
    it("a cue without a caption shows an empty box", () => {
      const { panel, e } = setup();
      panel.setActive(1);
      expect(e.caption.value).toBe("");
      expect(e.rig.value).toBe("PORTAL_TUNNEL");
    });
    it("-1 hides the cue fields again", () => {
      const { panel, e } = setup();
      panel.setActive(0);
      panel.setActive(-1);
      expect(e.cueBody.hidden).toBe(true);
      expect(e.noCue.hidden).toBe(false);
      expect(e.cueHeading.textContent).toBe("Cue");
    });
    it("refresh repaints the active cue from the new sheet", () => {
      const { panel, state, e } = setup();
      panel.setActive(0);
      state.sheet = { ...baseSheet(), cues: [{ start: 0, end: 4, action: "VINYL_RECORD", caption: "NEW" }] };
      panel.refresh();
      expect(e.rig.value).toBe("VINYL_RECORD");
      expect(e.caption.value).toBe("NEW");
      expect(e.cueHeading.textContent).toBe("Cue 1 of 1 · 0s to 4s");
    });
    it("an active index the new sheet no longer has shows no cue and does not throw", () => {
      const { panel, state, e } = setup();
      panel.setActive(1);
      state.sheet = { ...baseSheet(), cues: [baseSheet().cues[0]] };
      expect(() => panel.refresh()).not.toThrow();
      expect(e.cueBody.hidden).toBe(true);
    });
  });

  describe("changes go out through the callbacks", () => {
    it("a swatch sends the accent", () => {
      const { e, calls } = setup();
      e.swatchBtns[1].fire("click");
      expect(calls.sheet).toEqual([["accent", "#D4AF37"]]);
    });
    it("the custom colour sends its value", () => {
      const { e, calls } = setup();
      e.custom.value = "#22cc88";
      e.custom.fire("change");
      expect(calls.sheet).toEqual([["accent", "#22cc88"]]);
    });
    it("title and clip length send what was typed", () => {
      const { e, calls } = setup();
      e.title.value = "New title";
      e.title.fire("change");
      e.duration.value = "20";
      e.duration.fire("change");
      expect(calls.sheet).toEqual([["title", "New title"], ["duration", "20"]]);
    });
    it("Box and Lyric send the style", () => {
      const { e, calls } = setup();
      e.styleBtns[1].fire("click");
      e.styleBtns[0].fire("click");
      expect(calls.sheet).toEqual([["captionStyle", "lyric"], ["captionStyle", "box"]]);
    });
    it("rig and caption send the active cue's index", () => {
      const { panel, e, calls } = setup();
      panel.setActive(1);
      e.rig.value = "VINYL_RECORD";
      e.rig.fire("change");
      e.caption.value = "Hello";
      e.caption.fire("change");
      expect(calls.cue).toEqual([[1, "action", "VINYL_RECORD"], [1, "caption", "Hello"]]);
    });
  });

  describe("when a change is refused", () => {
    it("shows the reason and puts the sheet's value back", () => {
      const { e } = setup({ onSheet: () => "Clip length must be between 1 and 600 seconds." });
      e.duration.value = "0";
      e.duration.fire("change");
      expect(e.noteEl.hidden).toBe(false);
      expect(e.noteEl.textContent).toBe("Clip length must be between 1 and 600 seconds.");
      expect(e.duration.value).toBe("12");
    });
    it("puts the cue's rig back too", () => {
      const { panel, e } = setup({ onCue: () => "That would leave an error." });
      panel.setActive(0);
      e.rig.value = "VINYL_RECORD";
      e.rig.fire("change");
      expect(e.noteEl.textContent).toBe("That would leave an error.");
      expect(e.rig.value).toBe("LUKSO_NETWORK");
    });
    it("a change that works clears an old refusal", () => {
      let answer = "No.";
      const { e } = setup({ onSheet: () => answer });
      e.styleBtns[1].fire("click");
      expect(e.noteEl.hidden).toBe(false);
      answer = true;
      e.styleBtns[1].fire("click");
      expect(e.noteEl.hidden).toBe(true);
    });
    it("the note goes away by itself", () => {
      const { e } = setup({ onSheet: () => "No." });
      e.styleBtns[1].fire("click");
      vi.advanceTimersByTime(8100);
      expect(e.noteEl.hidden).toBe(true);
    });
    it("moving to another cue clears it; staying on the same cue does not", () => {
      const { panel, e } = setup({ onCue: () => "No." });
      panel.setActive(0);
      e.caption.value = "x";
      e.caption.fire("change");
      panel.setActive(0);
      expect(e.noteEl.hidden).toBe(false);
      panel.setActive(1);
      expect(e.noteEl.hidden).toBe(true);
    });
  });
});
