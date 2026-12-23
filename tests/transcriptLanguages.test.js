import { describe, expect, it } from "vitest";
import { cleanText, groupPhrases, planCues, toPhrases, toPieces } from "../src/studio/transcript.js";
import { cueWordStarts } from "../src/studio/captions.js";
import { MODELS, WORKER_SOURCE, transcribe } from "../src/studio/transcribe.js";

const chunks = (arr) => toPieces({ chunks: arr.map(([text, s, e]) => ({ text, timestamp: [s, e] })) });
const sheet = (n = 1) => ({ title: "T", accent: "#FF2975", duration: 10, cues: Array.from({ length: n }, (_, i) => ({ start: i * 5, end: (i + 1) * 5, action: "RELAY_GASLESS", caption: "x" })) });

describe("phrases from Chinese and Japanese pieces", () => {
  it("joins single-character pieces with no spaces and keeps each character's own time", () => {
    const ph = toPhrases(chunks([["你", 0, 0.2], ["好", 0.2, 0.4], ["世", 0.4, 0.6], ["界", 0.6, 0.8]]));
    expect(ph).toHaveLength(1);
    expect(ph[0].text).toBe("你好世界");
    expect(ph[0].wordStarts).toEqual([0, 0.2, 0.4, 0.6]);
  });

  it("shares a longer piece's time over its characters", () => {
    const ph = toPhrases(chunks([["你好", 0, 1], ["世界", 1, 2]]));
    expect(ph[0].text).toBe("你好世界");
    expect(ph[0].wordStarts).toEqual([0, 0.5, 1, 1.5]);
  });

  it("splits at a Chinese or Japanese sentence end", () => {
    const ph = toPhrases(chunks([["你", 0, 0.2], ["好。", 0.2, 0.4], ["再", 0.4, 0.6], ["见", 0.6, 0.8]]));
    expect(ph.map((p) => p.text)).toEqual(["你好。", "再见"]);
    expect(ph[0].wordStarts).toHaveLength(2);
    const ja = toPhrases(chunks([["はい！", 0, 0.5], ["そう", 0.5, 1]]));
    expect(ja.map((p) => p.text)).toEqual(["はい！", "そう"]);
  });

  it("starts a new phrase before a Chinese phrase gets too long to read, counting each character double", () => {
    const pieces = Array.from({ length: 60 }, (_, i) => ["字", i * 0.1, i * 0.1 + 0.1]);
    const ph = toPhrases(chunks(pieces));
    expect(ph.length).toBeGreaterThan(1);
    for (const p of ph) expect([...p.text].length).toBeLessThanOrEqual(45);
  });

  it("keeps a Latin word inside Chinese as one word, and punctuation as part of the word before it", () => {
    const ph = toPhrases(chunks([["使", 0, 0.2], ["用", 0.2, 0.4], [" LUKSO", 0.4, 0.8], ["，", 0.8, 0.8], ["好", 0.8, 1]]));
    expect(ph[0].text).toBe("使用 LUKSO，好");
    expect(ph[0].wordStarts).toHaveLength(4); // 使 用 LUKSO， 好
    expect(ph[0].wordStarts[2]).toBe(0.4);
  });

  it("gives a Latin word that follows Chinese text with no space its own word time", () => {
    const ph = toPhrases(chunks([["你", 0, 0.2], ["好", 0.2, 0.4], ["L", 0.4, 0.5], ["UKSO", 0.5, 0.8], ["好", 0.8, 1]]));
    expect(ph[0].text).toBe("你好LUKSO好");
    expect(ph[0].wordStarts).toEqual([0, 0.2, 0.4, 0.8]); // 你 好 LUKSO 好
    // the same word after a space, and a piece that continues a word, count as before
    const en = toPhrases(chunks([[" UNIVERSAL", 0, 0.5], [" PRO", 0.5, 0.7], ["FILE", 0.7, 1]]));
    expect(en[0].wordStarts).toEqual([0, 0.5]);
  });

  it("joins two Chinese phrases into one caption with no space, but English phrases still get one", () => {
    const g = groupPhrases([{ text: "你好", start: 0, end: 1 }, { text: "世界", start: 2, end: 3 }], 1);
    expect(g[0].text).toBe("你好世界");
    const e = groupPhrases([{ text: "HELLO", start: 0, end: 1 }, { text: "WORLD", start: 2, end: 3 }], 1);
    expect(e[0].text).toBe("HELLO WORLD");
  });

  it("gives Korean (words with spaces) the same word times as English", () => {
    const ph = toPhrases(chunks([[" 안녕하세요", 0, 0.8], [" 세계", 0.8, 1.4]]));
    expect(ph[0].text).toBe("안녕하세요 세계");
    expect(ph[0].wordStarts).toEqual([0, 0.8]);
  });
});

