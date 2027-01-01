import { describe, expect, it } from "vitest";
import { extendToSong, songLeftOver } from "../src/studio/songEnd.js";
import { loadCueSheet } from "../src/studio/schema.js";

const sheet = { title: "X", accent: "#D4AF37", duration: 20, cues: [{ start: 0, end: 20, action: "VINYL_RECORD", caption: "LAST LINE" }] };

describe("a song longer than its sheet", () => {
  it("is noticed, but not for a clip or a second or so", () => {
    expect(songLeftOver(sheet, 40)).toBe(20);
    expect(songLeftOver(sheet, 21)).toBe(0);
    expect(songLeftOver(sheet, 15)).toBe(0);
    expect(songLeftOver({ ...sheet, audioStart: 30 }, 200)).toBe(0);
  });
  it("is played out with visuals and no words, on a sheet that loads", () => {
    const next = extendToSong(sheet, 40);
    const added = next.cues.slice(1);
    expect(next.duration).toBe(40);
    expect(added.length).toBeGreaterThan(1);
    expect(added[0].start).toBe(20);
    expect(added.at(-1).end).toBe(40);
    expect(added.every((c) => !c.caption && c.action !== "VINYL_RECORD")).toBe(true);
    const loaded = loadCueSheet(JSON.stringify(next));
    expect(loaded.errors).toEqual([]);
    expect(loaded.warnings).toEqual([]);
    expect(sheet.cues.length).toBe(1);
  });
});
