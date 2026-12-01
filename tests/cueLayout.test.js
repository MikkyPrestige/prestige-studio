import { describe, expect, it } from "vitest";
import { layoutCues, rulerTicks, timeFromX, transitionSpans } from "../src/studio/cueLayout.js";

const c = (start, end, action = "A", caption = "") => ({ start, end, action, caption });

describe("layoutCues", () => {
  it("places back-to-back cues side by side in one lane, as percentages", () => {
    const { blocks, lanes, hidden } = layoutCues([c(0, 3), c(3, 12)], 12);
    expect(lanes).toBe(1);
    expect(hidden).toEqual([]);
    expect(blocks.map((b) => [b.left, b.width, b.lane])).toEqual([[0, 25, 0], [25, 75, 0]]);
  });
  it("stacks overlapping cues in separate lanes and reuses a lane when free", () => {
    const { blocks, lanes } = layoutCues([c(0, 5), c(3, 8), c(5, 9), c(8, 10)], 10);
    expect(blocks.map((b) => b.lane)).toEqual([0, 1, 0, 1]);
    expect(lanes).toBe(2);
  });
  it("keeps results in the cues' own order even when the list is unsorted", () => {
    const { blocks } = layoutCues([c(6, 9, "LATE"), c(0, 3, "EARLY")], 9);
    expect(blocks.map((b) => b.action)).toEqual(["LATE", "EARLY"]);
    expect(blocks.map((b) => b.index)).toEqual([0, 1]);
  });
  it("clips a cue that runs past the duration and flags it", () => {
    const { blocks } = layoutCues([c(8, 14)], 10);
    expect(blocks[0]).toMatchObject({ end: 10, left: 80, width: 20, cutOff: true });
  });
  it("lists cues that start after the end instead of drawing them", () => {
    const r = layoutCues([c(0, 5), c(10, 12), c(12, 14)], 10);
    expect(r.blocks).toHaveLength(1);
    expect(r.hidden).toEqual([1, 2]);
  });
  it("copes with junk: empty, non-arrays, missing numbers, bad duration", () => {
    expect(layoutCues([], 5)).toEqual({ blocks: [], lanes: 1, hidden: [] });
    expect(layoutCues(null, 5).blocks).toEqual([]);
    expect(layoutCues([{ action: "X" }, null, c(0, 1)], 5).blocks).toHaveLength(1);
    expect(layoutCues([c(0, 1)], 0).blocks[0].width).toBe(100);
    expect(layoutCues([c(0, 1)], NaN).blocks).toHaveLength(1);
  });
  it("never produces a negative width", () => {
    expect(layoutCues([c(2, 1)], 10).blocks[0].width).toBe(0);
  });
  it("gives a non-string caption and action safe values", () => {
    const b = layoutCues([{ start: 0, end: 1, action: 5, caption: 7 }], 2).blocks[0];
    expect(b.action).toBe("5");
    expect(b.caption).toBe("");
  });
});

describe("transitionSpans", () => {
  it("shades only cues that ease in from something, clipped to the clip", () => {
    const cue = {};
    const spans = transitionSpans([
      { cue, hasPrev: false, from: 0, duration: 0.5 },
      { cue, hasPrev: true, from: 3, duration: 0.5 },
      { cue, hasPrev: true, from: 6, duration: 0 },
      { cue: null, hasPrev: true, from: 8, duration: 0.5 },
      { cue, hasPrev: true, from: 9.8, duration: 0.5 },
    ], 10);
    expect(spans.map((s) => [+s.left.toFixed(6), +s.width.toFixed(6)])).toEqual([[30, 5], [98, 2]]);
  });
});

describe("rulerTicks", () => {
  it("uses 1 s steps for short clips and wider steps for long ones", () => {
    expect(rulerTicks(6).map((t) => t.time)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(rulerTicks(12).map((t) => t.time)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(rulerTicks(60).length).toBeLessThanOrEqual(9);
  });
  it("labels and positions ticks", () => {
    const t = rulerTicks(12);
    expect(t[1]).toMatchObject({ time: 2, label: "2s" });
    expect(t[6].left).toBe(100);
    expect(rulerTicks(150).some((x) => x.label.includes(":"))).toBe(true);
  });
  it("handles bad durations", () => {
    expect(rulerTicks(0).length).toBeGreaterThan(0);
    expect(rulerTicks(NaN).length).toBeGreaterThan(0);
  });
});

describe("timeFromX", () => {
  it("maps a pixel to a time and clamps to the track", () => {
    expect(timeFromX(50, 200, 12)).toBe(3);
    expect(timeFromX(-10, 200, 12)).toBe(0);
    expect(timeFromX(500, 200, 12)).toBe(12);
    expect(timeFromX(10, 0, 12)).toBe(0);
  });
});
