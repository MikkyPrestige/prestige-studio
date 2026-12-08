import { describe, expect, it } from "vitest";
import { createLibrary, createMemoryStorage, parseImport, previewCues } from "../src/studio/library.js";
import { DEFAULT_CUE_SHEET } from "../src/studio/schema.js";

const TEXT = JSON.stringify(DEFAULT_CUE_SHEET, null, 2);
const mk = () => {
  let t = 1000, n = 0;
  const storage = createMemoryStorage();
  const lib = createLibrary(storage, { now: () => (t += 1000), makeId: () => `id${++n}` });
  return { lib, storage };
};
const rawOf = (storage, id) => JSON.parse(storage.getItem(`prestige-studio/sheet/${id}`));

describe("saving a sheet as a template", () => {
  it("a new sheet is not a template unless asked", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    expect(a.template).toBe(false);
    expect(lib.list().sheets[0].template).toBe(false);
    expect(lib.templates().templates).toEqual([]);
  });
  it("template: true lists it under Templates with its text and summary", () => {
    const { lib } = mk();
    const a = lib.save({ name: "Mine", text: TEXT, template: true });
    expect(a).toMatchObject({ ok: true, template: true });
    const t = lib.templates().templates;
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ id: a.id, name: "Mine", text: TEXT, cueCount: 4, duration: 12, errors: 0 });
    expect(lib.list().sheets[0].template).toBe(true);
    expect(lib.get(a.id).sheet.template).toBe(true);
  });
  it("templates are sorted by name, not by when they were saved", () => {
    const { lib } = mk();
    lib.save({ name: "zeta", text: TEXT, template: true });
    lib.save({ name: "Alpha", text: TEXT, template: true });
    lib.save({ name: "mid", text: TEXT, template: true });
    expect(lib.templates().templates.map((t) => t.name)).toEqual(["Alpha", "mid", "zeta"]);
  });
  it("saving over it without saying keeps it a template; saying false takes it off", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT, template: true });
    expect(lib.save({ id: a.id, name: "A", text: TEXT }).template).toBe(true);
    expect(lib.templates().templates).toHaveLength(1);
    expect(lib.save({ id: a.id, name: "A", text: TEXT, template: false }).template).toBe(false);
    expect(lib.templates().templates).toHaveLength(0);
  });
  it("a template flag that is not a real boolean is ignored on save", () => {
    const { lib } = mk();
    expect(lib.save({ name: "A", text: TEXT, template: "yes" }).template).toBe(false);
  });
  it("renaming keeps it a template", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT, template: true });
    lib.rename(a.id, "B");
    expect(lib.templates().templates.map((t) => t.name)).toEqual(["B"]);
  });
  it("a duplicate is a sheet to work on, not a second template", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT, template: true });
    const d = lib.duplicate(a.id);
    expect(lib.get(d.id).sheet.template).toBe(false);
    expect(lib.templates().templates).toHaveLength(1);
  });
  it("deleting the sheet removes the template", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT, template: true });
    lib.remove(a.id);
    expect(lib.templates().templates).toEqual([]);
  });
});

describe("setTemplate", () => {
  it("turns it on and off without touching the sheet's text, name or time", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    const before = lib.get(a.id).sheet;
    expect(lib.setTemplate(a.id, true)).toMatchObject({ ok: true, template: true });
    const on = lib.get(a.id).sheet;
    expect(on).toMatchObject({ name: before.name, text: before.text, updatedAt: before.updatedAt, template: true });
    expect(lib.setTemplate(a.id, false)).toMatchObject({ ok: true, template: false });
    expect(lib.get(a.id).sheet.template).toBe(false);
  });
  it("says so for a sheet that is gone", () => {
    const { lib } = mk();
    expect(lib.setTemplate("nope", true)).toMatchObject({ ok: false });
  });
  it("refuses a recovered copy", () => {
    const { lib } = mk();
    const r = lib.stashRecovered({ name: "x", text: TEXT });
    expect(lib.setTemplate(r.id, true)).toMatchObject({ ok: false });
    expect(lib.templates().templates).toEqual([]);
  });
  it("storage that fails gives an error, not an exception", () => {
    const { lib, storage } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    storage.setItem = () => { throw new Error("full"); };
    expect(lib.setTemplate(a.id, true).ok).toBe(false);
  });
});

