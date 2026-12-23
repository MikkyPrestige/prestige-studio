// The languages Auto-captions can listen for, and which speech model each one
// uses. Pure: no DOM, no model. English keeps the small English-only models;
// every other language needs Whisper's multilingual models, which are larger.
// `whisper` is the language name the model is told to expect, `cased` says
// whether UPPERCASE means anything in that script. `script: true` marks a
// language the speech models cannot caption reliably (Igbo is not supported at
// all, Yoruba errs on more than every other word); those use a pasted script
// instead of a model.

export const DEFAULT_LANGUAGE = "en";

export const LANGUAGES = {
  en: { name: "English", native: "English", whisper: null, cased: true },
  zh: { name: "Chinese", native: "中文", whisper: "chinese", cased: false },
  ja: { name: "Japanese", native: "日本語", whisper: "japanese", cased: false },
  ko: { name: "Korean", native: "한국어", whisper: "korean", cased: false },
  de: { name: "German", native: "Deutsch", whisper: "german", cased: true },
  fr: { name: "French", native: "Français", whisper: "french", cased: true },
  es: { name: "Spanish", native: "Español", whisper: "spanish", cased: true },
  id: { name: "Indonesian", native: "Bahasa Indonesia", whisper: "indonesian", cased: true },
  nl: { name: "Dutch", native: "Nederlands", whisper: "dutch", cased: true },
  ig: { name: "Igbo", native: "Asụsụ Igbo", whisper: null, cased: true, script: true },
  yo: { name: "Yoruba", native: "Èdè Yorùbá", whisper: null, cased: true, script: true },
};

export const LANGUAGE_CODES = Object.keys(LANGUAGES);

const ENGLISH_MODELS = {
  quick: { id: "Xenova/whisper-tiny.en", label: "Quick (smallest download)" },
  better: { id: "Xenova/whisper-base.en", label: "Better (larger download, slower)" },
};

// Outside English the tiny model is too weak to use, so Quick is Base and
// Better is Small.
const MULTILINGUAL_MODELS = {
  quick: { id: "Xenova/whisper-base", label: "Quick (Base model)" },
  better: { id: "Xenova/whisper-small", label: "Better (Small model, larger download, slower)" },
};

export const isLanguage = (code) => typeof code === "string" && Object.hasOwn(LANGUAGES, code);

/** True for a language that is captioned from a pasted script, not by listening. */
export const isScriptLanguage = (code) => isLanguage(code) && LANGUAGES[code].script === true;

/** The model for a language and a quality ("quick" or "better"), or null. */
export function modelSpec(language, quality) {
  if (!isLanguage(language) || isScriptLanguage(language)) return null;
  const set = language === DEFAULT_LANGUAGE ? ENGLISH_MODELS : MULTILINGUAL_MODELS;
  return Object.hasOwn(set, quality) ? set[quality] : null;
}

/** [["quick", spec], ["better", spec]] for the picker. */
export function modelChoices(language) {
  if (isScriptLanguage(language)) return [];
  const set = language === DEFAULT_LANGUAGE || !isLanguage(language) ? ENGLISH_MODELS : MULTILINGUAL_MODELS;
  return Object.entries(set);
}

/** The language name the model is told to expect, or null for English. */
export const whisperLanguage = (code) => (isLanguage(code) ? LANGUAGES[code].whisper : null);

export const isCased = (code) => (isLanguage(code) ? LANGUAGES[code].cased : true);

// ---- the remembered choice ----
export const LANGUAGE_KEY = "prestige-studio/caption-language";

/** The language picked last time, or English. Never throws. */
export function loadLanguage(storage) {
  try {
    const v = storage?.getItem(LANGUAGE_KEY);
    return isLanguage(v) ? v : DEFAULT_LANGUAGE;
  } catch { return DEFAULT_LANGUAGE; }
}

export function saveLanguage(storage, code) {
  try { if (isLanguage(code)) storage?.setItem(LANGUAGE_KEY, code); } catch { /* blocked: not remembered */ }
}
