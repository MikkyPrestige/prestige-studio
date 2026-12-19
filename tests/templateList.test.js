import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_TAB, GROUP_CHIPS, PAGE_SIZE, TABS, emptyNote, filterTemplates, moreLabel, pageOf, resolveGroup, resolveTab,
  searchWords, showMore,
} from "../src/studio/templateList.js";
import { TEMPLATES } from "../src/studio/templates.js";

const T = (name, description, group) => ({ name, description, group });
const ITEMS = [
  T("Gasless explained", "one key vs a profile, relayed transactions", "LUKSO"),
  T("Social recovery", "guardians bring a profile back", "LUKSO"),
  T("Track teaser", "short clip with the track title", "Music"),
  T("Hook · Proof · CTA", "a short pitch in three beats", "General"),
];

describe("tabs and chips", () => {
  it("two tabs, Built-in first, and anything unknown is Built-in", () => {
    expect(TABS).toEqual(["builtin", "yours"]);
    expect(DEFAULT_TAB).toBe("builtin");
    for (const bad of [undefined, null, "", "mine", 3, {}]) expect(resolveTab(bad)).toBe("builtin");
    expect(resolveTab("yours")).toBe("yours");
  });
  it("the chips are All, LUKSO, Music, General, and anything unknown is All", () => {
    expect(GROUP_CHIPS).toEqual(["All", "LUKSO", "Music", "General"]);
    for (const bad of [undefined, null, "", "Yours", "lukso", 3]) expect(resolveGroup(bad)).toBe("All");
    for (const g of GROUP_CHIPS) expect(resolveGroup(g)).toBe(g);
  });
  it("every built-in template belongs to one of the chips, so no card is out of reach of a filter", () => {
    for (const t of TEMPLATES) expect(GROUP_CHIPS.slice(1), t.id).toContain(t.group);
  });
});

describe("search words", () => {
  it("lower-case, split on any spaces, no empty words", () => {
    expect(searchWords("  Gasless   KEY ")).toEqual(["gasless", "key"]);
    expect(searchWords("")).toEqual([]);
    expect(searchWords(undefined)).toEqual([]);
    expect(searchWords(null)).toEqual([]);
  });
});

describe("filterTemplates", () => {
  const names = (list) => list.map((t) => t.name);
  it("with no chip and no search keeps everything, in order", () => {
    expect(names(filterTemplates(ITEMS))).toEqual(names(ITEMS));
    expect(names(filterTemplates(ITEMS, { group: "All", query: "   " }))).toEqual(names(ITEMS));
  });
  it("a chip keeps only that group", () => {
    expect(names(filterTemplates(ITEMS, { group: "LUKSO" }))).toEqual(["Gasless explained", "Social recovery"]);
    expect(names(filterTemplates(ITEMS, { group: "Music" }))).toEqual(["Track teaser"]);
    expect(names(filterTemplates(ITEMS, { group: "General" }))).toEqual(["Hook · Proof · CTA"]);
  });
  it("search looks in the name and the description, in any letter case", () => {
    expect(names(filterTemplates(ITEMS, { query: "GASLESS" }))).toEqual(["Gasless explained"]);
    expect(names(filterTemplates(ITEMS, { query: "guardians" }))).toEqual(["Social recovery"]);
    expect(names(filterTemplates(ITEMS, { query: "short" }))).toEqual(["Track teaser", "Hook · Proof · CTA"]);
  });
  it("every word has to match, in any order, and a word may sit in the name or the description", () => {
    expect(names(filterTemplates(ITEMS, { query: "profile gasless" }))).toEqual(["Gasless explained"]);
    expect(names(filterTemplates(ITEMS, { query: "short track" }))).toEqual(["Track teaser"]);
    expect(filterTemplates(ITEMS, { query: "gasless guardians" })).toEqual([]);
  });
  it("chip and search work together", () => {
    expect(names(filterTemplates(ITEMS, { group: "LUKSO", query: "profile" }))).toEqual(["Gasless explained", "Social recovery"]);
    expect(filterTemplates(ITEMS, { group: "Music", query: "profile" })).toEqual([]);
  });
  it("a missing description does not break it, an unknown chip means All, and the input is not changed", () => {
    const copy = JSON.stringify(ITEMS);
    expect(filterTemplates([{ name: "Only a name" }], { query: "only" })).toHaveLength(1);
    expect(filterTemplates(ITEMS, { group: "Yours" })).toHaveLength(ITEMS.length);
    filterTemplates(ITEMS, { group: "LUKSO", query: "x" });
    expect(JSON.stringify(ITEMS)).toBe(copy);
  });
  it("finds every real built-in template by its own name", () => {
    for (const t of TEMPLATES) {
      const hit = filterTemplates(TEMPLATES, { query: t.name });
      expect(hit.map((x) => x.id), t.id).toContain(t.id);
    }
  });
});

