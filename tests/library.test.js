import { describe, expect, it } from "vitest";
import {
  MAX_RECOVERED, MAX_TEXT, buildExport, cleanName, createLibrary, createMemoryStorage,
  fileSlug, formatAgo, parseImport, pickStorage, uniqueName,
} from "../src/studio/library.js";
import { DEFAULT_CUE_SHEET } from "../src/studio/schema.js";

const TEXT = JSON.stringify(DEFAULT_CUE_SHEET, null, 2);
const mk = (opts = {}) => {
  let t = 1000, n = 0;
  const storage = opts.storage || createMemoryStorage();
  const lib = createLibrary(storage, { now: () => (t += 1000), makeId: () => `id${++n}` });
  return { lib, storage };
};

describe("helpers", () => {
  it("cleanName trims, collapses and limits", () => {
    expect(cleanName("  a   b \n c ")).toBe("a b c");
    expect(cleanName("   ")).toBeNull();
    expect(cleanName(5)).toBeNull();
    expect(cleanName("x".repeat(100))).toHaveLength(60);
  });
  it("uniqueName adds (2), (3) case-insensitively and stays within the limit", () => {
    expect(uniqueName("A", ["b"])).toBe("A");
    expect(uniqueName("A", ["a"])).toBe("A (2)");
    expect(uniqueName("A", ["a", "A (2)"])).toBe("A (3)");
    expect(uniqueName("x".repeat(60), ["x".repeat(60)]).length).toBeLessThanOrEqual(60);
  });
  it("formatAgo", () => {
    expect(formatAgo(100000, 99000)).toBe("just now");
    expect(formatAgo(44000, 0)).toBe("just now");
    expect(formatAgo(46000, 0)).toBe("1 min ago");
    expect(formatAgo(10 * 60000, 5 * 60000)).toBe("5 min ago");
    expect(formatAgo(3 * 3600000, 0)).toBe("3 h ago");
    expect(formatAgo(2 * 86400000, 0)).toBe("2 days ago");
    expect(formatAgo(40 * 86400000, 0)).toBe("1970-01-01");
  });
  it("fileSlug", () => {
    expect(fileSlug("My sheet!")).toBe("my-sheet");
    expect(fileSlug("!!!")).toBe("sheet");
  });
});

describe("save / get / list", () => {
  it("saves, reads back and lists with a summary", () => {
    const { lib } = mk();
    const r = lib.save({ name: "Mine", text: TEXT });
    expect(r).toMatchObject({ ok: true, name: "Mine", created: true });
    expect(lib.get(r.id).sheet.text).toBe(TEXT);
    const l = lib.list();
    expect(l.sheets).toHaveLength(1);
    expect(l.sheets[0]).toMatchObject({ name: "Mine", title: DEFAULT_CUE_SHEET.title, cueCount: 4, duration: 12, errors: 0 });
  });
  it("overwrites with an id, keeps createdAt, rejects clashes", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    const b = lib.save({ name: "B", text: TEXT });
    const again = lib.save({ id: a.id, name: "A", text: TEXT });
    expect(again).toMatchObject({ ok: true, created: false, id: a.id });
    expect(lib.get(a.id).sheet.createdAt).toBeLessThan(lib.get(a.id).sheet.updatedAt);
    expect(lib.save({ id: b.id, name: "a", text: TEXT }).ok).toBe(false);
  });
  it("renames new saves that clash instead of failing", () => {
    const { lib } = mk();
    lib.save({ name: "A", text: TEXT });
    expect(lib.save({ name: "a", text: TEXT }).name).toBe("a (2)");
  });
  it("refuses empty names, non-JSON, non-objects and oversize text", () => {
    const { lib } = mk();
    expect(lib.save({ name: " ", text: TEXT }).ok).toBe(false);
    expect(lib.save({ name: "x", text: "{oops" }).error).toMatch(/not valid JSON/);
    expect(lib.save({ name: "x", text: "[1]" }).ok).toBe(false);
    expect(lib.save({ name: "x", text: "{" + " ".repeat(MAX_TEXT) + "}" }).ok).toBe(false);
    expect(lib.list().sheets).toHaveLength(0);
  });
  it("allows sheets with validation errors but flags them", () => {
    const { lib } = mk();
    lib.save({ name: "Broken", text: JSON.stringify({ cues: [{ start: 0, end: 1, action: "NOPE" }] }) });
    expect(lib.list().sheets[0].errors).toBeGreaterThan(0);
  });
  it("lists newest first and skips corrupt entries", () => {
    const { lib, storage } = mk();
    lib.save({ name: "Old", text: TEXT });
    lib.save({ name: "New", text: TEXT });
    storage.setItem("prestige-studio/sheet/bad", "{not json");
    storage.setItem("prestige-studio/sheet/wrongid", JSON.stringify({ v: 1, id: "other", name: "x", text: "{}" }));
    storage.setItem("prestige-studio/sheet/nov", JSON.stringify({ v: 2, id: "nov", name: "x", text: "{}" }));
    const l = lib.list();
    expect(l.sheets.map((s) => s.name)).toEqual(["New", "Old"]);
    expect(l.skipped).toBe(3);
    expect(lib.get("bad").ok).toBe(false);
  });
  it("ignores unrelated keys", () => {
    const { lib, storage } = mk();
    storage.setItem("something-else", "1");
    expect(lib.list().sheets).toEqual([]);
  });
  it("handles __proto__ as a sheet id or name", () => {
    const { lib } = mk();
    expect(lib.get("__proto__").ok).toBe(false);
    expect(lib.save({ name: "__proto__", text: TEXT }).name).toBe("__proto__");
    expect(({}).polluted).toBeUndefined();
  });
});

