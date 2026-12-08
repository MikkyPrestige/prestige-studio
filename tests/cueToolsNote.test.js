import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClassFlash, createInlineNote } from "../src/ui/inline-note.js";
import { createCueTools } from "../src/ui/cue-tools.js";

// Fake timers by hand: the helpers take the timer functions as arguments.
function fakeTimers() {
  let id = 0;
  const live = new Map();
  return {
    setTimer: (fn, ms) => { live.set(++id, { fn, ms }); return id; },
    clearTimer: (i) => { live.delete(i); },
    count: () => live.size,
    fireAll: () => { for (const [i, t] of [...live]) { live.delete(i); t.fn(); } },
    lastMs: () => [...live.values()].at(-1)?.ms,
  };
}

describe("createInlineNote", () => {
  it("shows the message, then hides and empties itself after the delay", () => {
    const t = fakeTimers();
    const el = { textContent: "", hidden: true };
    const note = createInlineNote(el, { ms: 5000, ...t });
    note.show("No room here.");
    expect(el).toMatchObject({ textContent: "No room here.", hidden: false });
    expect(t.lastMs()).toBe(5000);
    t.fireAll();
    expect(el).toMatchObject({ textContent: "", hidden: true });
  });
  it("a new message replaces the old one and restarts the timer (only one timer is live)", () => {
    const t = fakeTimers();
    const el = { textContent: "", hidden: true };
    const note = createInlineNote(el, t);
    note.show("first");
    note.show("second");
    expect(el.textContent).toBe("second");
    expect(t.count()).toBe(1);
  });
  it("clear hides at once and leaves no timer behind", () => {
    const t = fakeTimers();
    const el = { textContent: "", hidden: true };
    const note = createInlineNote(el, t);
    note.show("x");
    note.clear();
    expect(el).toMatchObject({ textContent: "", hidden: true });
    expect(t.count()).toBe(0);
  });
});

describe("createClassFlash", () => {
  const fakeEl = () => {
    const log = [];
    const classes = new Set();
    return {
      log,
      classes,
      classList: {
        add: (c) => { classes.add(c); log.push(`add ${c}`); },
        remove: (c) => { classes.delete(c); log.push(`remove ${c}`); },
      },
      get offsetWidth() { log.push("reflow"); return 0; },
    };
  };
  it("restarts the animation: remove, reflow, then add, in that order", () => {
    const el = fakeEl();
    const flash = createClassFlash(el, "flash", fakeTimers());
    flash();
    expect(el.log).toEqual(["remove flash", "reflow", "add flash"]);
    expect(el.classes.has("flash")).toBe(true);
  });
  it("takes the class off when the time is up, and a second flash resets the clock", () => {
    const t = fakeTimers();
    const el = fakeEl();
    const flash = createClassFlash(el, "flash", { ms: 1300, ...t });
    flash();
    flash();
    expect(t.count()).toBe(1);
    expect(t.lastMs()).toBe(1300);
    t.fireAll();
    expect(el.classes.has("flash")).toBe(false);
  });
});

// ---- the buttons: a refusal goes under the buttons and flashes, never to the status bar ----

class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.value = "";
  }
  setAttribute(k, v) { this.attrs[k] = v; if (k === "hidden") this.hidden = true; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  focus() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
  click() { for (const fn of this.listeners.click || []) fn({ target: this }); }
}
const find = (root, pred) => {
  if (pred(root)) return root;
  for (const c of root.children) { const f = c instanceof FakeEl && find(c, pred); if (f) return f; }
  return null;
};

describe("cue tools refusals", () => {
  const realDoc = globalThis.document;
  beforeEach(() => { globalThis.document = { createElement: (t) => new FakeEl(t), body: new FakeEl("body") }; });
  afterEach(() => { globalThis.document = realDoc; });

  const ACTIONS = [{ id: "LUKSO_NETWORK", category: "lukso", summary: "s" }];
  // Six cues that fill the clip, like the LUKSO templates.
  const full = Array.from({ length: 6 }, (_, i) => ({ start: i * 5, end: (i + 1) * 5, action: "LUKSO_NETWORK" }));
  function setup({ cues = full, time = 0, onChange = () => true } = {}) {
    const container = new FakeEl("div");
    const onBlocked = vi.fn();
    const tools = createCueTools({ container, actions: ACTIONS, getState: () => ({ cues, duration: 30, time }), onChange, onBlocked });
    const note = find(container, (n) => n.className === "cue-tools-note");
    return { tools, note, onBlocked, container };
  }

  it("Add cue with the playhead inside a cue: reason under the buttons, playhead flashes", () => {
    const { tools, note, onBlocked } = setup();
    expect(note.hidden).toBe(true);
    tools.addBtn.click();
    expect(note.hidden).toBe(false);
    expect(note.textContent).toMatch(/playhead is inside cue 1/);
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });
  it("the note is in the same container as the three buttons, after them", () => {
    const { container, tools, note } = setup();
    expect(container.children).toEqual([tools.addBtn, tools.splitBtn, tools.delBtn, note]);
  });
  it("the note is a live alert so a screen reader says it", () => {
    expect(setup().note.attrs.role).toBe("alert");
  });
  it("Split and Delete refusals show up the same way", () => {
    const one = [{ start: 0, end: 5, action: "LUKSO_NETWORK" }];
    const a = setup({ cues: one, time: 20 }); // gap, nothing to split
    a.tools.splitBtn.click();
    expect(a.note.hidden).toBe(false);
    expect(a.onBlocked).toHaveBeenCalledTimes(1);
    const b = setup({ cues: one, time: 2 }); // the last cue cannot be deleted
    b.tools.delBtn.click();
    expect(b.note.hidden).toBe(false);
    expect(b.onBlocked).toHaveBeenCalledTimes(1);
  });
  it("a refusal from onChange (a reason string) is shown the same way", () => {
    const { tools, note, onBlocked } = setup({ time: 2, onChange: () => "The editor text no longer matches." });
    tools.splitBtn.click();
    expect(note.textContent).toBe("The editor text no longer matches.");
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });
  it("a button that works clears an old note and does not flash", () => {
    let t = 0;
    const container = new FakeEl("div");
    const onBlocked = vi.fn();
    const tools = createCueTools({ container, actions: ACTIONS, getState: () => ({ cues: [{ start: 0, end: 5, action: "LUKSO_NETWORK" }], duration: 30, time: t }), onChange: () => true, onBlocked });
    const note = find(container, (n) => n.className === "cue-tools-note");
    t = 20;
    tools.splitBtn.click(); // gap: refused
    expect(note.hidden).toBe(false);
    t = 2;
    tools.splitBtn.click(); // inside the cue: works
    expect(note.hidden).toBe(true);
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });
  it("clearNote hides the note (used when the playhead moves)", () => {
    const { tools, note } = setup();
    tools.addBtn.click();
    tools.clearNote();
    expect(note.hidden).toBe(true);
  });
  it("Add cue with room opens the dialog and shows no note", () => {
    const cues = [{ start: 0, end: 4, action: "LUKSO_NETWORK" }];
    const { tools, note, onBlocked } = setup({ cues, time: 6 });
    tools.addBtn.click();
    expect(note.hidden).toBe(true);
    expect(onBlocked).not.toHaveBeenCalled();
  });
});
