import { describe, expect, it } from "vitest";
import {
  CAPTION_STYLE,
  activeWordIndex,
  captionWords,
  cueWordStarts,
  drawCaptionLayers,
  readWordStarts,
  wrapCaption,
  wrapCaptionWords,
} from "../src/studio/captions.js";
import { buildTimeline } from "../src/studio/timeline.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { groupPhrases, planCues, toPhrases, toPieces } from "../src/studio/transcript.js";
import { OUTPUT_WIDTH } from "../src/studio/stage-constants.js";

const A = "LUKSO_NETWORK";
const cue = (extra = {}) => ({ start: 0, end: 4, action: A, caption: "ONE TWO THREE", wordStarts: "0.5 1.5 2.5", ...extra });
const sheet = (cues, extra = {}) => ({ title: "T", duration: 8, ...extra, cues });
const words = (list) => ({ chunks: list.map(([text, s, e]) => ({ text, timestamp: [s, e] })) });

describe("word helpers", () => {
  it("captionWords splits on any whitespace, newlines included", () => {
    expect(captionWords("A  B\nC")).toEqual(["A", "B", "C"]);
    expect(captionWords("")).toEqual([]);
    expect(captionWords(null)).toEqual([]);
  });
  it("readWordStarts takes an array or a string, and refuses anything else", () => {
    expect(readWordStarts("0.1 0.5, 1")).toEqual([0.1, 0.5, 1]);
    expect(readWordStarts([0, 2])).toEqual([0, 2]);
    expect(readWordStarts("")).toEqual([]);
    for (const bad of ["a b", [1, "x"], [-1], [NaN], 5, null, {}, "1 2 x"]) expect(readWordStarts(bad)).toBeNull();
  });
  it("cueWordStarts needs one sorted time per caption word", () => {
    expect(cueWordStarts(cue())).toEqual([0.5, 1.5, 2.5]);
    expect(cueWordStarts(cue({ wordStarts: [0.5, 1.5, 2.5] }))).toEqual([0.5, 1.5, 2.5]);
    expect(cueWordStarts(cue({ wordStarts: "0.5 1.5" }))).toBeNull(); // too few
    expect(cueWordStarts(cue({ wordStarts: "0.5 1.5 2.5 3" }))).toBeNull(); // too many
    expect(cueWordStarts(cue({ wordStarts: "2 1 3" }))).toBeNull(); // not sorted
    expect(cueWordStarts(cue({ wordStarts: "a b c" }))).toBeNull();
    expect(cueWordStarts(cue({ caption: "ONE TWO" }))).toBeNull(); // caption edited
    expect(cueWordStarts(cue({ caption: "" }))).toBeNull();
    expect(cueWordStarts({ ...cue(), wordStarts: undefined })).toBeNull();
    expect(cueWordStarts(null)).toBeNull();
  });
  it("activeWordIndex is -1 before the first word and stays on the last one", () => {
    const t = [0.5, 1.5, 2.5];
    expect([0, 0.49, 0.5, 1.49, 1.5, 2.5, 99].map((x) => activeWordIndex(t, x))).toEqual([-1, -1, 0, 0, 1, 2, 2]);
    expect(activeWordIndex([1, 1, 1], 1)).toBe(2); // equal times: the later word wins
  });
});