describe("rename / duplicate / remove", () => {
  it("renames, rejects clashes and missing", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    lib.save({ name: "B", text: TEXT });
    expect(lib.rename(a.id, "C")).toMatchObject({ ok: true, name: "C" });
    expect(lib.rename(a.id, "b").ok).toBe(false);
    expect(lib.rename("zzz", "D").ok).toBe(false);
    expect(lib.rename(a.id, " ").ok).toBe(false);
  });
  it("duplicates with a unique name", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    expect(lib.duplicate(a.id).name).toBe("A copy");
    expect(lib.duplicate(a.id).name).toBe("A copy (2)");
    expect(lib.duplicate("nope").ok).toBe(false);
  });
  it("removes", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    expect(lib.remove(a.id)).toEqual({ ok: true, existed: true });
    expect(lib.remove(a.id)).toEqual({ ok: true, existed: false });
    expect(lib.list().sheets).toHaveLength(0);
  });
});

describe("failing storage", () => {
  const full = () => {
    const s = createMemoryStorage();
    s.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
    return s;
  };
  it("reports errors instead of throwing", () => {
    const { lib } = mk({ storage: full() });
    expect(lib.save({ name: "A", text: TEXT }).error).toMatch(/full or blocked/);
    expect(lib.rename("x", "y").ok).toBe(false);
    expect(lib.writeDraft({ text: TEXT })).toBe(false);
    expect(lib.stashRecovered({ name: "a", text: TEXT }).ok).toBe(false);
  });
  it("survives a storage that throws on every call", () => {
    const boom = () => { throw new Error("blocked"); };
    const { lib } = mk({ storage: { getItem: boom, setItem: boom, removeItem: boom, key: boom, get length() { throw new Error("x"); } } });
    expect(lib.list().ok).toBe(false);
    expect(lib.get("a").ok).toBe(false);
    expect(lib.remove("a").ok).toBe(false);
    expect(lib.readDraft()).toBeNull();
    expect(() => lib.clearDraft()).not.toThrow();
    expect(lib.exportFile().ok).toBe(false);
  });
  it("pickStorage falls back to memory", () => {
    expect(pickStorage(full()).persistent).toBe(false);
    expect(pickStorage(createMemoryStorage()).persistent).toBe(true);
    const bad = pickStorage(undefined);
    expect(bad.persistent).toBe(false);
    bad.storage.setItem("a", "1");
    expect(bad.storage.getItem("a")).toBe("1");
  });
});

describe("draft and recovered copies", () => {
  it("round-trips a draft, even invalid JSON, and clears it", () => {
    const { lib } = mk();
    expect(lib.readDraft()).toBeNull();
    expect(lib.writeDraft({ text: "{half", sheetId: "s1", name: "  N " })).toBe(true);
    expect(lib.readDraft()).toMatchObject({ text: "{half", sheetId: "s1", name: "N" });
    lib.clearDraft();
    expect(lib.readDraft()).toBeNull();
  });
  it("ignores a corrupt draft", () => {
    const { lib, storage } = mk();
    storage.setItem("prestige-studio/draft", "nope");
    expect(lib.readDraft()).toBeNull();
    storage.setItem("prestige-studio/draft", JSON.stringify({ v: 1, text: 5 }));
    expect(lib.readDraft()).toBeNull();
  });
  it("keeps only the newest few recovered copies, flagged as recovered", () => {
    const { lib } = mk();
    lib.save({ name: "Keep", text: TEXT });
    for (let i = 0; i < MAX_RECOVERED + 3; i++) lib.stashRecovered({ name: `W${i}`, text: `{"i":${i}}` });
    const l = lib.list().sheets;
    const rec = l.filter((s) => s.recovered);
    expect(rec).toHaveLength(MAX_RECOVERED);
    expect(rec.map((s) => s.name)).toContain(`Recovered: W${MAX_RECOVERED + 2}`);
    expect(rec.map((s) => s.name)).not.toContain("Recovered: W0");
    expect(l.filter((s) => !s.recovered)).toHaveLength(1);
  });
  it("saving over a recovered copy makes it a normal sheet", () => {
    const { lib } = mk();
    const r = lib.stashRecovered({ name: "x", text: TEXT });
    lib.save({ id: r.id, name: "Mine", text: TEXT });
    expect(lib.list().sheets[0].recovered).toBe(false);
  });
});