describe("cues from Chinese phrases", () => {
  const phrases = toPhrases(chunks([["你", 0, 0.2], ["好", 0.2, 0.4], ["世", 0.4, 0.6], ["界", 0.6, 0.8]]));

  it("writes a caption with no spaces and one word time per character that the highlight accepts", () => {
    const plan = planCues(sheet(), phrases, { mode: "phrases", upper: false, glossary: false, audioSeconds: 1 });
    const cue = plan.sheet.cues[0];
    expect(cue.caption).toBe("你好世界");
    expect(cueWordStarts(cue)).toHaveLength(4);
    expect(plan.notes.join(" ")).not.toMatch(/estimated/);
  });

  it("estimates the times, with a note, when an edit changes the character count", () => {
    const edited = phrases.map((p) => ({ ...p, text: "你好世界们" }));
    const plan = planCues(sheet(), edited, { mode: "phrases", upper: false, glossary: false, audioSeconds: 1 });
    expect(cueWordStarts(plan.sheet.cues[0])).toHaveLength(5);
    expect(plan.notes.join(" ")).toMatch(/estimated word timing/);
  });

  it("leaves 'lukso' alone when the English word fixes are off, and fixes it when they are on", () => {
    expect(cleanText("we use lukso", { upper: true, glossary: false })).toBe("WE USE LUKSO");
    expect(cleanText("what is lyx", { glossary: false })).toBe("what is lyx");
    expect(cleanText("what is lyx", { glossary: true })).toBe("what is LYX");
    expect(cleanText("what is lyx")).toBe("what is LYX"); // English stays the default
  });
});

describe("European languages", () => {
  it("upper-cases with each language's own letters: ß, accents, ñ and œ", () => {
    expect(cleanText("die straße ist größer", { upper: true, glossary: false })).toBe("DIE STRASSE IST GRÖSSER");
    expect(cleanText("l'œuvre est déjà là", { upper: true, glossary: false })).toBe("L'ŒUVRE EST DÉJÀ LÀ");
    expect(cleanText("¿qué tal, mañana?", { upper: true, glossary: false })).toBe("¿QUÉ TAL, MAÑANA?");
  });

  it("keeps the word times of a caption whose letters change length in upper case", () => {
    const ph = toPhrases(chunks([[" die", 0, 0.3], [" straße", 0.3, 0.9], [" ist", 0.9, 1.1]]));
    const plan = planCues(sheet(), ph, { mode: "phrases", upper: true, glossary: false, audioSeconds: 2 });
    const cue = plan.sheet.cues[0];
    expect(cue.caption).toBe("DIE STRASSE IST");
    expect(cueWordStarts(cue)).toEqual([0, 0.3, 0.9]);
  });

  it("splits on sentence ends in these languages, including a Spanish question", () => {
    const ph = toPhrases(chunks([[" ¿Qué", 0, 0.3], [" tal?", 0.3, 0.6], [" Muy", 1.0, 1.2], [" bien.", 1.2, 1.5]]));
    expect(ph.map((p) => p.text)).toEqual(["¿Qué tal?", "Muy bien."]);
  });

  it("names every European language to the model and gives it Base or Small", async () => {
    const buf = { duration: 5, numberOfChannels: 1, sampleRate: 44100 };
    for (const [code, name] of [["de", "german"], ["fr", "french"], ["es", "spanish"], ["id", "indonesian"], ["nl", "dutch"]]) {
      let posted = null;
      const make = () => ({ terminate() {}, postMessage(m) { posted = m; queueMicrotask(() => this.onmessage({ data: { type: "result", output: { text: "", chunks: [] } } })); } });
      await transcribe({ buffer: buf, language: code, model: "better", resample: async () => new Float32Array(16000), makeWorker: make }).promise;
      expect(posted.language).toBe(name);
      expect(posted.model).toBe("Xenova/whisper-small");
    }
  });
});

