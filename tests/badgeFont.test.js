import { describe, expect, it } from "vitest";
import { badgeFont, badgeLayout } from "../src/studio/rigs/badge.js";

// Width of a label if every letter were 24 px wide at 42 px, scaled with the font size.
const measure = (font, text) => text.length * 0.57 * Number(/(\d+)px/.exec(font)[1]);
const px = (font) => Number(/(\d+)px/.exec(font)[1]);

describe("badge text size", () => {
  it("short labels get the full size, bigger than the old 34 px and 29 px", () => {
    expect(px(badgeFont("ONE ACCOUNT", "primary", measure))).toBe(44);
    expect(px(badgeFont("YOU SIGN", "secondary", measure))).toBe(42);
  });
  it("a long label shrinks until it fits the box, never below the minimum", () => {
    const long = px(badgeFont("MANY KEYS, ONE ACCOUNT", "secondary", measure));
    expect(long).toBeLessThan(42);
    expect(long).toBeGreaterThan(24);
    expect(measure(`600 ${long}px x`, "MANY KEYS, ONE ACCOUNT")).toBeLessThanOrEqual(520);
    expect(px(badgeFont("X".repeat(80), "secondary", measure))).toBe(24);
  });
  it("keeps weights (primary 700, others 600) and copes with a measure that gives no number", () => {
    expect(badgeFont("A", "primary", measure)).toMatch(/^700 /);
    expect(badgeFont("A", "muted", measure)).toMatch(/^600 /);
    expect(px(badgeFont("A".repeat(40), "secondary", () => undefined))).toBe(42);
  });
});

describe("badge layout: long labels wrap instead of shrinking too far", () => {
  const layout = (text, variant = "secondary") => badgeLayout(text, variant, measure);
  it("a label that fits at a normal size stays on one line, at the same size as before", () => {
    const l = layout("YOU SIGN");
    expect(l.lines).toEqual(["YOU SIGN"]);
    expect(l.font).toBe(badgeFont("YOU SIGN", "secondary", measure));
    const mid = layout("MANY KEYS, ONE ACCOUNT");
    expect(mid.lines).toEqual(["MANY KEYS, ONE ACCOUNT"]);
  });
  it("a label that would shrink to 32 px or less keeps every word and goes on two lines at 36 px", () => {
    const text = "PERMISSIONS, ALLOWED CALLS EVERY TIME";
    expect(px(badgeFont(text, "secondary", measure))).toBeLessThanOrEqual(32);
    const l = layout(text);
    expect(l.lines.length).toBe(2);
    expect(l.lines.join(" ")).toBe(text);
    expect(px(l.font)).toBe(36);
    for (const line of l.lines) expect(measure(l.font, line)).toBeLessThanOrEqual(520);
  });
  it("splits at the space that keeps the longer line shortest", () => {
    const l = layout("STEP ONE: TRANSFEROWNER AND MORE WORDS HERE");
    const widest = Math.max(...l.lines.map((x) => measure(l.font, x)));
    const words = "STEP ONE: TRANSFEROWNER AND MORE WORDS HERE".split(" ");
    for (let k = 1; k < words.length; k++) {
      const w = Math.max(measure(l.font, words.slice(0, k).join(" ")), measure(l.font, words.slice(k).join(" ")));
      expect(widest).toBeLessThanOrEqual(w);
    }
  });
  it("keeps the weight, and falls back to one line when two lines cannot fit or there is one word", () => {
    expect(layout("PERMISSIONS, ALLOWED CALLS EVERY TIME", "primary").font).toMatch(/^700 /);
    const one = layout("X".repeat(80));
    expect(one.lines).toEqual(["X".repeat(80)]);
    expect(px(one.font)).toBe(24);
    expect(layout("A".repeat(40), "secondary").lines.length).toBe(1);
  });
  it("copes with a measure that gives no number", () => {
    const l = badgeLayout("A B C D E F G H I J K L M N O P Q R S T U V W X Y Z", "secondary", () => undefined);
    expect(l.lines.length).toBe(1);
  });
});
