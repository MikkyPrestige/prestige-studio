import { describe, expect, it } from "vitest";
import {
  CAPTION_CHARS_PER_LINE, captionLength, captionUnits, captionWords, cueWordStarts, drawCaptionLayers,
  estimateCaptionLines, layoutLine, wrapCaption, wrapCaptionWords,
} from "../src/studio/captions.js";
import { paintCaption } from "../src/ui/caption-dom.js";

const ten = (s) => s.length * 10; // every character 10 px wide

describe("caption words in scripts written without spaces", () => {
  it("leaves text with spaces exactly as before", () => {
    expect(captionWords("A UNIVERSAL PROFILE\nIS A SMART CONTRACT")).toEqual(["A", "UNIVERSAL", "PROFILE", "IS", "A", "SMART", "CONTRACT"]);
    expect(captionUnits("ONE  TWO").every((u) => !u.tight)).toBe(true);
    expect(captionWords("  ")).toEqual([]);
    expect(captionWords(undefined)).toEqual([]);
  });

  it("makes every Chinese character a word", () => {
    expect(captionWords("你好世界")).toEqual(["你", "好", "世", "界"]);
    expect(captionUnits("你好").map((u) => !!u.tight)).toEqual([false, true]);
  });

  it("splits Japanese kana and kanji one by one", () => {
    expect(captionWords("こんにちは世界")).toHaveLength(7);
    expect(captionWords("カタカナ")).toEqual(["カ", "タ", "カ", "ナ"]);
  });

  it("sticks punctuation to the character before it and an opening bracket to the one after", () => {
    expect(captionWords("你好，世界。")).toEqual(["你", "好，", "世", "界。"]);
    expect(captionWords("他说「好」。")).toEqual(["他", "说", "「好」。"]);
    expect(captionWords("你好!")).toEqual(["你", "好!"]);
  });

  it("keeps a run of Latin letters or digits whole inside Chinese text", () => {
    expect(captionWords("使用LUKSO链")).toEqual(["使", "用", "LUKSO", "链"]);
    expect(captionWords("第2章")).toEqual(["第", "2", "章"]);
    expect(captionWords("用 LUKSO 的 UP")).toEqual(["用", "LUKSO", "的", "UP"]);
  });

  it("splits Korean on spaces only", () => {
    expect(captionWords("안녕하세요 세계")).toEqual(["안녕하세요", "세계"]);
    expect(captionUnits("안녕하세요 세계").every((u) => !u.tight)).toBe(true);
  });

  it("counts characters as the word highlight needs: one start time per character", () => {
    const cue = { caption: "你好世界", wordStarts: "0 0.2 0.4 0.6" };
    expect(cueWordStarts(cue)).toEqual([0, 0.2, 0.4, 0.6]);
    expect(cueWordStarts({ caption: "你好世界", wordStarts: "0 0.5" })).toBeNull();
  });
});