describe("wrapCaptionWords", () => {
  const measure = (s) => s.length * 10;
  const cases = [
    ["ONE TWO THREE", 1000], ["ONE TWO THREE", 70], ["A\nBB CCC\nDDDD", 50], ["SUPERCALIFRAGILISTIC B", 100],
    ["WORD ".repeat(30).trim(), 120], ["x", 5], ["", 100],
  ];
  it("joins back to exactly what wrapCaption gives", () => {
    for (const [text, w] of cases) {
      const tagged = wrapCaptionWords(text, measure, w).map((l) => l.map((t) => t.text).join(" "));
      expect(tagged).toEqual(wrapCaption(text, measure, w));
    }
  });
  it("tags every piece with its word's index, in order, across manual lines", () => {
    const lines = wrapCaptionWords("AA BB\nCC", measure, 1000);
    expect(lines).toEqual([[{ text: "AA", word: 0 }, { text: "BB", word: 1 }], [{ text: "CC", word: 2 }]]);
  });
  it("gives the pieces of a split long word the same index", () => {
    const lines = wrapCaptionWords("HI SUPERLONGWORD OK", measure, 60).flat();
    const long = lines.filter((t) => t.word === 1);
    expect(long.length).toBeGreaterThan(1);
    expect(long.map((t) => t.text).join("")).toBe("SUPERLONGWORD");
    expect(lines.find((t) => t.text === "OK").word).toBe(2);
  });
});

describe("captionsAt: active word", () => {
  const tl = (cues, o = {}) => buildTimeline(cues, { defaultTransition: 0.5, ...o });
  it("says which word is being spoken", () => {
    const t = tl([cue()]);
    expect(t.captionsAt(0.2)[0].active).toBe(-1);
    expect(t.captionsAt(0.5)[0].active).toBe(0);
    expect(t.captionsAt(2)[0].active).toBe(1);
    expect(t.captionsAt(3.9)[0].active).toBe(2);
  });
  it("leaves layers exactly as before for cues without usable word times", () => {
    for (const c of [cue({ wordStarts: undefined }), cue({ wordStarts: "1 2" }), cue({ wordStarts: "3 2 1" })]) {
      expect(tl([c]).captionsAt(1)).toEqual([{ text: "ONE TWO THREE", alpha: 1, lift: 0 }]);
    }
  });
  it("highlights the incoming caption while it fades in, and leaves the outgoing one plain", () => {
    const t = tl([cue({ end: 3, wordStarts: "0.5 1 2" }), cue({ start: 3, end: 6, caption: "FOUR FIVE", wordStarts: "3.0 4" })]);
    // Swapping captions shows one at a time: the old one first, then the new one.
    const outgoing = t.captionsAt(3.05);
    expect(outgoing).toHaveLength(1);
    expect(outgoing[0].text).toBe("ONE TWO THREE");
    expect("active" in outgoing[0]).toBe(false);
    const incoming = t.captionsAt(3.225);
    expect(incoming).toHaveLength(1);
    expect(incoming[0]).toMatchObject({ text: "FOUR FIVE", active: 0 });
    expect(incoming[0].alpha).toBeGreaterThan(0);
    expect(incoming[0].alpha).toBeLessThan(1);
  });
  it("keeps going across a split, where both halves carry the same caption and times", () => {
    const a = cue({ end: 2 });
    const b = cue({ start: 2, end: 4 });
    const t = tl([a, b]);
    expect(t.captionsAt(1.9)[0].active).toBe(1);
    expect(t.captionsAt(2.1)).toEqual([{ text: "ONE TWO THREE", alpha: 1, lift: 0, active: 1 }]);
  });
  it("is a pure function of time", () => {
    const t = tl([cue()]);
    expect(t.captionsAt(2)).toEqual(t.captionsAt(2));
  });
});

