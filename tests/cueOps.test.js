import { describe, expect, it } from "vitest";
import {
  NEW_CUE_SEC,
  applyCueOp,
  cueIndexAt,
  planAdd,
  planDelete,
  planSplit,
  suggestAction,
} from "../src/studio/cueOps.js";
import { MIN_LEN } from "../src/studio/cueDrag.js";

const A = "LUKSO_NETWORK";
const B = "UP_PROFILE_HUB";
const C = "KEY_MANAGER_GATE";
const cue = (start, end, action = A, extra = {}) => ({ start, end, action, ...extra });
const sheetText = (cues, extra = {}) => JSON.stringify({ title: "T", duration: 12, ...extra, cues }, null, 2);
// What the strip holds: the same cues with caption and params filled in.
const snap = (cues) => cues.map((c) => ({ caption: "", params: {}, ...c }));

describe("cueIndexAt", () => {
  const cues = [cue(0, 4), cue(4, 8)];
  it("uses half-open cues: a cut belongs to the cue that starts there", () => {
    expect(cueIndexAt(cues, 3.99)).toBe(0);
    expect(cueIndexAt(cues, 4)).toBe(1);
    expect(cueIndexAt(cues, 8)).toBe(-1);
  });
  it("returns the first listed cue where cues overlap", () => {
    expect(cueIndexAt([cue(0, 6), cue(2, 4)], 3)).toBe(0);
  });
});

describe("planAdd", () => {
  const P = (o) => planAdd({ duration: 12, ...o });
  it("fills NEW_CUE_SEC from the playhead when there is room", () => {
    expect(P({ cues: [cue(0, 4)], time: 5 })).toEqual({ ok: true, type: "add", start: 5, end: 5 + NEW_CUE_SEC, at: 1 });
  });
  it("stops at the next cue, and uses what is left of a small gap", () => {
    expect(P({ cues: [cue(0, 4), cue(6.5, 9)], time: 5 })).toMatchObject({ start: 5, end: 6.5, at: 1 });
  });
  it("stops at the end of the clip", () => {
    expect(P({ cues: [cue(0, 4)], time: 11 })).toMatchObject({ start: 11, end: 12 });
  });
  it("places a cue starting exactly where one ends", () => {
    expect(P({ cues: [cue(0, 4), cue(8, 12)], time: 4 })).toMatchObject({ start: 4, end: 6, at: 1 });
  });
  it("inserts in time order, before the first later cue", () => {
    expect(P({ cues: [cue(0, 2), cue(8, 10)], time: 3 }).at).toBe(1);
    expect(P({ cues: [cue(5, 7)], time: 1 }).at).toBe(0);
    expect(P({ cues: [cue(0, 2)], time: 3 }).at).toBe(1);
  });
  it("rounds the start to 10 ms", () => {
    expect(P({ cues: [cue(0, 1)], time: 3.1234 })).toMatchObject({ start: 3.12 });
  });
  it("refuses inside a cue, naming it", () => {
    const r = P({ cues: [cue(0, 4), cue(4, 8)], time: 5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/inside cue 2/);
  });
  it("refuses when the free gap is shorter than the minimum", () => {
    const r = P({ cues: [cue(0, 4), cue(4.2, 8)], time: 4 });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/0\.20s/);
    expect(P({ cues: [cue(0, 11.8)], time: 11.8 }).ok).toBe(false);
  });
  it("refuses at the end of the clip and for a bad time", () => {
    expect(P({ cues: [cue(0, 4)], time: 12 }).ok).toBe(false);
    expect(P({ cues: [cue(0, 4)], time: NaN }).ok).toBe(false);
    expect(planAdd({ cues: [], time: 1, duration: 0 }).ok).toBe(false);
  });
  it("allows a gap of exactly the minimum", () => {
    expect(P({ cues: [cue(0, 4), cue(4.3, 8)], time: 4 })).toMatchObject({ ok: true, end: 4.3 });
  });
  it("ignores cues that start after the clip ends", () => {
    expect(P({ cues: [cue(0, 4), cue(20, 22)], time: 10 })).toMatchObject({ start: 10, end: 12 });
  });
});

