import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_MODE, MODE_KEY, createModeSwitch, readMode, writeMode } from "../src/ui/mode.js";

class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.dataset = {};
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  click() { for (const fn of this.listeners.click || []) fn({ target: this }); }
}

const store = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
};
const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };

describe("readMode and writeMode", () => {
  it("defaults to simple", () => {
    expect(DEFAULT_MODE).toBe("simple");
    expect(readMode(store())).toBe("simple");
    expect(readMode(null)).toBe("simple");
  });
  it("reads a stored mode and ignores anything else", () => {
    expect(readMode(store({ [MODE_KEY]: "code" }))).toBe("code");
    expect(readMode(store({ [MODE_KEY]: "simple" }))).toBe("simple");
    expect(readMode(store({ [MODE_KEY]: "expert" }))).toBe("simple");
    expect(readMode(store({ [MODE_KEY]: "" }))).toBe("simple");
  });
  it("blocked storage does not throw", () => {
    expect(readMode(blocked)).toBe("simple");
    expect(writeMode(blocked, "code")).toBe(false);
    expect(writeMode(null, "code")).toBe(true); // nothing to write to is not an error
  });
  it("writes the mode", () => {
    const s = store();
    expect(writeMode(s, "code")).toBe(true);
    expect(s.data[MODE_KEY]).toBe("code");
  });
});

describe("createModeSwitch", () => {
  const realDoc = globalThis.document;
  beforeEach(() => { globalThis.document = { createElement: (t) => new FakeEl(t) }; });
  afterEach(() => { globalThis.document = realDoc; });

  function setup({ storage = store(), leave = () => true } = {}) {
    const app = new FakeEl("div");
    const mount = new FakeEl("div");
    const calls = { leave: 0, change: [] };
    const sw = createModeSwitch({
      app, mount, storage,
      leaveCode: () => { calls.leave++; return leave(); },
      onChange: (m) => calls.change.push(m),
    });
    return { sw, app, calls, storage, e: sw.els };
  }

  it("starts in Simple, marks the page and the pressed button", () => {
    const { sw, app, e } = setup();
    expect(sw.mode).toBe("simple");
    expect(app.dataset.mode).toBe("simple");
    expect(e.simpleBtn.attrs["aria-pressed"]).toBe("true");
    expect(e.codeBtn.attrs["aria-pressed"]).toBe("false");
    expect(e.note.hidden).toBe(true);
  });
  it("starts in the remembered mode, with no change call and no apply", () => {
    const { sw, app, calls } = setup({ storage: store({ [MODE_KEY]: "code" }) });
    expect(sw.mode).toBe("code");
    expect(app.dataset.mode).toBe("code");
    expect(calls.change).toEqual([]);
    expect(calls.leave).toBe(0);
  });
  it("going to Code needs no apply, remembers it and says so", () => {
    const { sw, app, calls, storage, e } = setup();
    e.codeBtn.click();
    expect(sw.mode).toBe("code");
    expect(app.dataset.mode).toBe("code");
    expect(storage.data[MODE_KEY]).toBe("code");
    expect(calls.leave).toBe(0);
    expect(calls.change).toEqual(["code"]);
    expect(e.codeBtn.attrs["aria-pressed"]).toBe("true");
    expect(e.simpleBtn.attrs["aria-pressed"]).toBe("false");
  });
  it("going back to Simple applies the typed JSON first", () => {
    const { sw, calls, e } = setup({ storage: store({ [MODE_KEY]: "code" }) });
    e.simpleBtn.click();
    expect(calls.leave).toBe(1);
    expect(sw.mode).toBe("simple");
  });
  it("stays in Code, with a reason, when the JSON cannot be applied", () => {
    const { sw, app, calls, storage, e } = setup({ storage: store({ [MODE_KEY]: "code" }), leave: () => false });
    expect(sw.setMode("simple")).toBe(false);
    expect(sw.mode).toBe("code");
    expect(app.dataset.mode).toBe("code");
    expect(storage.data[MODE_KEY]).toBe("code");
    expect(e.note.hidden).toBe(false);
    expect(e.noteText.textContent).toMatch(/cannot be applied/);
    expect(e.noteBtn.hidden).toBe(true);
    expect(calls.change).toEqual([]);
  });
  it("only an exact true from leaveCode lets go of the JSON", () => {
    const { sw } = setup({ storage: store({ [MODE_KEY]: "code" }), leave: () => "yes" });
    expect(sw.setMode("simple")).toBe(false);
  });
  it("the failure note goes away once it works", () => {
    let ok = false;
    const { sw, e } = setup({ storage: store({ [MODE_KEY]: "code" }), leave: () => ok });
    sw.setMode("simple");
    expect(e.note.hidden).toBe(false);
    ok = true;
    sw.setMode("simple");
    expect(sw.mode).toBe("simple");
    expect(e.note.hidden).toBe(true);
  });
  it("an unknown mode does nothing", () => {
    const { sw } = setup();
    expect(sw.setMode("expert")).toBe(false);
    expect(sw.mode).toBe("simple");
  });
  it("works with blocked storage", () => {
    const { sw } = setup({ storage: blocked });
    expect(sw.mode).toBe("simple");
    expect(sw.setMode("code")).toBe(true);
    expect(sw.mode).toBe("code");
  });

  describe("sheet errors", () => {
    it("in Simple, errors show where to go, with a button that opens Code", () => {
      const { sw, e } = setup();
      sw.setErrors(2);
      expect(e.note.hidden).toBe(false);
      expect(e.noteText.textContent).toMatch(/Open Code view/);
      expect(e.noteBtn.hidden).toBe(false);
      e.noteBtn.click();
      expect(sw.mode).toBe("code");
      expect(e.note.hidden).toBe(true);
    });
    it("no errors, no note", () => {
      const { sw, e } = setup();
      sw.setErrors(1);
      sw.setErrors(0);
      expect(e.note.hidden).toBe(true);
    });
    it("in Code the errors are in front of you, so no note", () => {
      const { sw, e } = setup({ storage: store({ [MODE_KEY]: "code" }) });
      sw.setErrors(3);
      expect(e.note.hidden).toBe(true);
    });
    it("errors that were there before switching to Simple show up when you do", () => {
      let ok = true;
      const { sw, e } = setup({ storage: store({ [MODE_KEY]: "code" }), leave: () => ok });
      sw.setErrors(1);
      sw.setMode("simple");
      expect(e.note.hidden).toBe(false);
      expect(e.noteBtn.hidden).toBe(false);
    });
  });
});