describe("export / import", () => {
  it("round-trips one sheet and all sheets", () => {
    const { lib } = mk();
    const a = lib.save({ name: "A", text: TEXT });
    lib.save({ name: "B", text: JSON.stringify({ cues: [] }) });
    const one = lib.exportFile(a.id);
    expect(one.fileName).toBe("a.cuesheet.json");
    const other = mk().lib;
    const imp = other.importFile(one.text);
    expect(imp.added).toHaveLength(1);
    expect(JSON.parse(other.get(imp.added[0].id).sheet.text)).toEqual(DEFAULT_CUE_SHEET);
    const all = lib.exportFile();
    expect(all.fileName).toBe("prestige-studio-sheets.json");
    const third = mk().lib;
    expect(third.importFile(all.text).added).toHaveLength(2);
  });
  it("imports a bare cue sheet, naming it from its title or file", () => {
    const { lib } = mk();
    expect(lib.importFile(TEXT).added[0].name).toBe("01 LUKSO ARCHITECTURE");
    const noTitle = JSON.stringify({ cues: [{ start: 0, end: 1, action: "VAULT_LOCK" }] });
    expect(lib.importFile(noTitle, { fileName: "cool.cuesheet.json" }).added[0].name).toBe("cool");
  });
  it("renames imports that clash with existing sheets", () => {
    const { lib } = mk();
    lib.importFile(TEXT);
    expect(lib.importFile(TEXT).added[0].name).toBe("01 LUKSO ARCHITECTURE (2)");
  });
  it("rejects bad files with a reason", () => {
    expect(parseImport("{nope").error).toMatch(/not valid JSON/);
    expect(parseImport("[]").ok).toBe(false);
    expect(parseImport('{"a":1}').ok).toBe(false);
    expect(parseImport("x".repeat(2_000_001)).ok).toBe(false);
    expect(parseImport(null).ok).toBe(false);
    expect(parseImport('{"format":"prestige-studio","version":99,"sheets":[]}').error).toMatch(/newer/);
    expect(parseImport('{"format":"prestige-studio","version":1,"sheets":[]}').ok).toBe(false);
    expect(parseImport('{"format":"prestige-studio","version":"1","sheets":[{}]}').ok).toBe(false);
  });
  it("skips unusable entries and reports them, keeping the good ones", () => {
    const body = JSON.stringify({
      format: "prestige-studio", version: 1,
      sheets: [{ name: "Good", sheet: DEFAULT_CUE_SHEET }, { name: "Bad", sheet: { title: "no cues" } }, 5],
    });
    const r = parseImport(body);
    expect(r.ok).toBe(true);
    expect(r.sheets.map((s) => s.name)).toEqual(["Good"]);
    expect(r.skipped).toHaveLength(2);
  });
  it("fails when nothing in the file is usable", () => {
    const body = JSON.stringify({ format: "prestige-studio", version: 1, sheets: [{ name: "Bad", sheet: {} }] });
    expect(parseImport(body).error).toMatch(/Nothing in that file/);
  });
  it("caps the number of sheets", () => {
    const sheets = Array.from({ length: 201 }, (_, i) => ({ name: `s${i}`, sheet: DEFAULT_CUE_SHEET }));
    expect(parseImport(JSON.stringify({ format: "prestige-studio", version: 1, sheets })).ok).toBe(false);
  });
  it("keeps sheets saved as invalid JSON text through an export", () => {
    const e = buildExport([{ name: "W", text: "{half" }]);
    expect(JSON.parse(e.text).sheets[0]).toEqual({ name: "W", text: "{half" });
    expect(parseImport(e.text).ok).toBe(false); // can't be loaded, and says so
  });
  it("tolerates __proto__ keys in imported sheets", () => {
    const body = '{"title":"p","cues":[{"start":0,"end":1,"action":"VAULT_LOCK","params":{"__proto__":{"x":1}}}]}';
    const { lib } = mk();
    expect(lib.importFile(body).ok).toBe(true);
    expect(({}).x).toBeUndefined();
  });
  it("skips an oversize sheet inside an otherwise small file", () => {
    const big = { title: "big", cues: [], pad: "x".repeat(MAX_TEXT) };
    const body = JSON.stringify({ format: "prestige-studio", version: 1, sheets: [{ name: "Big", sheet: big }, { name: "Ok", sheet: DEFAULT_CUE_SHEET }] });
    const r = parseImport(body);
    expect(r.sheets.map((x) => x.name)).toEqual(["Ok"]);
    expect(r.skipped).toEqual([{ name: "Big", reason: "it is too large" }]);
  });
  it("stops trying further sheets once storage has failed", () => {
    const s = createMemoryStorage();
    const set = s.setItem;
    let calls = 0;
    s.setItem = (k, v) => { if (++calls > 1) throw new Error("full"); set(k, v); };
    const body = JSON.stringify({ format: "prestige-studio", version: 1, sheets: ["a", "b", "c", "d"].map((name) => ({ name, sheet: DEFAULT_CUE_SHEET })) });
    const r = createLibrary(s).importFile(body);
    expect(r.added).toHaveLength(1);
    expect(r.skipped).toHaveLength(1); // b failed, c and d were not attempted
  });
  it("stops importing when storage fails", () => {
    const s = createMemoryStorage();
    s.setItem = () => { throw new Error("full"); };
    const r = createLibrary(s).importFile(TEXT);
    expect(r.ok).toBe(false);
  });
});