describe("planSplit", () => {
  const P = (o) => planSplit(o);
  it("splits the cue under the playhead", () => {
    expect(P({ cues: [cue(0, 4), cue(4, 8)], time: 6 })).toEqual({ ok: true, type: "split", index: 1, time: 6 });
  });
  it("refuses in a gap", () => {
    const r = P({ cues: [cue(0, 4), cue(6, 8)], time: 5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/No cue/);
  });
  it("needs MIN_LEN on both sides", () => {
    expect(P({ cues: [cue(0, 4)], time: 0.2 }).ok).toBe(false);
    expect(P({ cues: [cue(0, 4)], time: 3.8 }).ok).toBe(false);
    expect(P({ cues: [cue(0, 4)], time: MIN_LEN }).ok).toBe(true);
    expect(P({ cues: [cue(0, 4)], time: 4 - MIN_LEN }).ok).toBe(true);
  });
  it("judges the rounded time, so 3.996 is the end of a cue that ends at 4", () => {
    expect(P({ cues: [cue(0, 4)], time: 3.996 }).ok).toBe(false);
  });
});

describe("planDelete", () => {
  it("targets the cue under the playhead and carries the clip length", () => {
    expect(planDelete({ cues: [cue(0, 4), cue(4, 8)], time: 5, duration: 8 })).toEqual({ ok: true, type: "delete", index: 1, duration: 8 });
  });
  it("refuses in a gap and for the only cue", () => {
    expect(planDelete({ cues: [cue(0, 2), cue(5, 8)], time: 3, duration: 8 }).ok).toBe(false);
    const r = planDelete({ cues: [cue(0, 8)], time: 3, duration: 8 });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/at least one cue/);
  });
});

describe("suggestAction", () => {
  const cues = [cue(0, 3, A), cue(3, 6, B), cue(8, 10, C)];
  it("takes the action of the cue that started most recently", () => {
    expect(suggestAction(cues, 7)).toBe(B);
    expect(suggestAction(cues, 11)).toBe(C);
  });
  it("falls back to the next cue, then to the fallback", () => {
    expect(suggestAction([cue(5, 8, C)], 1)).toBe(C);
    expect(suggestAction([], 1, A)).toBe(A);
  });
});

describe("applyCueOp: add", () => {
  const cues = [cue(0, 3, A, { caption: "one", params: {} }), cue(6, 9, B)];
  const text = sheetText(cues);
  const plan = (o = {}) => ({ ...planAdd({ cues: snap(cues), time: 3.5, duration: 12 }), action: C, ...o });

  it("inserts the cue in time order and changes nothing else", () => {
    const r = applyCueOp(text, plan(), snap(cues));
    const out = JSON.parse(r.text);
    expect(out.cues).toHaveLength(3);
    expect(out.cues[0]).toEqual(cues[0]);
    expect(out.cues[1]).toEqual({ start: 3.5, end: 5.5, action: C });
    expect(out.cues[2]).toEqual(cues[1]);
    expect(out.title).toBe("T");
    expect(out.duration).toBe(12);
    expect(r.message).toMatch(/Added cue 2: KEY_MANAGER_GATE, 3\.50s to 5\.50s/);
  });
  it("stores a trimmed caption only when there is one", () => {
    expect(JSON.parse(applyCueOp(text, plan({ caption: "  Hello  " }), snap(cues)).text).cues[1].caption).toBe("Hello");
    expect("caption" in JSON.parse(applyCueOp(text, plan({ caption: "   " }), snap(cues)).text).cues[1]).toBe(false);
  });
  it("needs an action", () => {
    expect(applyCueOp(text, plan({ action: "" }), snap(cues)).error).toMatch(/Choose an action/);
    expect(applyCueOp(text, plan({ action: undefined }), snap(cues)).error).toMatch(/Choose an action/);
  });
  it("refuses an action the validator does not know, writing nothing", () => {
    const r = applyCueOp(text, plan({ action: "NOT_A_RIG" }), snap(cues));
    expect(r.error).toMatch(/nothing was changed/);
    expect(r.text).toBeUndefined();
  });
  it("keeps the other cues' params and captions", () => {
    const withParams = [cue(0, 3, A, { params: { speed: 2 } }), cue(6, 9, B, { caption: "x" })];
    const out = JSON.parse(applyCueOp(sheetText(withParams), plan(), snap(withParams)).text);
    expect(out.cues[0].params).toEqual({ speed: 2 });
    expect(out.cues[2].caption).toBe("x");
  });
});

