import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createQuickEdit } from "../src/ui/quick-edit.js";
import { ACTION_REGISTRY } from "../src/studio/actions.js";
import { paramSpecs } from "../src/studio/paramSpecs.js";

// A DOM just big enough for h() and the card. Node has no document.
class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.style = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.value = "";
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  fire(type, extra = {}) {
    const e = { target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of this.listeners[type] || []) fn(e);
    return e;
  }
}

const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");

const RIGS = Object.entries(ACTION_REGISTRY).map(([id, e]) => ({ id, category: e.category }));
const LUKSO_RIG = "LUKSO_NETWORK"; // main badge plus three other badges
const PLAIN_RIG = Object.keys(ACTION_REGISTRY).find((id) => !paramSpecs(id).fields.some((f) => f.kind === "text" || f.kind === "texts"));

const all = (el) => [el, ...el.children.flatMap((c) => (c instanceof FakeEl ? all(c) : []))];
const inputs = (el) => all(el).filter((x) => x.tag === "input");

// A tap lands on `target`; `own` says whether it hit something that has its own tap handler.
const tapOn = (viewport, own = false) => {
  const target = new FakeEl("canvas");
  target.closest = () => (own ? new FakeEl("div") : null);
  viewport.fire("pointerdown", { target });
  viewport.fire("click", { target });
};