describe("Show more", () => {
  it("six at a time", () => {
    expect(PAGE_SIZE).toBe(6);
    expect(pageOf(17, 6)).toEqual({ count: 6, remaining: 11 });
    expect(showMore(6, 17)).toBe(12);
    expect(pageOf(17, 12)).toEqual({ count: 12, remaining: 5 });
    expect(showMore(12, 17)).toBe(17);
    expect(pageOf(17, 17)).toEqual({ count: 17, remaining: 0 });
  });
  it("never shows more than there are, and a short list has nothing behind the button", () => {
    expect(pageOf(4, 6)).toEqual({ count: 4, remaining: 0 });
    expect(pageOf(0, 6)).toEqual({ count: 0, remaining: 0 });
    expect(showMore(6, 4)).toBe(4);
    expect(pageOf(6, 6)).toEqual({ count: 6, remaining: 0 });
    expect(pageOf(7, 6)).toEqual({ count: 6, remaining: 1 });
  });
  it("a smaller number than a page is treated as a page", () => {
    expect(pageOf(20, 0)).toEqual({ count: 6, remaining: 14 });
    expect(showMore(0, 20)).toBe(12);
  });
  it("the button says how many come next and how many are left", () => {
    expect(moreLabel(11)).toBe("Show more (6 of 11 left)");
    expect(moreLabel(5)).toBe("Show more (5 of 5 left)");
    expect(moreLabel(1)).toBe("Show more (1 of 1 left)");
  });
});

describe("the empty line", () => {
  it("says what was looked for", () => {
    expect(emptyNote({ query: "zzz" })).toBe("No template matches “zzz”.");
    expect(emptyNote({ query: "zzz", group: "LUKSO" })).toBe("No LUKSO template matches “zzz”.");
    expect(emptyNote({ group: "Music" })).toBe("No Music templates.");
    expect(emptyNote({})).toBe("No templates.");
    expect(emptyNote({ query: "  " , group: "All" })).toBe("No templates.");
  });
});

// The dialog needs a real DOM and was driven in a browser; these scans keep the pieces
// that make it work from being taken out by accident.
describe("the Templates dialog wiring", () => {
  const src = readFileSync(new URL("../src/ui/sheet-library.js", import.meta.url), "utf8");
  it("opens on the remembered tab with a fresh chip, search and card count", () => {
    expect(src).toMatch(/view\.tab = lib\.templatesTab\(\);\s*\n\s*view\.group = "All";\s*\n\s*view\.query = "";/);
    expect(src).toMatch(/searchBox\.value = "";/);
  });
  it("choosing a tab remembers it", () => {
    expect(src).toMatch(/lib\.setTemplatesTab\(view\.tab\)/);
  });
  it("a new chip or search goes back to the first six cards", () => {
    expect(src).toMatch(/view\.query = searchBox\.value; resetShown\(\)/);
    expect(src).toMatch(/view\.group = g; resetShown\(\)/);
  });
  it("the chips and the Hidden list belong to the Built-in tab, Add template to Yours", () => {
    expect(src).toMatch(/chipRow\.hidden = view\.tab !== "builtin"/);
    expect(src).toMatch(/hiddenBox\.replaceChildren\(\.\.\.out\.hiddenNodes\)/);
    expect(src).toMatch(/btn\("Add template", addTemplate/);
  });
  it("Hide and Show keep working, and still go through the library", () => {
    expect(src).toMatch(/btn\("Hide", \(\) => setHidden\(t\.id, true\)/);
    expect(src).toMatch(/btn\("Show", \(\) => setHidden\(t\.id, false\)/);
    expect(src).toMatch(/lib\.setTemplateHidden\(id, flag\)/);
  });
  it("the Built-in count leaves out hidden templates", () => {
    expect(src).toMatch(/TEMPLATES\.filter\(\(t\) => !hidden\.has\(t\.id\)\)\.length/);
  });
  it("Use template still replaces the editor through replaceEditor, on both tabs", () => {
    expect(src.match(/replaceEditor\((templateText\(t\.id\)|t\.text),/g)).toHaveLength(2);
  });
});
