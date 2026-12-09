import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { categoryLabel, groupRigs, matchesRig, rigLabel } from "../src/studio/rigFilter.js";
import { createRigPicker } from "../src/ui/rig-picker.js";
import { ACTION_REGISTRY } from "../src/studio/actions.js";

const A = [
  { id: "PORTAL_TUNNEL", category: "motion", summary: "A tunnel of rings you fly through." },
  { id: "LUKSO_NETWORK", category: "lukso", summary: "Network core with a ring and three satellite concept badges." },
  { id: "VINYL_RECORD", category: "music", summary: "A spinning record." },
  { id: "DATA_MATRIX", category: "motion", summary: "Falling data columns." },
];

describe("rigLabel and categoryLabel", () => {
  it("makes names readable", () => {
    expect(rigLabel("LUKSO_NETWORK")).toBe("lukso network");
    expect(categoryLabel("lukso")).toBe("LUKSO");
    expect(categoryLabel("motion")).toBe("Motion");
    expect(categoryLabel("music")).toBe("Music");
    expect(categoryLabel("weird")).toBe("Weird");
    expect(categoryLabel("")).toBe("Other");
  });
});

describe("groupRigs", () => {
  it("groups by category in first-seen order and keeps each group's order", () => {
    const g = groupRigs(A);
    expect(g.map((x) => x.key)).toEqual(["motion", "lukso", "music"]);
    expect(g[0].items.map((a) => a.id)).toEqual(["PORTAL_TUNNEL", "DATA_MATRIX"]);
    expect(g[0].label).toBe("Motion");
  });
  it("puts a rig with no category under Other", () => {
    expect(groupRigs([{ id: "X_Y" }])[0]).toMatchObject({ key: "other", label: "Other" });
  });
  it("covers every real rig exactly once", () => {
    const acts = Object.entries(ACTION_REGISTRY).map(([id, e]) => ({ id, category: e.category, summary: e.summary }));
    const g = groupRigs(acts);
    expect(g.flatMap((x) => x.items)).toHaveLength(acts.length);
  });
});

describe("matchesRig", () => {
  const find = (q) => A.filter((a) => matchesRig(a, q)).map((a) => a.id);
  it("an empty search matches everything", () => {
    expect(find("")).toHaveLength(4);
    expect(find("   ")).toHaveLength(4);
    expect(find(undefined)).toHaveLength(4);
  });
  it("matches the name, with or without the underscore", () => {
    expect(find("vinyl")).toEqual(["VINYL_RECORD"]);
    expect(find("lukso network")).toEqual(["LUKSO_NETWORK"]);
    expect(find("LUKSO_NETWORK")).toEqual(["LUKSO_NETWORK"]);
  });
  it("matches the description and the category", () => {
    expect(find("satellite")).toEqual(["LUKSO_NETWORK"]);
    expect(find("music")).toEqual(["VINYL_RECORD"]);
    expect(find("motion")).toEqual(["PORTAL_TUNNEL", "DATA_MATRIX"]);
  });
  it("every typed word has to match, in any order", () => {
    expect(find("ring tunnel")).toEqual(["PORTAL_TUNNEL"]);
    expect(find("ring banana")).toEqual([]);
  });
  it("is not case sensitive", () => {
    expect(find("VINYL")).toEqual(["VINYL_RECORD"]);
  });
});

// A small DOM that supports what the picker uses.
class FakeEl {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.textContent = ""; this.className = ""; this.hidden = false; this.value = ""; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  append(...k) { this.children.push(...k); }
  fire(t) { for (const fn of this.listeners[t] || []) fn({ target: this }); }
  click() { this.fire("click"); }
  focus() { this.focused = true; }
}
const walk = (el, out = []) => { out.push(el); for (const c of el.children) if (c instanceof FakeEl) walk(c, out); return out; };

