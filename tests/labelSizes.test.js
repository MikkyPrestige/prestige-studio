import { describe, expect, it } from "vitest";
import { badgeLayout } from "../src/studio/rigs/badge.js";
import { BADGE_DEFAULTS } from "../src/studio/paramSpecs.js";
import { TEMPLATES } from "../src/studio/templates.js";

// A bold sans-serif label measures about 0.6 of its font size per letter (roughly, from the
// longest LUKSO labels in a browser), so this stands in for the canvas in a test with no browser.
const measure = (font, text) => text.length * 0.6 * Number(/(\d+)px/.exec(font)[1]);
const px = (font) => Number(/(\d+)px/.exec(font)[1]);

const labels = [];
for (const t of TEMPLATES.filter((x) => x.group === "LUKSO")) {
  for (const cue of t.sheet.cues) {
    const d = BADGE_DEFAULTS[cue.action] || {};
    const main = cue.params?.label ?? d.label;
    const others = cue.params?.labels ?? d.labels ?? [];
    if (main) labels.push({ where: `${t.id} ${cue.action} main`, text: main.toUpperCase(), variant: "primary" });
    others.forEach((l, i) => labels.push({ where: `${t.id} ${cue.action} #${i + 2}`, text: l.toUpperCase(), variant: "secondary" }));
  }
}

describe("built-in LUKSO label sizes", () => {
  it("finds the labels it is meant to check", () => {
    expect(labels.length).toBeGreaterThan(150);
  });
  it("no built-in LUKSO label is drawn below 32 px; a long one wraps at 36 px instead", () => {
    for (const l of labels) {
      const lay = badgeLayout(l.text, l.variant, measure);
      expect(px(lay.font), `${l.where}: ${l.text}`).toBeGreaterThanOrEqual(32);
      expect(lay.lines.join(" "), l.where).toBe(l.text);
    }
  });
  it("wrapping stays rare: at most six labels", () => {
    const wrapped = labels.filter((l) => badgeLayout(l.text, l.variant, measure).lines.length > 1);
    expect(wrapped.length, wrapped.map((l) => l.text).join(" | ")).toBeLessThanOrEqual(6);
  });
});
