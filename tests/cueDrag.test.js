import { describe, expect, it } from "vitest";
import { MIN_LEN, applyEdits, dragEdge, nudgeEdge } from "../src/studio/cueDrag.js";

const c = (start, end) => ({ start, end });
const T = (o) => dragEdge({ duration: 12, ...o });

describe("dragEdge", () => {
  it("moves the end of a lone cue and rounds to the grid", () => {
    const r = T({ cues: [c(0, 3)], index: 0, edge: "end", time: 4.527 });
    expect(r.edits).toEqual([{ index: 0, start: 0, end: 4.55 }]);
    expect(r.snapped).toBe(false);
  });
  it("moves a shared cut: both neighbours follow", () => {
    const r = T({ cues: [c(0, 4), c(4, 8)], index: 0, edge: "end", time: 5 });
    expect(r.joint).toBe(true);
    expect(r.edits).toEqual([{ index: 0, start: 0, end: 5 }, { index: 1, start: 5, end: 8 }]);
    const r2 = T({ cues: [c(0, 4), c(4, 8)], index: 1, edge: "start", time: 3 });
    expect(r2.edits).toEqual([{ index: 1, start: 3, end: 8 }, { index: 0, start: 0, end: 3 }]);
  });
  it("never shrinks a cue (or its partner) below the minimum", () => {
    const r = T({ cues: [c(0, 4), c(4, 8)], index: 0, edge: "end", time: 7.9 });
    expect(r.time).toBeCloseTo(8 - MIN_LEN, 5);
    const r2 = T({ cues: [c(0, 4), c(4, 8)], index: 0, edge: "end", time: -5 });
    expect(r2.time).toBeCloseTo(MIN_LEN, 5);
  });
  it("keeps the start inside the clip and the end inside the duration", () => {
    expect(T({ cues: [c(1, 4)], index: 0, edge: "start", time: -3 }).time).toBe(0);
    expect(T({ cues: [c(1, 4)], index: 0, edge: "end", time: 99 }).time).toBe(12);
  });
  it("snaps to another cue's edge, the clip end or the playhead within the window", () => {
    const cues = [c(0, 3), c(5, 8)];
    expect(T({ cues, index: 0, edge: "end", time: 4.9, snapWindow: 0.2 })).toMatchObject({ time: 5, snapped: true });
    expect(T({ cues, index: 1, edge: "end", time: 11.9, snapWindow: 0.2 })).toMatchObject({ time: 12, snapped: true });
    expect(T({ cues, index: 0, edge: "end", time: 3.9, snapWindow: 0.2, points: [4] })).toMatchObject({ time: 4, snapped: true });
    expect(T({ cues, index: 0, edge: "end", time: 4.5, snapWindow: 0.2 }).snapped).toBe(false);
  });
  it("picks the nearest of several snap points", () => {
    const r = T({ cues: [c(0, 2), c(4.1, 6), c(4.3, 7)], index: 0, edge: "end", time: 4.25, snapWindow: 0.3 });
    expect(r.time).toBe(4.3);
  });
  it("does not snap to a point outside what the cue may be", () => {
    // 0.1 is closest but would shrink the cue below the minimum
    const r = T({ cues: [c(0, 3)], index: 0, edge: "end", time: 0.12, snapWindow: 0.5 });
    expect(r.time).toBeGreaterThanOrEqual(MIN_LEN);
  });
  it("overlapping cues are not treated as a shared cut", () => {
    const r = T({ cues: [c(0, 5), c(3, 8)], index: 0, edge: "end", time: 6 });
    expect(r.joint).toBe(false);
    expect(r.edits).toHaveLength(1);
  });
  it("returns no edits for bad input or an impossible move", () => {
    expect(T({ cues: [c(0, 3)], index: 4, edge: "end", time: 1 }).edits).toEqual([]);
    expect(T({ cues: [c(0, 3)], index: 0, edge: "end", time: NaN }).edits).toEqual([]);
    expect(T({ cues: [c(0, 0.2), c(0.2, 0.4)], index: 0, edge: "end", time: 0.3 }).edits).toEqual([]);
  });
  it("does not mutate its input", () => {
    const cues = [c(0, 4), c(4, 8)];
    T({ cues, index: 0, edge: "end", time: 5 });
    expect(cues).toEqual([c(0, 4), c(4, 8)]);
  });
});

describe("nudgeEdge", () => {
  it("moves by exactly the step, without grid rounding to 0.05", () => {
    const r = nudgeEdge({ cues: [c(0, 3.02)], index: 0, edge: "end", delta: 0.1, duration: 12 });
    expect(r.time).toBe(3.12);
  });
  it("stops at the limits", () => {
    expect(nudgeEdge({ cues: [c(0, 12)], index: 0, edge: "end", delta: 0.5, duration: 12 }).time).toBe(12);
  });
});

describe("applyEdits", () => {
  const text = JSON.stringify({ title: "T", duration: 10, cues: [{ start: 0, end: 5, action: "A", caption: "x" }, { start: 5, end: 10, action: "B" }] }, null, 2);
  it("changes only the times and keeps everything else", () => {
    const out = JSON.parse(applyEdits(text, [{ index: 0, start: 0, end: 4 }, { index: 1, start: 4, end: 10 }], { 0: "A", 1: "B" }));
    expect(out.cues[0]).toEqual({ start: 0, end: 4, action: "A", caption: "x" });
    expect(out.cues[1]).toEqual({ start: 4, end: 10, action: "B" });
    expect(out.title).toBe("T");
  });
  it("refuses invalid JSON, a missing cue, or a mismatched action", () => {
    expect(applyEdits("{ nope", [{ index: 0, start: 0, end: 1 }])).toBeNull();
    expect(applyEdits(text, [{ index: 9, start: 0, end: 1 }])).toBeNull();
    expect(applyEdits(text, [{ index: 0, start: 0, end: 1 }], { 0: "WRONG" })).toBeNull();
    expect(applyEdits(text, [])).toBeNull();
    expect(applyEdits("[]", [{ index: 0, start: 0, end: 1 }])).toBeNull();
  });
  it("is all or nothing", () => {
    expect(applyEdits(text, [{ index: 0, start: 0, end: 1 }, { index: 9, start: 0, end: 1 }])).toBeNull();
  });
});