describe("applyCueOp: split", () => {
  it("makes two cues that meet at the cut and keep the action and caption", () => {
    const cues = [cue(0, 6, A, { caption: "hello", params: { speed: 1.5, label: "x" } }), cue(6, 12, B)];
    const out = JSON.parse(applyCueOp(sheetText(cues), planSplit({ cues: snap(cues), time: 2.5 }), snap(cues)).text);
    expect(out.cues).toHaveLength(3);
    expect(out.cues[0]).toEqual({ start: 0, end: 2.5, action: A, caption: "hello", params: { speed: 1.5, label: "x" } });
    expect(out.cues[1]).toEqual({ start: 2.5, end: 6, action: A, caption: "hello", params: { speed: 1.5, label: "x" } });
    expect(out.cues[2]).toEqual(cues[1]);
  });
  it("does not hand the original's transition to the second half", () => {
    const cues = [cue(0, 6, A, { params: { transition: 1.2, speed: 2 } })];
    const out = JSON.parse(applyCueOp(sheetText(cues), planSplit({ cues: snap(cues), time: 3 }), snap(cues)).text);
    expect(out.cues[0].params).toEqual({ transition: 1.2, speed: 2 });
    expect(out.cues[1].params).toEqual({ speed: 2 });
  });
  it("does not add a params key that was not there", () => {
    const cues = [cue(0, 6, A)];
    const out = JSON.parse(applyCueOp(sheetText(cues), planSplit({ cues: snap(cues), time: 3 }), snap(cues)).text);
    expect("params" in out.cues[1]).toBe(false);
  });
  it("copies params deeply: editing one half's labels leaves the other alone", () => {
    const cues = [cue(0, 6, "LUKSO_NETWORK", { params: { labels: ["a", "b"] } })];
    const out = JSON.parse(applyCueOp(sheetText(cues), planSplit({ cues: snap(cues), time: 3 }), snap(cues)).text);
    out.cues[1].params.labels.push("c");
    expect(out.cues[0].params.labels).toEqual(["a", "b"]);
  });
  it("splits a cue in the middle of the list and keeps the order", () => {
    const cues = [cue(0, 4, A), cue(4, 8, B), cue(8, 12, C)];
    const out = JSON.parse(applyCueOp(sheetText(cues), planSplit({ cues: snap(cues), time: 6 }), snap(cues)).text);
    expect(out.cues.map((c) => [c.start, c.end, c.action])).toEqual([[0, 4, A], [4, 6, B], [6, 8, B], [8, 12, C]]);
  });
  it("says what it did", () => {
    const cues = [cue(0, 6)];
    expect(applyCueOp(sheetText(cues), planSplit({ cues: snap(cues), time: 2.5 }), snap(cues)).message).toBe("Split cue 1 at 2.50s into cues 1 and 2.");
  });
});

describe("applyCueOp: delete", () => {
  it("removes only that cue", () => {
    const cues = [cue(0, 4, A), cue(4, 8, B), cue(8, 12, C)];
    const r = applyCueOp(sheetText(cues), planDelete({ cues: snap(cues), time: 5, duration: 12 }), snap(cues));
    expect(JSON.parse(r.text).cues).toEqual([cues[0], cues[2]]);
    expect(r.message).toMatch(/Deleted cue 2 \(UP_PROFILE_HUB\)/);
  });
  it("keeps the clip length when no duration is declared and the last cue goes", () => {
    const cues = [cue(0, 4, A), cue(4, 12, B)];
    const text = JSON.stringify({ title: "T", cues }, null, 2);
    const out = JSON.parse(applyCueOp(text, planDelete({ cues: snap(cues), time: 5, duration: 12 }), snap(cues)).text);
    expect(out.duration).toBe(12);
    expect(Object.keys(out)).toEqual(["title", "duration", "cues"]);
  });
  it("does not add a duration when the clip length does not change, or one is declared", () => {
    const cues = [cue(0, 4, A), cue(4, 12, B)];
    const noDur = JSON.stringify({ cues }, null, 2);
    expect("duration" in JSON.parse(applyCueOp(noDur, planDelete({ cues: snap(cues), time: 1, duration: 12 }), snap(cues)).text)).toBe(false);
    const declared = sheetText(cues, { duration: 20 });
    expect(JSON.parse(applyCueOp(declared, planDelete({ cues: snap(cues), time: 5, duration: 20 }), snap(cues)).text).duration).toBe(20);
  });
  it("never deletes the only cue", () => {
    const cues = [cue(0, 4)];
    const r = applyCueOp(sheetText(cues), { ok: true, type: "delete", index: 0, duration: 4 }, snap(cues));
    expect(r.error).toBeTruthy();
  });
});