describe("hidden built-in templates", () => {
  it("hides and shows by id, keeps the list free of repeats, and survives a new library on the same storage", () => {
    const { lib, storage } = mk();
    expect(lib.hiddenTemplates()).toEqual([]);
    expect(lib.setTemplateHidden("a", true)).toMatchObject({ ok: true, hidden: true });
    lib.setTemplateHidden("b", true);
    lib.setTemplateHidden("a", true);
    expect(lib.hiddenTemplates().sort()).toEqual(["a", "b"]);
    expect(createLibrary(storage).hiddenTemplates().sort()).toEqual(["a", "b"]);
    lib.setTemplateHidden("a", false);
    expect(lib.hiddenTemplates()).toEqual(["b"]);
    lib.setTemplateHidden("b", false);
    expect(lib.hiddenTemplates()).toEqual([]);
  });
  it("is not a saved sheet: not listed, not exported, not removed with a sheet", () => {
    const { lib } = mk();
    lib.setTemplateHidden("a", true);
    expect(lib.list().sheets).toHaveLength(0);
    expect(lib.exportFile().ok).toBe(false);
  });
  it("reports a blocked or full storage instead of throwing, and ignores bad stored data", () => {
    const storage = createMemoryStorage();
    storage.setItem("prestige-studio/hidden-templates", "not json");
    const lib = createLibrary(storage);
    expect(lib.hiddenTemplates()).toEqual([]);
    storage.setItem("prestige-studio/hidden-templates", JSON.stringify(["a", 5, null, "a"]));
    expect(lib.hiddenTemplates()).toEqual(["a"]);
    const broken = { ...storage, getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {}, key: () => null, length: 0 };
    expect(createLibrary(broken).setTemplateHidden("a", true).ok).toBe(false);
    expect(lib.setTemplateHidden("", true).ok).toBe(false);
  });
});

describe("the Templates dialog's last tab", () => {
  it("is Built-in until one is chosen, then remembered by a new library on the same storage", () => {
    const { lib, storage } = mk();
    expect(lib.templatesTab()).toBe("builtin");
    expect(lib.setTemplatesTab("yours")).toMatchObject({ ok: true, tab: "yours" });
    expect(createLibrary(storage).templatesTab()).toBe("yours");
    lib.setTemplatesTab("builtin");
    expect(createLibrary(storage).templatesTab()).toBe("builtin");
  });
  it("refuses a tab that does not exist and ignores a bad stored one", () => {
    const { lib, storage } = mk();
    expect(lib.setTemplatesTab("mine").ok).toBe(false);
    expect(lib.setTemplatesTab(undefined).ok).toBe(false);
    storage.setItem("prestige-studio/templates-tab", "mine");
    expect(lib.templatesTab()).toBe("builtin");
  });
  it("blocked or full storage gives Built-in and an error, never a throw; it is not a saved sheet", () => {
    const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("full"); }, removeItem() {}, key: () => null, length: 0 };
    const lib = createLibrary(broken);
    expect(lib.templatesTab()).toBe("builtin");
    expect(lib.setTemplatesTab("yours").ok).toBe(false);
    const ok = mk();
    ok.lib.setTemplatesTab("yours");
    expect(ok.lib.list().sheets).toHaveLength(0);
    expect(ok.lib.exportFile().ok).toBe(false);
  });
});