// The page itself: the JSON box is hidden, never removed, so everything that reads it keeps working.
describe("the page", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  const html = read("index.html");
  const css = read("src/style.css");
  const main = read("src/main.js");
  it("starts in Simple", () => {
    expect(html).toMatch(/id="app"[^>]*data-mode="simple"/);
  });
  it("the JSON editor and the Apply button are still there, marked code-only", () => {
    expect(html).toMatch(/id="cue-editor"\s+class="cue-editor code-only"/);
    expect(html).toMatch(/class="editor-toolbar code-only"/);
    expect(html).toMatch(/id="btn-apply-cues"/);
  });
  it("the error list is not code-only (errors stay visible in Simple)", () => {
    expect(html).not.toMatch(/id="cue-problems"[^>]*code-only/);
  });
  it("CSS hides code-only parts in Simple only", () => {
    expect(css).toMatch(/\[data-mode="simple"\] \.code-only\s*\{\s*display: none;/);
    expect(css).not.toMatch(/\[data-mode="code"\] \.code-only/);
  });
  it("main.js applies typed JSON when leaving Code, and words errors plainly in Simple", () => {
    expect(main).toMatch(/leaveCode: \(\) => cueEditorEl\.value === appliedText \|\| applyCueEditor\(\)/);
    expect(main).toMatch(/modeSwitch\.mode === "simple" \? plainProblem : formatProblem/);
    expect(main).toMatch(/modeSwitch\.setErrors\(errors\.length\)/);
    expect(main).toMatch(/appliedText = cueEditorEl\.value/);
  });
});