describe("length and wrapping", () => {
  it("counts wide characters double, so Chinese, Japanese and Korean lines are not under-estimated", () => {
    expect(captionLength("ABC")).toBe(3);
    expect(captionLength("你好")).toBe(4);
    expect(captionLength("안녕")).toBe(4);
    expect(estimateCaptionLines("A".repeat(CAPTION_CHARS_PER_LINE))).toBe(1);
    expect(estimateCaptionLines("你".repeat(CAPTION_CHARS_PER_LINE / 2))).toBe(1);
    expect(estimateCaptionLines("你".repeat(CAPTION_CHARS_PER_LINE / 2 + 1))).toBe(2);
  });

  it("breaks Chinese text between characters, adds no spaces and keeps every character", () => {
    const text = "这是一个很长的句子需要换行";
    const lines = wrapCaption(text, ten, 60);
    expect(lines.every((l) => ten(l) <= 60)).toBe(true);
    expect(lines.join("")).toBe(text);
    expect(lines.some((l) => l.includes(" "))).toBe(false);
    expect(lines.length).toBeGreaterThan(1);
  });

  it("never starts a line with a full stop or comma", () => {
    const lines = wrapCaption("你好吗，我很好。谢谢你，再见。", ten, 40);
    for (const l of lines) expect(l[0]).not.toMatch(/[，。]/);
  });

  it("leaves wrapping of text with spaces unchanged", () => {
    expect(wrapCaption("AAA BBB CCC", ten, 70)).toEqual(["AAA BBB", "CCC"]);
  });

  it("gives each piece of a wrapped line its word number and marks the tight ones", () => {
    const lines = wrapCaptionWords("你好 AB CD", ten, 1000);
    expect(lines).toHaveLength(1);
    expect(lines[0].map((t) => t.word)).toEqual([0, 1, 2, 3]);
    expect(lines[0].map((t) => !!t.tight)).toEqual([false, true, false, false]);
    // words with spaces carry no extra field, as before
    expect(wrapCaptionWords("AB CD", ten, 1000)[0]).toEqual([{ text: "AB", word: 0 }, { text: "CD", word: 1 }]);
  });

  it("lays a line out with a space between words but none inside a run of characters", () => {
    const line = [{ text: "你", word: 0 }, { text: "好", word: 1, tight: true }, { text: "AB", word: 2 }];
    const { xs, total } = layoutLine(line, [10, 10, 20], 5);
    expect(xs).toEqual([0, 10, 25]);
    expect(total).toBe(45);
  });
});

function fakeCtx() {
  const calls = [];
  const state = { globalAlpha: 1, font: "", fillStyle: "", strokeStyle: "", lineWidth: 0, lineJoin: "", textAlign: "", textBaseline: "" };
  const stack = [];
  return new Proxy(state, {
    get(t, k) {
      if (k === "calls") return calls;
      if (k === "measureText") return (s) => ({ width: s.length * 20 });
      if (k === "save") return () => stack.push({ ...t });
      if (k === "restore") return () => Object.assign(t, stack.pop());
      if (k === "fillRect" || k === "strokeText") return () => {};
      if (k === "fillText") return (...a) => calls.push({ a, fill: t.fillStyle });
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

describe("drawing", () => {
  for (const style of ["box", "lyric"]) {
    it(`${style} style: Chinese characters sit side by side with no gap and the active one is coloured`, () => {
      const ctx = fakeCtx();
      drawCaptionLayers(ctx, [{ text: "你好世界", alpha: 1, lift: 0, active: 2 }], { color: "#fff", highlight: "#D4AF37", style });
      const texts = ctx.calls;
      expect(texts.map((c) => c.a[0])).toEqual(["你", "好", "世", "界"]);
      const xs = texts.map((c) => c.a[1]);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBe(20); // exactly one character wide
      expect(texts.map((c) => c.fill)).toEqual(["#fff", "#fff", "#D4AF37", "#fff"]);
    });
  }

  it("still puts one space between words that have spaces", () => {
    const ctx = fakeCtx();
    drawCaptionLayers(ctx, [{ text: "AB CD", alpha: 1, lift: 0, active: 0 }], { color: "#fff", highlight: "#D4AF37", style: "lyric" });
    const xs = ctx.calls.map((c) => c.a[1]);
    expect(xs[1] - xs[0]).toBe(40 + 20); // the word, then a space (20 px in the fake)
  });
});

describe("preview caption", () => {
  const makeDoc = () => {
    const mk = (tag) => ({ tag, children: [], dataset: {}, className: "", textContent: "", classList: { toggle() {} }, append() {} });
    const el = mk("div");
    el.replaceChildren = (...nodes) => { el.children = nodes.filter((n) => n.tag === "span"); el.nodes = nodes; };
    globalThis.document = {
      createElement: mk,
      createTextNode: (text) => ({ tag: "#text", text }),
    };
    return el;
  };

  it("builds one span per character with no space between them", () => {
    const el = makeDoc();
    paintCaption(el, { text: "你好 AB", active: 0 });
    expect(el.nodes.map((n) => (n.tag === "span" ? n.textContent : "␠"))).toEqual(["你", "好", "␠", "AB"]);
    delete globalThis.document;
  });
});