describe("applyCueOp: safety", () => {
  const cues = [cue(0, 4, A), cue(4, 8, B)];
  const text = sheetText(cues);
  const split = planSplit({ cues: snap(cues), time: 2 });

  it("refuses text that is not valid JSON or has no cues", () => {
    expect(applyCueOp("{ nope", split, snap(cues)).error).toMatch(/no longer matches/);
    expect(applyCueOp("[]", split, snap(cues)).error).toMatch(/no longer matches/);
  });
  it("refuses when the editor text has drifted from the timeline", () => {
    const moved = sheetText([cue(0, 5, A), cue(5, 8, B)]);
    expect(applyCueOp(moved, split, snap(cues)).error).toMatch(/Apply it first/);
    const longer = sheetText([cue(0, 4.5, A), cue(4, 8, B)]); // only an end time differs
    expect(applyCueOp(longer, split, snap(cues)).error).toMatch(/Apply it first/);
    const reordered = sheetText([cue(0, 4, B), cue(4, 8, A)]);
    expect(applyCueOp(reordered, split, snap(cues)).error).toMatch(/Apply it first/);
    const extra = sheetText([...cues, cue(8, 10, C)]);
    expect(applyCueOp(extra, split, snap(cues)).error).toMatch(/Apply it first/);
  });
  it("carries a plan's own refusal through as the error", () => {
    const r = applyCueOp(text, planSplit({ cues: snap(cues), time: 4.1 }), snap(cues));
    expect(r.error).toMatch(/can't be split here/);
  });
  it("refuses a malformed plan", () => {
    expect(applyCueOp(text, null, snap(cues)).error).toBeTruthy();
    expect(applyCueOp(text, { ok: true, type: "explode" }, snap(cues)).error).toBeTruthy();
    expect(applyCueOp(text, { ok: true, type: "split", index: 0, time: 9 }, snap(cues)).error).toBeTruthy();
    expect(applyCueOp(text, { ok: true, type: "delete", index: 7, duration: 8 }, snap(cues)).error).toBeTruthy();
    expect(applyCueOp(text, { ok: true, type: "add", start: 1, end: 2, at: 9, action: A }, snap(cues)).error).toBeTruthy();
  });
  it("refuses to write when the sheet already has an unrelated error", () => {
    const broken = JSON.stringify({ title: "T", duration: 12, cues: [{ ...cues[0], params: { speed: "fast" } }, cues[1]] }, null, 2);
    const r = applyCueOp(broken, split, snap(cues));
    expect(r.error).toMatch(/nothing was changed/);
    expect(r.error).toMatch(/speed/);
  });
  it("does not change its inputs", () => {
    const s = snap(cues);
    const before = JSON.stringify(s);
    applyCueOp(text, split, s);
    expect(JSON.stringify(s)).toBe(before);
    expect(text).toBe(sheetText(cues));
  });
  it("every result passes the validator, for all three operations", async () => {
    const { validateCueSheet } = await import("../src/studio/validate.js");
    const base = [cue(0, 4, A), cue(6, 10, B)];
    const t = sheetText(base);
    const s = snap(base);
    const outs = [
      applyCueOp(t, { ...planAdd({ cues: s, time: 4.5, duration: 12 }), action: C }, s),
      applyCueOp(t, planSplit({ cues: s, time: 2 }), s),
      applyCueOp(t, planDelete({ cues: s, time: 7, duration: 12 }), s),
    ];
    for (const o of outs) expect(validateCueSheet(o.text).ok).toBe(true);
  });
});