describe("createRigPicker", () => {
  const realDoc = globalThis.document;
  beforeEach(() => { globalThis.document = { createElement: (t) => new FakeEl(t) }; });
  afterEach(() => { globalThis.document = realDoc; });

  it("starts on the given rig, or the first one", () => {
    expect(createRigPicker({ actions: A }).value).toBe("PORTAL_TUNNEL");
    expect(createRigPicker({ actions: A, value: "VINYL_RECORD" }).value).toBe("VINYL_RECORD");
    expect(createRigPicker({ actions: A, value: "NOPE" }).value).toBe("PORTAL_TUNNEL");
  });
  it("shows every rig with its name and description, grouped", () => {
    const p = createRigPicker({ actions: A });
    const names = walk(p.el).filter((n) => n.className === "rig-name").map((n) => n.textContent);
    expect(names).toEqual(["portal tunnel", "data matrix", "lukso network", "vinyl record"]);
    const sums = walk(p.el).filter((n) => n.className === "rig-summary").map((n) => n.textContent);
    expect(sums[2]).toMatch(/satellite/);
    expect(walk(p.el).filter((n) => n.className === "rig-group-title").map((n) => n.textContent)).toEqual(["Motion", "LUKSO", "Music"]);
  });
  it("clicking a rig chooses it, marks it, and tells the page once", () => {
    const seen = [];
    const p = createRigPicker({ actions: A, onChange: (id) => seen.push(id) });
    p.els.rows.get("VINYL_RECORD").el.click();
    expect(p.value).toBe("VINYL_RECORD");
    expect(p.els.rows.get("VINYL_RECORD").el.attrs["aria-checked"]).toBe("true");
    expect(p.els.rows.get("VINYL_RECORD").el.className).toBe("rig-option selected");
    expect(p.els.rows.get("PORTAL_TUNNEL").el.attrs["aria-checked"]).toBe("false");
    p.els.rows.get("VINYL_RECORD").el.click(); // same one again
    expect(seen).toEqual(["VINYL_RECORD"]);
  });
  it("setValue from the page changes the choice without calling onChange", () => {
    const seen = [];
    const p = createRigPicker({ actions: A, onChange: (id) => seen.push(id) });
    expect(p.setValue("LUKSO_NETWORK")).toBe(true);
    expect(p.value).toBe("LUKSO_NETWORK");
    expect(seen).toEqual([]);
    expect(p.setValue("NOPE")).toBe(false);
    expect(p.value).toBe("LUKSO_NETWORK");
  });
  it("searching hides what does not match, and the headings with nothing left", () => {
    const p = createRigPicker({ actions: A });
    p.els.search.value = "vinyl";
    p.els.search.fire("input");
    const hiddenIds = [...p.els.rows].filter(([, r]) => r.el.hidden).map(([id]) => id);
    expect(hiddenIds.sort()).toEqual(["DATA_MATRIX", "LUKSO_NETWORK", "PORTAL_TUNNEL"]);
    expect(p.els.titles.map((t) => t.el.hidden)).toEqual([true, true, false]);
    expect(p.els.none.hidden).toBe(true);
  });
  it("no match shows the message", () => {
    const p = createRigPicker({ actions: A });
    p.els.search.value = "zzz";
    p.els.search.fire("input");
    expect(p.els.none.hidden).toBe(false);
    expect([...p.els.rows.values()].every((r) => r.el.hidden)).toBe(true);
  });
  it("the choice survives a search that hides it", () => {
    const p = createRigPicker({ actions: A, value: "VINYL_RECORD" });
    p.els.search.value = "tunnel";
    p.els.search.fire("input");
    expect(p.value).toBe("VINYL_RECORD");
  });
  it("reset clears the search and shows everything again", () => {
    const p = createRigPicker({ actions: A });
    p.els.search.value = "zzz";
    p.els.search.fire("input");
    p.reset();
    expect(p.els.search.value).toBe("");
    expect([...p.els.rows.values()].every((r) => !r.el.hidden)).toBe(true);
    expect(p.els.none.hidden).toBe(true);
    expect(p.els.titles.every((t) => !t.el.hidden)).toBe(true);
  });
  it("an empty list does not throw", () => {
    const p = createRigPicker({ actions: [] });
    expect(p.value).toBe(null);
  });
});

describe("the pages that use it", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  it("Add cue uses the picker and sends its choice", () => {
    const src = read("src/ui/cue-tools.js");
    expect(src).toMatch(/createRigPicker\(\{ actions \}\)/);
    expect(src).toMatch(/action: picker\.value/);
    expect(src).toMatch(/picker\.reset\(\)/);
    expect(src).not.toMatch(/<select|h\("select"/);
  });
  it("the Simple | Code switch is the first thing in the page, above the stage", () => {
    const html = read("index.html");
    const bar = html.indexOf('class="view-bar"');
    expect(bar).toBeGreaterThan(-1);
    expect(bar).toBeLessThan(html.indexOf('class="stage-column"'));
    expect(html.indexOf('id="mode-mount"')).toBeGreaterThan(bar);
    expect(html.indexOf('id="mode-mount"')).toBeLessThan(html.indexOf('class="stage-column"'));
  });
  it("the New button and its dialog are in the sheet bar code", () => {
    const src = read("src/ui/sheet-library.js");
    expect(src).toMatch(/btn\("New", \(\) => newDialog\.showModal\(\)/);
    expect(src).toMatch(/templateText\("blank-starter"\)/);
    expect(src).toMatch(/loadedNote\("New blank sheet\."/);
    expect(src).toMatch(/newDialog\.close\(\); openTemplates\(\)/);
  });
});