describe("what is read back from storage", () => {
  it("a sheet saved before templates existed (no flag) reads as not a template", () => {
    const { lib, storage } = mk();
    storage.setItem("prestige-studio/sheet/old", JSON.stringify({ v: 1, id: "old", name: "Old", text: TEXT, createdAt: 1, updatedAt: 1 }));
    expect(lib.list().sheets[0].template).toBe(false);
    expect(lib.templates().templates).toEqual([]);
  });
  it("only template: true counts, and a recovered copy never does", () => {
    const { lib, storage } = mk();
    const base = { v: 1, text: TEXT, createdAt: 1, updatedAt: 1 };
    storage.setItem("prestige-studio/sheet/a", JSON.stringify({ ...base, id: "a", name: "A", template: "yes" }));
    storage.setItem("prestige-studio/sheet/b", JSON.stringify({ ...base, id: "b", name: "B", template: 1 }));
    storage.setItem("prestige-studio/sheet/c", JSON.stringify({ ...base, id: "c", name: "C", template: true, recovered: true }));
    storage.setItem("prestige-studio/sheet/d", JSON.stringify({ ...base, id: "d", name: "D", template: true }));
    expect(lib.templates().templates.map((t) => t.name)).toEqual(["D"]);
    // The recovered copy does not show as a template anywhere else either.
    expect(lib.get("c").sheet.template).toBe(false);
    expect(lib.list().sheets.find((x) => x.id === "c").template).toBe(false);
  });
  it("the flag is written only when set, so other records stay as they were", () => {
    const { lib, storage } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    const b = lib.save({ name: "B", text: TEXT, template: true });
    expect("template" in rawOf(storage, a.id)).toBe(false);
    expect(rawOf(storage, b.id).template).toBe(true);
  });
  it("a storage that cannot be read gives ok:false with a message", () => {
    const { lib, storage } = mk();
    Object.defineProperty(storage, "length", { get() { throw new Error("blocked"); } });
    expect(lib.templates()).toMatchObject({ ok: false, templates: [] });
  });
});

describe("export and import keep templates", () => {
  it("a template is marked in the file and comes back a template; a plain sheet has no mark", () => {
    const a = mk().lib;
    a.save({ name: "Plain", text: TEXT });
    a.save({ name: "Tpl", text: TEXT, template: true });
    const file = a.exportFile();
    const body = JSON.parse(file.text);
    expect(body.sheets.find((s) => s.name === "Plain")).not.toHaveProperty("template");
    expect(body.sheets.find((s) => s.name === "Tpl").template).toBe(true);

    const b = mk().lib;
    expect(b.importFile(file.text).ok).toBe(true);
    expect(b.templates().templates.map((t) => t.name)).toEqual(["Tpl"]);
    expect(b.list().sheets).toHaveLength(2);
  });
  it("a single exported template keeps its mark too", () => {
    const a = mk().lib;
    const t = a.save({ name: "Tpl", text: TEXT, template: true });
    const b = mk().lib;
    b.importFile(a.exportFile(t.id).text);
    expect(b.templates().templates).toHaveLength(1);
  });
  it("a bare cue sheet is not a template", () => {
    const r = parseImport(TEXT, { fileName: "x.json" });
    expect(r.sheets[0].template).toBe(false);
    const { lib } = mk();
    lib.importFile(TEXT, { fileName: "x.json" });
    expect(lib.templates().templates).toEqual([]);
  });
  it("only template: true in a file counts", () => {
    const file = JSON.stringify({ format: "prestige-studio", version: 1, sheets: [
      { name: "A", template: "true", sheet: DEFAULT_CUE_SHEET },
      { name: "B", template: true, sheet: DEFAULT_CUE_SHEET },
    ] });
    const { lib } = mk();
    lib.importFile(file);
    expect(lib.templates().templates.map((t) => t.name)).toEqual(["B"]);
  });
  it("a sheet saved as broken text keeps its mark in the file", () => {
    const { lib } = mk();
    const file = JSON.stringify({ format: "prestige-studio", version: 1, sheets: [{ name: "A", template: true, text: TEXT }] });
    lib.importFile(file);
    expect(lib.templates().templates).toHaveLength(1);
  });
});

describe("previewCues", () => {
  it("returns action and length for each good cue", () => {
    expect(previewCues(JSON.stringify({ cues: [
      { start: 0, end: 4, action: "A" },
      { start: 4, end: 6.5, action: "B" },
    ] }))).toEqual([{ action: "A", length: 4 }, { action: "B", length: 2.5 }]);
  });
  it("leaves out cues that cannot be drawn, and never throws", () => {
    const text = JSON.stringify({ cues: [
      null, 5, { start: 0, end: 4 }, { start: 4, end: 4, action: "zero" },
      { start: 5, end: 2, action: "backwards" }, { start: "a", end: 2, action: "nan" },
      { start: 0, end: 1, action: "ok" },
    ] });
    expect(previewCues(text)).toEqual([{ action: "ok", length: 1 }]);
    expect(previewCues("{not json")).toEqual([]);
    expect(previewCues('{"cues": 5}')).toEqual([]);
    expect(previewCues("[]")).toEqual([]);
    expect(previewCues(undefined)).toEqual([]);
  });
  it("stops at the limit", () => {
    const cues = Array.from({ length: 100 }, (_, i) => ({ start: i, end: i + 1, action: "A" }));
    expect(previewCues(JSON.stringify({ cues }))).toHaveLength(40);
    expect(previewCues(JSON.stringify({ cues }), 5)).toHaveLength(5);
  });
});
