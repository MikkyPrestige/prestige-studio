import { describe, expect, it } from "vitest";
import { badgeFont } from "../src/studio/rigs/badge.js";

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