describe("transcribe with a language", () => {
  const buf = { duration: 5, numberOfChannels: 1, sampleRate: 44100 };
  const okResample = async () => new Float32Array(16000);
  const run = async (opts) => {
    let posted = null;
    const make = () => ({
      terminate() {},
      postMessage(msg) { posted = msg; queueMicrotask(() => this.onmessage({ data: { type: "result", output: { text: "", chunks: [] } } })); },
    });
    await transcribe({ buffer: buf, resample: okResample, makeWorker: make, ...opts }).promise;
    return posted;
  };

  it("English uses the English-only model and sends no language", async () => {
    const m = await run({ model: "quick" });
    expect(m.model).toBe(MODELS.quick.id);
    expect(m.language).toBeNull();
  });

  it("Chinese, Japanese and Korean use the multilingual models and name the language", async () => {
    const zh = await run({ model: "quick", language: "zh" });
    expect(zh.model).toBe("Xenova/whisper-base");
    expect(zh.language).toBe("chinese");
    const ja = await run({ model: "better", language: "ja" });
    expect(ja.model).toBe("Xenova/whisper-small");
    expect(ja.language).toBe("japanese");
    expect((await run({ model: "quick", language: "ko" })).language).toBe("korean");
  });

  it("refuses a language it does not have", async () => {
    await expect(transcribe({ buffer: buf, language: "xx", resample: okResample }).promise).rejects.toMatchObject({ code: "language" });
  });

  it("the worker tells the model the language only when there is one", () => {
    expect(WORKER_SOURCE).toContain('...(language ? { language, task: "transcribe" } : {})');
    expect(() => new Function(WORKER_SOURCE.replace(/await import\(libUrl\)/, "null"))).not.toThrow();
  });
});

describe("script languages (Igbo, Yoruba)", () => {
  it("never reaches the speech worker: listening is refused with a clear error", async () => {
    for (const language of ["ig", "yo"]) {
      const job = transcribe({ buffer: { duration: 1, numberOfChannels: 1, sampleRate: 16000, getChannelData: () => new Float32Array(16000) }, model: "quick", language });
      await expect(job.promise).rejects.toMatchObject({ code: "language" });
    }
  });

  it("upper-cases Igbo and Yoruba text with every dot-below and tone mark kept", () => {
    expect(cleanText("ọ dị mma, ụlọ anyị", { upper: true, glossary: false })).toBe("Ọ DỊ MMA, ỤLỌ ANYỊ");
    expect(cleanText("ẹ káàbọ̀ sí Ìbàdàn, ṣé dáadáa ni", { upper: true, glossary: false })).toBe("Ẹ KÁÀBỌ̀ SÍ ÌBÀDÀN, ṢÉ DÁADÁA NI");
  });

  it("keeps the lines as typed when upper case is off", () => {
    expect(cleanText("Ọ dị mma. Ụlọ anyị", { upper: false, glossary: false })).toBe("Ọ dị mma. Ụlọ anyị");
  });

  it("does not apply the English word fixes to a script language", () => {
    expect(cleanText("lukso lyx", { upper: true, glossary: false })).toBe("LUKSO LYX");
    expect(cleanText("lucso", { upper: false, glossary: false })).toBe("lucso");
  });
});
