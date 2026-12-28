import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { drawThumbnail, layoutTitle, thumbName } from "../src/studio/thumbnail.js";

const measure = (px, s) => s.length * px * 0.75;

function draw(options) {
  const texts = [];
  const ctx = {
    save() {}, restore() {}, fillRect() {}, strokeText() {}, drawImage() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    measureText: (s) => ({ width: s.length * 60 }),
    fillText(text, x, y) { texts.push({ text, x, y, colour: this.fillStyle }); },
  };
  drawThumbnail(ctx, options);
  return texts;
}

describe("thumbnail", () => {
  it("stacks the title and keeps it inside its space", () => {
    const { px, lines } = layoutTitle("Claiming The Throne", measure);
    expect(lines.map((l) => l.join(" "))).toEqual(["CLAIMING", "THE", "THRONE"]);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(measure(px, l.join(" "))).toBeLessThanOrEqual(660);
    expect(lines.length * px * 1.02).toBeLessThanOrEqual(470);
  });

  it("makes a long title smaller and follows the chosen size", () => {
    expect(layoutTitle("a very long title with far too many words to sit at full size", measure).px).toBeLessThan(128);
    expect(layoutTitle("Hi", measure, 0.6).px).toBe(77);
  });

  it("puts the last word in the accent and the small line under it", () => {
    const texts = draw({ title: "Claiming The Throne", line: "Prestige", accent: "#D4AF37" });
    expect(texts.filter((t) => t.colour === "#D4AF37").map((t) => t.text)).toEqual(["THRONE"]);
    expect(texts.at(-1)).toMatchObject({ text: "PRESTIGE", y: 630 });
  });

  it("leaves the small line out when empty", () => {
    expect(draw({ title: "One", line: "  " }).map((t) => t.text)).toEqual(["ONE"]);
  });

  it("names the file after the title", () => {
    expect(thumbName("Claiming The Throne!")).toBe("claiming-the-throne-thumbnail.png");
    expect(thumbName("")).toBe("video-thumbnail.png");
  });

  it("puts the stage back after taking the still", () => {
    const stage = readFileSync("src/studio/stage.js", "utf8");
    const body = stage.slice(stage.indexOf("captureStill("), stage.indexOf("// Frees the big"));
    for (const step of ["this.camera.clearViewOffset()", "this.zoomTrim = 1", "this.setFormat(before)"]) expect(body).toContain(step);
  });
});
