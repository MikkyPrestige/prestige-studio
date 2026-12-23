import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_CODES, LANGUAGE_KEY, isCased, isLanguage, loadLanguage,
  isScriptLanguage, modelChoices, modelSpec, saveLanguage, whisperLanguage,
} from "../src/studio/languages.js";

const memStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};

describe("languages", () => {
  it("lists English first, then the languages in the order they were added", () => {
    expect(DEFAULT_LANGUAGE).toBe("en");
    expect(LANGUAGE_CODES).toEqual(["en", "zh", "ja", "ko", "de", "fr", "es", "id", "nl", "ig", "yo"]);
  });

  it("tells the model which language to expect, except for English", () => {
    expect(whisperLanguage("en")).toBeNull();
    expect(whisperLanguage("zh")).toBe("chinese");
    expect(whisperLanguage("ja")).toBe("japanese");
    expect(whisperLanguage("ko")).toBe("korean");
    expect(whisperLanguage("de")).toBe("german");
    expect(whisperLanguage("fr")).toBe("french");
    expect(whisperLanguage("es")).toBe("spanish");
    expect(whisperLanguage("id")).toBe("indonesian");
    expect(whisperLanguage("nl")).toBe("dutch");
    expect(whisperLanguage("xx")).toBeNull();
  });

  it("keeps the small English-only models for English and uses the multilingual Base and Small for the rest", () => {
    expect(modelSpec("en", "quick").id).toBe("Xenova/whisper-tiny.en");
    expect(modelSpec("en", "better").id).toBe("Xenova/whisper-base.en");
    for (const code of LANGUAGE_CODES.filter((c) => c !== "en" && !isScriptLanguage(c))) {
      expect(modelSpec(code, "quick").id).toBe("Xenova/whisper-base");
      expect(modelSpec(code, "better").id).toBe("Xenova/whisper-small");
      // an English-only model would refuse a language, and tiny is too weak outside English
      for (const q of ["quick", "better"]) expect(modelSpec(code, q).id).not.toMatch(/\.en$|tiny/);
    }
  });

  it("refuses an unknown language or quality", () => {
    expect(modelSpec("xx", "quick")).toBeNull();
    expect(modelSpec("zh", "huge")).toBeNull();
    expect(modelSpec("toString", "quick")).toBeNull();
    expect(isLanguage("toString")).toBe(false);
    expect(isLanguage("zh")).toBe(true);
  });

  it("offers Quick and Better with a label for each language", () => {
    for (const code of LANGUAGE_CODES.filter((c) => !isScriptLanguage(c))) {
      const choices = modelChoices(code);
      expect(choices.map(([k]) => k)).toEqual(["quick", "better"]);
      for (const [, spec] of choices) expect(spec.label.length).toBeGreaterThan(5);
    }
  });

  it("has a name and a native name for every language, and only the scripts without capitals are uncased", () => {
    for (const l of Object.values(LANGUAGES)) {
      expect(l.name).toBeTruthy();
      expect(l.native).toBeTruthy();
    }
    for (const code of ["en", "de", "fr", "es", "id", "nl"]) expect(isCased(code)).toBe(true);
    for (const code of ["zh", "ja", "ko"]) expect(isCased(code)).toBe(false);
  });

  it("every language has its own whisper name, with no two the same", () => {
    const names = LANGUAGE_CODES.filter((c) => c !== "en" && !isScriptLanguage(c)).map(whisperLanguage);
    expect(names.every(Boolean)).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it("marks Igbo and Yoruba as script languages: no model, no listening, still cased", () => {
    expect(LANGUAGE_CODES.filter(isScriptLanguage)).toEqual(["ig", "yo"]);
    for (const code of ["ig", "yo"]) {
      expect(isLanguage(code)).toBe(true);
      expect(modelSpec(code, "quick")).toBeNull();
      expect(modelSpec(code, "better")).toBeNull();
      expect(modelChoices(code)).toEqual([]);
      expect(whisperLanguage(code)).toBeNull();
      expect(isCased(code)).toBe(true);
    }
    for (const code of LANGUAGE_CODES.filter((c) => !["ig", "yo"].includes(c))) expect(isScriptLanguage(code)).toBe(false);
    expect(isScriptLanguage("xx")).toBe(false);
    expect(isScriptLanguage("toString")).toBe(false);
  });

  it("remembers the choice, falls back to English, and never throws", () => {
    const s = memStorage();
    expect(loadLanguage(s)).toBe("en");
    saveLanguage(s, "ja");
    expect(s.m.get(LANGUAGE_KEY)).toBe("ja");
    expect(loadLanguage(s)).toBe("ja");
    saveLanguage(s, "klingon");
    expect(loadLanguage(s)).toBe("ja");
    expect(loadLanguage(memStorage({ [LANGUAGE_KEY]: "klingon" }))).toBe("en");
    const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
    expect(loadLanguage(blocked)).toBe("en");
    expect(() => saveLanguage(blocked, "zh")).not.toThrow();
    expect(loadLanguage(null)).toBe("en");
  });
});

describe("language picker wiring", () => {
  const dialog = readFileSync(new URL("../src/ui/transcribe-dialog.js", import.meta.url), "utf8");
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const page = readFileSync(new URL("../src/captions-page.js", import.meta.url), "utf8");

  it("the dialog has the picker, remembers it, and passes the language to the run and to the phone hand-off", () => {
    expect(dialog).toContain('"aria-label": "Language of the voiceover"');
    expect(dialog).toContain("saveLanguage(prefStorage, language)");
    expect(dialog).toMatch(/run\(\{[\s\S]*?language,/);
    expect(dialog).toMatch(/handOff\(\{ model: modelSelect\.value, language,/);
  });

  it("the English word fixes and UPPERCASE apply only where they mean something", () => {
    expect(dialog).toContain("glossary: language === DEFAULT_LANGUAGE");
    expect(dialog).toContain("upper: isCased(language) && upperBox.checked");
  });

  it("the UPPERCASE option can really be hidden (a label with its own display rule ignores the hidden attribute)", () => {
    const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.vo-check\[hidden\]\s*\{\s*display:\s*none;/);
  });

  it("main.js gives the dialog its storage and the hand-off the language; the captions page uses it", () => {
    expect(main).toContain("prefStorage: storage");
    expect(main).toMatch(/queueJob\(crashStorage, \{ model, language,/);
    expect(page).toContain("const language = job.language");
    expect(page).toMatch(/transcribe\(\{\s*buffer, model, language,/);
  });
});