describe("tap the preview to quick-edit a cue", () => {
  const realDoc = globalThis.document;
  beforeEach(() => { globalThis.document = { createElement: (t) => new FakeEl(t) }; });
  afterEach(() => { globalThis.document = realDoc; });

  function setup(over = {}) {
    const overlay = new FakeEl("div");
    const viewport = new FakeEl("div");
    const s = {
      cues: [
        { index: 0, action: PLAIN_RIG, params: {}, start: 0, end: 5 },
        { index: 1, action: LUKSO_RIG, params: { label: "MY NETWORK", labels: ["ONE", "", "THREE"] }, start: 5, end: 10 },
      ],
      at: 1, playing: false, busy: false, blocked: false,
      paused: 0, noCue: 0, mores: [], cueEdits: [], paramEdits: [],
      cueResult: true, paramResult: true,
    };
    const q = createQuickEdit({
      overlay,
      viewport,
      actions: RIGS,
      getTarget: (i) => {
        const cue = i === undefined ? s.cues[s.at] : s.cues[i];
        return cue ?? null;
      },
      isPlaying: () => s.playing,
      isBusy: () => s.busy,
      isBlocked: () => s.blocked,
      pause: () => { s.paused++; s.playing = false; },
      onCue: (i, f, v) => { s.cueEdits.push([i, f, v]); return s.cueResult; },
      onParam: (i, k, v) => { s.paramEdits.push([i, k, v]); return s.paramResult; },
      onMore: (i) => s.mores.push(i),
      onNoCue: () => { s.noCue++; },
      ...over,
    });
    return { q, overlay, viewport, s, e: q.els };
  }

  it("a wide sheet gets a full page card with the title and caption too", () => {
    const body = new FakeEl("body");
    const doc = { body, addEventListener() {}, removeEventListener() {} };
    const titles = [];
    const t = setup({ isFullPage: () => true, getTitle: () => "My clip", onTitle: (v) => { titles.push(v); return true; } });
    t.viewport.ownerDocument = doc;
    t.s.cues[1].caption = "Hello there";
    t.q.open();
    expect(body.children).toContain(t.e.card);
    expect(t.e.card.attrs["data-full"]).toBe("true");
    expect([t.e.titleRow.hidden, t.e.captionRow.hidden]).toEqual([false, false]);
    expect([t.e.nameInput.value, t.e.captionArea.value]).toEqual(["My clip", "Hello there"]);
    t.e.nameInput.value = "New name";
    t.e.nameInput.fire("change");
    t.e.captionArea.value = "New words";
    t.e.captionArea.fire("change");
    expect(titles).toEqual(["New name"]);
    expect(t.s.cueEdits).toEqual([[1, "caption", "New words"]]);
    t.q.close();
    expect(t.e.card.attrs["data-full"]).toBe("false");
    expect(t.overlay.children.at(-1)).toBe(t.e.card);
  });

  it("a vertical sheet keeps the small card, without title or caption", () => {
    const t = setup();
    t.q.open();
    expect([t.e.titleRow.hidden, t.e.captionRow.hidden]).toEqual([true, true]);
    expect(t.e.card.attrs["data-full"]).toBe("false");
  });

  it("lists every rig in the picker, grouped like the panel", () => {
    const { e } = setup();
    const groups = e.rig.children;
    expect(groups.length).toBeGreaterThan(1);
    expect(groups[0].attrs.label).toBeTruthy();
    expect(groups.flatMap((g) => g.children).length).toBe(RIGS.length);
    expect(groups.some((g) => g.attrs.label === "LUKSO")).toBe(true);
  });

  it("opens on a tap, pauses first, and shows the cue's rig, times and badge texts", () => {
    const { q, viewport, s, e, overlay } = setup();
    s.playing = true;
    tapOn(viewport);
    expect(s.paused).toBe(1);
    expect(q.isOpen()).toBe(true);
    expect(e.card.hidden).toBe(false);
    expect(overlay.attrs["data-quick"]).toBe("true");
    expect(e.title.textContent).toBe("Cue 2 \u00b7 5.0s to 10.0s");
    expect(e.rig.value).toBe(LUKSO_RIG);
    const boxes = inputs(e.fields);
    expect(boxes.length).toBe(4); // main badge plus three others
    expect(boxes[0].value).toBe("MY NETWORK");
    expect(boxes[0].attrs.placeholder).toBe(paramSpecs(LUKSO_RIG).fields[0].default);
    expect(boxes.slice(1).map((b) => b.value)).toEqual(["ONE", "", "THREE"]);
  });

  it("shows no text fields for a rig that has no badge texts", () => {
    const { viewport, s, e } = setup();
    s.at = 0;
    tapOn(viewport);
    expect(e.rig.value).toBe(PLAIN_RIG);
    expect(inputs(e.fields).length).toBe(0);
    expect(e.card.hidden).toBe(false);
  });

  it("says so, and opens nothing, when the playhead is in a gap", () => {
    const { q, viewport, s, e } = setup();
    s.at = 5; // no such cue
    tapOn(viewport);
    expect(q.isOpen()).toBe(false);
    expect(s.noCue).toBe(1);
    expect(e.card.hidden).toBe(true);
  });

  it("leaves taps that belong to the caption box, its hint, its editor or the card alone", () => {
    const { q, viewport } = setup();
    tapOn(viewport, true);
    expect(q.isOpen()).toBe(false);
  });

  it("does not open from the tap that only leaves the caption editor", () => {
    const { q, viewport, s } = setup();
    s.blocked = true;
    tapOn(viewport);
    expect(q.isOpen()).toBe(false);
    s.blocked = false;
    tapOn(viewport); // the next tap works again
    expect(q.isOpen()).toBe(true);
  });

  it("ignores taps while an export runs", () => {
    const { q, viewport, s } = setup();
    s.busy = true;
    tapOn(viewport);
    expect(q.isOpen()).toBe(false);
    expect(s.paused).toBe(0);
  });

  it("closes on a second tap on the preview, on Done and on Escape", () => {
    const a = setup();
    tapOn(a.viewport); tapOn(a.viewport);
    expect(a.q.isOpen()).toBe(false);
    expect(a.overlay.attrs["data-quick"]).toBe("false");

    const b = setup();
    tapOn(b.viewport); b.e.doneBtn.fire("click");
    expect(b.q.isOpen()).toBe(false);
    expect(b.e.card.hidden).toBe(true);

    const c = setup();
    tapOn(c.viewport);
    const ev = c.e.card.fire("keydown", { key: "Escape" });
    expect(ev.defaultPrevented).toBe(true);
    expect(c.q.isOpen()).toBe(false);
  });

  it("writes the main badge text for this cue through onParam", () => {
    const { viewport, s, e } = setup();
    tapOn(viewport);
    const main = inputs(e.fields)[0];
    main.value = "NEW TEXT";
    main.fire("change");
    expect(s.paramEdits).toEqual([[1, "label", "NEW TEXT"]]);
    expect(e.error.hidden).toBe(true);
  });

  it("writes all the other badge texts together, in order", () => {
    const { viewport, s, e } = setup();
    tapOn(viewport);
    const other = inputs(e.fields)[2];
    other.value = "TWO";
    other.fire("change");
    expect(s.paramEdits).toEqual([[1, "labels", ["ONE", "TWO", "THREE"]]]);
  });

  it("shows why a badge edit was refused and keeps the card open", () => {
    const { q, viewport, s, e } = setup();
    s.paramResult = "A badge can be at most 40 characters.";
    tapOn(viewport);
    const main = inputs(e.fields)[0];
    main.value = "X";
    main.fire("change");
    expect(q.isOpen()).toBe(true);
    expect(e.error.hidden).toBe(false);
    expect(e.error.textContent).toBe("A badge can be at most 40 characters.");
    s.paramResult = true;
    main.fire("change");
    expect(e.error.hidden).toBe(true);
  });

  it("changes the rig through onCue, and puts the picker back when it is refused", () => {
    const { viewport, s, e } = setup();
    tapOn(viewport);
    e.rig.value = PLAIN_RIG;
    e.rig.fire("change");
    expect(s.cueEdits).toEqual([[1, "action", PLAIN_RIG]]);
    expect(e.error.hidden).toBe(true);

    s.cueResult = "Choose one of the listed rigs.";
    e.rig.value = "NOPE";
    e.rig.fire("change");
    expect(e.rig.value).toBe(s.cues[1].action);
    expect(e.error.textContent).toBe("Choose one of the listed rigs.");
  });

  it("rebuilds the fields when the cue's rig changes, and follows edited text", () => {
    const { q, viewport, s, e } = setup();
    tapOn(viewport);
    expect(inputs(e.fields).length).toBe(4);
    s.cues[1] = { ...s.cues[1], action: PLAIN_RIG, params: {} };
    q.refresh();
    expect(e.rig.value).toBe(PLAIN_RIG);
    expect(inputs(e.fields).length).toBe(0);
    s.cues[1] = { ...s.cues[1], action: LUKSO_RIG, params: { label: "BACK" } };
    q.refresh();
    expect(inputs(e.fields)[0].value).toBe("BACK");
  });

  it("does not overwrite the field that is being typed in", () => {
    const { q, viewport, s, e } = setup();
    tapOn(viewport);
    const main = inputs(e.fields)[0];
    main.ownerDocument = { activeElement: main };
    main.value = "half typed";
    s.cues[1] = { ...s.cues[1], params: { label: "SOMETHING ELSE" } };
    q.refresh();
    expect(main.value).toBe("half typed");
  });

  it("steps aside when playback starts, an export starts, or the cue is gone", () => {
    const a = setup();
    tapOn(a.viewport); a.s.playing = true; a.q.refresh();
    expect(a.q.isOpen()).toBe(false);

    const b = setup();
    tapOn(b.viewport); b.s.busy = true; b.q.refresh();
    expect(b.q.isOpen()).toBe(false);

    const c = setup();
    tapOn(c.viewport); c.s.cues.length = 1; c.q.refresh();
    expect(c.q.isOpen()).toBe(false);
    expect(c.overlay.attrs["data-quick"]).toBe("false");
  });

  it("Escape closes the card from anywhere on the page, and the page listener goes away on close", () => {
    const { q, viewport } = setup();
    const added = [];
    const removed = [];
    viewport.ownerDocument = { addEventListener: (t, f) => added.push([t, f]), removeEventListener: (t, f) => removed.push([t, f]) };
    tapOn(viewport);
    expect(added.length).toBe(1);
    expect(added[0][0]).toBe("keydown");
    added[0][1]({ key: "a" });
    expect(q.isOpen()).toBe(true); // other keys do nothing
    added[0][1]({ key: "Escape", preventDefault() {} });
    expect(q.isOpen()).toBe(false);
    expect(removed.length).toBe(1);
    expect(removed[0][1]).toBe(added[0][1]); // the same function that was added
  });

  describe("the hint that the preview is tappable", () => {
    const hinted = (extra = {}) => {
      const seen = { value: false, marked: 0 };
      const r = setup({ isHintSeen: () => seen.value, onSeen: () => { seen.marked++; seen.value = true; }, ...extra });
      r.seen = seen;
      r.q.refresh();
      return r;
    };

    it("shows while paused with a cue under the playhead and the hint not yet used", () => {
      const { e } = hinted();
      expect(e.hint.hidden).toBe(false);
      expect(e.hint.textContent).toBe("Tap the preview to edit");
    });

    it("stays hidden once it has been used", () => {
      const used = setup({ isHintSeen: () => true });
      used.q.refresh();
      expect(used.e.hint.hidden).toBe(true);
    });

    it("hides while playing, during an export, while the caption box is open and in a gap, and comes back", () => {
      const { q, e, s } = hinted();
      s.playing = true; q.refresh();
      expect(e.hint.hidden).toBe(true);
      s.playing = false; q.refresh();
      expect(e.hint.hidden).toBe(false);
      s.busy = true; q.refresh();
      expect(e.hint.hidden).toBe(true);
      s.busy = false; s.blocked = true; q.refresh();
      expect(e.hint.hidden).toBe(true);
      s.blocked = false; s.at = 5; q.refresh();
      expect(e.hint.hidden).toBe(true);
      s.at = 1; q.refresh();
      expect(e.hint.hidden).toBe(false);
    });

    it("opening the card counts as using it: the hint goes and the page is told once", () => {
      const { q, e, viewport, seen } = hinted();
      tapOn(viewport);
      expect(seen.marked).toBe(1);
      expect(e.hint.hidden).toBe(true);
      q.close();
      expect(e.hint.hidden).toBe(true); // used, so it does not come back
    });

    it("a tap tried in a gap does not use it up", () => {
      const { viewport, s, seen } = hinted();
      s.at = 5;
      tapOn(viewport);
      expect(seen.marked).toBe(0);
    });

    it("lets taps through to the preview and is hidden under the caption editor and the card", () => {
      expect(css).toMatch(/\.quick-hint\s*\{[^}]*pointer-events:\s*none/);
      expect(css).toMatch(/\[data-editing="true"\]\s*\.quick-hint/);
      expect(css).toMatch(/\[data-quick="true"\]\s*\.quick-hint/);
      expect(css).toMatch(/\[data-title-editing="true"\]\s*\.quick-hint/);
    });
  });

  it("More settings closes the card and hands over this cue's index", () => {
    const { q, viewport, s, e } = setup();
    tapOn(viewport);
    e.moreBtn.fire("click");
    expect(q.isOpen()).toBe(false);
    expect(s.mores).toEqual([1]);
  });

  it("writes to the cue it opened on, even if the playhead has moved", () => {
    const { viewport, s, e } = setup();
    tapOn(viewport);
    s.at = 0;
    const main = inputs(e.fields)[0];
    main.value = "STAYS ON CUE 2";
    main.fire("change");
    expect(s.paramEdits[0][0]).toBe(1);
  });
});