// A recording stand-in for a 2D canvas context (every character is 20 wide).
function fakeCtx() {
  const calls = [];
  const state = { globalAlpha: 1, font: "", fillStyle: "", textAlign: "", textBaseline: "" };
  const stack = [];
  return new Proxy(state, {
    get(t, k) {
      if (k === "calls") return calls;
      if (k === "measureText") return (s) => ({ width: s.length * 20 });
      if (k === "save") return () => stack.push({ ...t });
      if (k === "restore") return () => Object.assign(t, stack.pop());
      if (k === "fillRect") return (...a) => calls.push({ op: "rect", a, fill: t.fillStyle, align: t.textAlign });
      if (k === "fillText") return (...a) => calls.push({ op: "text", a, fill: t.fillStyle, align: t.textAlign });
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const IVORY = "#F4F1EA";
const PINK = "#FF2975";

describe("drawCaptionLayers: highlight", () => {
  const S = CAPTION_STYLE;
  const draw = (layer, opts) => { const c = fakeCtx(); drawCaptionLayers(c, [layer], { color: IVORY, ...opts }); return c.calls; };
  const texts = (calls) => calls.filter((c) => c.op === "text");

  it("draws the active word in the highlight colour and the others in the caption colour", () => {
    const t = texts(draw({ text: "ONE TWO THREE", alpha: 1, lift: 0, active: 1 }, { highlight: PINK }));
    expect(t.map((c) => [c.a[0], c.fill])).toEqual([["ONE", IVORY], ["TWO", PINK], ["THREE", IVORY]]);
  });
  it("draws nothing highlighted before the first word", () => {
    const t = texts(draw({ text: "ONE TWO", alpha: 1, lift: 0, active: -1 }, { highlight: PINK }));
    expect(t.every((c) => c.fill === IVORY)).toBe(true);
  });
  it("places the words so the line is centred and the spacing is one space", () => {
    const t = texts(draw({ text: "AB CD", alpha: 1, lift: 0, active: 0 }, { highlight: PINK }));
    const total = 5 * 20; // "AB CD" is 5 characters
    expect(t[0].a[1]).toBeCloseTo((OUTPUT_WIDTH - total) / 2, 9);
    expect(t[1].a[1]).toBeCloseTo((OUTPUT_WIDTH - total) / 2 + 3 * 20, 9); // after "AB "
    expect(t.every((c) => c.align === "left")).toBe(true);
  });
  it("uses the same box as the plain caption, so it does not jump when highlighting starts", () => {
    const plain = draw({ text: "ONE TWO THREE FOUR", alpha: 1, lift: 0 }, {});
    const hl = draw({ text: "ONE TWO THREE FOUR", alpha: 1, lift: 0, active: 2 }, { highlight: PINK });
    expect(hl[0]).toEqual(plain[0]);
  });
  it("wraps onto several lines and keeps highlighting the right word", () => {
    const text = "WORD ".repeat(30).trim().split(" ").map((w, i) => `W${i}`).join(" ");
    const t = texts(draw({ text, alpha: 1, lift: 0, active: 17 }, { highlight: PINK }));
    expect(new Set(t.map((c) => c.a[2])).size).toBeGreaterThan(2); // several rows
    expect(t.filter((c) => c.fill === PINK).map((c) => c.a[0])).toEqual(["W17"]);
    expect(t.map((c) => c.a[0]).join(" ")).toBe(text);
  });
  it("highlights each piece of a split long word", () => {
    const t = texts(draw({ text: "HI " + "X".repeat(80), alpha: 1, lift: 0, active: 1 }, { highlight: PINK }));
    const pink = t.filter((c) => c.fill === PINK);
    expect(pink.length).toBeGreaterThan(1);
    expect(pink.map((c) => c.a[0]).join("")).toBe("X".repeat(80));
  });
  it("draws exactly the old way without a highlight colour or without `active`", () => {
    const layer = { text: "ONE TWO", alpha: 1, lift: 0 };
    const old = draw(layer, {});
    expect(draw({ ...layer, active: 1 }, {})).toEqual(old); // no colour given
    expect(draw(layer, { highlight: PINK })).toEqual(old); // no active word
    expect(texts(old).map((c) => c.a[0])).toEqual(["ONE TWO"]);
    expect(texts(old)[0].align).toBe("center");
  });
  it("keeps the box where the plain caption puts it and leaves the context as it found it", () => {
    const ctx = fakeCtx();
    ctx.globalAlpha = 0.9; ctx.textAlign = "right"; ctx.fillStyle = "#123456";
    drawCaptionLayers(ctx, [{ text: "ONE TWO", alpha: 0.5, lift: 0, active: 0 }], { color: IVORY, highlight: PINK });
    expect(ctx.globalAlpha).toBe(0.9);
    expect(ctx.textAlign).toBe("right");
    expect(ctx.fillStyle).toBe("#123456");
    const [x, y, w, h] = ctx.calls[0].a;
    expect(y + h / 2).toBeCloseTo(S.centerY, 9);
    expect(x).toBeCloseTo((OUTPUT_WIDTH - w) / 2, 9);
  });
});

describe("validator: wordStarts and captionHighlight", () => {
  const check = (c, top) => validateCueSheet(sheet([c], top));
  it("keeps good word times on the normalised cue as numbers", () => {
    const r = check(cue());
    expect(r.ok).toBe(true);
    expect(r.sheet.cues[0].wordStarts).toEqual([0.5, 1.5, 2.5]);
    expect(r.warnings.filter((w) => w.field === "wordStarts")).toEqual([]);
  });
  it("adds no key when there are no word times", () => {
    expect("wordStarts" in check(cue({ wordStarts: undefined })).sheet.cues[0]).toBe(false);
  });
  it("is an error when the times are not numbers", () => {
    const r = check(cue({ wordStarts: "a b c" }));
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatchObject({ cue: 1, field: "wordStarts" });
    expect(check(cue({ wordStarts: 5 })).ok).toBe(false);
  });
  it("warns, and drops the times, when the count is wrong or they go backwards", () => {
    for (const w of ["0.5 1.5", "0.5 1.5 2.5 3", "2 1 3"]) {
      const r = check(cue({ wordStarts: w }));
      expect(r.ok).toBe(true);
      expect(r.warnings.some((x) => x.field === "wordStarts")).toBe(true);
      expect("wordStarts" in r.sheet.cues[0]).toBe(false);
    }
  });
  it("names the counts in the warning", () => {
    const m = check(cue({ wordStarts: "0.5 1.5" })).warnings.find((x) => x.field === "wordStarts").message;
    expect(m).toMatch(/2 times/);
    expect(m).toMatch(/3 words/);
  });
  it("captionHighlight false removes the times from the sheet; true or absent keeps them", () => {
    expect("wordStarts" in check(cue(), { captionHighlight: false }).sheet.cues[0]).toBe(false);
    expect(check(cue(), { captionHighlight: true }).sheet.cues[0].wordStarts).toHaveLength(3);
  });
  it("captionHighlight must be a boolean, and neither new key is 'unknown'", () => {
    expect(check(cue(), { captionHighlight: "no" }).ok).toBe(false);
    const r = check(cue(), { captionHighlight: true });
    expect(r.warnings.filter((w) => /Unknown/.test(w.message))).toEqual([]);
  });
});

describe("auto-captions: word times", () => {
  const raw = words([
    [" LUKSO", 0.2, 0.6], [" is", 0.6, 0.8], [" built.", 0.8, 1.2],
    [" Profiles", 2.0, 2.5], [" are", 2.5, 2.7], [" accounts", 2.7, 3.2],
  ]);
  const phrases = toPhrases(toPieces(raw));

  it("toPhrases carries one start per word", () => {
    expect(phrases.map((p) => p.wordStarts)).toEqual([[0.2, 0.6, 0.8], [2, 2.5, 2.7]]);
  });
  it("drops them for phrase-level pieces and for pieces that do not line up", () => {
    const phrase = toPhrases(toPieces(words([[" LUKSO is built", 0, 1], [" for people", 1, 2]])));
    expect(phrase[0].wordStarts).toBeUndefined();
  });
  it("joins a piece with no leading space onto the word before it", () => {
    const p = toPhrases(toPieces(words([[" don", 0, 0.2], ["'t", 0.2, 0.3], [" go", 0.4, 0.6]])));
    expect(p[0].text).toBe("don't go");
    expect(p[0].wordStarts).toEqual([0, 0.4]);
  });
  it("groupPhrases joins the times of merged phrases, and drops them if any phrase has none", () => {
    expect(groupPhrases(phrases, 1)[0].wordStarts).toEqual([0.2, 0.6, 0.8, 2, 2.5, 2.7]);
    const mixed = [phrases[0], { text: "NO TIMES", start: 3, end: 4 }];
    expect(groupPhrases(mixed, 1)[0].wordStarts).toBeUndefined();
  });

  const base = sheet([
    { start: 0, end: 4, action: A, caption: "OLD", params: {} },
    { start: 4, end: 8, action: A, caption: "OLD", params: {} },
  ]);
  it("writes wordStarts as a one-line string, one per caption word, inside the cue", () => {
    const { sheet: out } = planCues(base, phrases, { mode: "fit" });
    out.cues.forEach((c) => {
      expect(typeof c.wordStarts).toBe("string");
      const t = c.wordStarts.split(" ").map(Number);
      expect(t).toHaveLength(captionWords(c.caption).length);
      expect(t.every((x, i) => x >= c.start && x < c.end && (i === 0 || x >= t[i - 1]))).toBe(true);
    });
    // and the validator accepts the whole thing
    const v = validateCueSheet(out);
    expect(v.ok).toBe(true);
    expect(v.sheet.cues.every((c) => Array.isArray(c.wordStarts))).toBe(true);
  });
  it("clamps words that fall before their cue or after its end, and keeps them in order", () => {
    // The recogniser's word times can sit outside the cue once the cue lead and
    // the minimum cue length have moved the cuts.
    const odd = [
      { text: "AA BB", start: 0, end: 2, wordStarts: [0, 7] }, // second word far past this cue's end
      { text: "CC DD", start: 4, end: 6, wordStarts: [1, 4.5] }, // first word long before this cue starts
    ];
    const out = planCues(base, odd, { mode: "phrases" }).sheet;
    out.cues.forEach((c) => {
      const t = c.wordStarts.split(" ").map(Number);
      expect(t.every((x, i) => x >= c.start && x < c.end && (i === 0 || x >= t[i - 1]))).toBe(true);
    });
    expect(Number(out.cues[0].wordStarts.split(" ")[1])).toBeLessThan(out.cues[0].end);
    expect(Number(out.cues[1].wordStarts.split(" ")[0])).toBe(out.cues[1].start);
  });
  it("estimates word times for a caption whose word count changed, says so, and drops an old timing", () => {
    const withOld = sheet([{ start: 0, end: 4, action: A, caption: "OLD", wordStarts: "9", params: {} }]);
    const lsp = [{ text: "L S P 6 rocks", start: 0, end: 2, wordStarts: [0, 0.2, 0.4, 0.6, 1] }]; // the spelling fix turns "L S P 6" into one word
    const r = planCues(withOld, lsp, { mode: "fit" });
    expect(r.sheet.cues[0].caption).toBe("LSP6 ROCKS");
    const t = r.sheet.cues[0].wordStarts.split(" ").map(Number);
    expect(t).toHaveLength(2); // one time for LSP6, one for ROCKS, not the old "9"
    expect(t[0]).toBe(0); // the first word keeps its heard time
    expect(t[1]).toBeGreaterThan(0.5); // ROCKS comes after the longer word
    expect(t[1]).toBeLessThan(2);
    expect(r.notes.join(" ")).toMatch(/estimated word timing/);
  });
  it("removes an old timing even when the new phrases have none", () => {
    const withOld = sheet([{ start: 0, end: 4, action: A, caption: "OLD WORDS", wordStarts: "0 1", params: {} }]);
    const r = planCues(withOld, [{ text: "NEW LINE", start: 0, end: 2 }], { mode: "fit" });
    expect("wordStarts" in r.sheet.cues[0]).toBe(false);
  });
  it("does not change the other parts of the result", () => {
    const { sheet: out } = planCues(base, phrases, { mode: "fit" });
    expect(out.cues.map((c) => c.caption)).toEqual(["LUKSO IS BUILT.", "PROFILES ARE ACCOUNTS"]);
  });
});
