import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { drawThumbnail, layoutTitle, planThumbnail, thumbName } from "../src/studio/thumbnail.js";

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
    for (const l of lines) expect(measure(px, l.join(" "))).toBeLessThanOrEqual(860);
    expect(lines.length * px * 1.02).toBeLessThanOrEqual(500);
  });

  it("makes a long title smaller and follows the chosen size", () => {
    expect(layoutTitle("a very long title with far too many words to sit at full size", measure).px).toBeLessThan(128);
    expect(layoutTitle("Hi", measure, 0.6).px).toBe(77);
  });

  it("widens the column for a long word, and more when stacked", () => {
    const small = layoutTitle("ARCHITECTURE", measure, 0.6);
    const big = layoutTitle("ARCHITECTURE", measure, 1.6);
    expect(big.px).toBeGreaterThan(small.px);
    expect(big.capped).toBe(true);
    expect(layoutTitle("ARCHITECTURE", measure, 1.6, "stacked").px).toBeGreaterThan(big.px);
  });

  it("puts the last word in the accent and the small line under it", () => {
    const texts = draw({ title: "Claiming The Throne", line: "Prestige", accent: "#D4AF37" });
    expect(texts.filter((t) => t.colour === "#D4AF37").map((t) => t.text)).toEqual(["THRONE"]);
    expect(texts.at(-1)).toMatchObject({ text: "PRESTIGE", y: 640 });
  });

  it("leaves the small line out when empty", () => {
    expect(draw({ title: "One", line: "  " }).map((t) => t.text)).toEqual(["ONE"]);
  });

  const ctx = { measureText: (s) => ({ width: s.length * 60 }) };

  it("leaves the rig only the room beside or above the title", () => {
    const title = "Claiming The Throne";
    const side = planThumbnail(ctx, { title });
    const rigLeft = (0.5 + side.framing.shiftX - side.framing.halfWidth) * 1280;
    expect(rigLeft).toBeGreaterThanOrEqual(70 + side.widest);
    const under = planThumbnail(ctx, { title, line: "Prestige", layout: "stacked" });
    const rigBottom = (0.5 + under.framing.shiftY + under.framing.halfHeight) * 720;
    expect(rigBottom).toBeLessThanOrEqual(under.top - under.step / 2);
  });

  it("sizes the small line, without letting it run off its column", () => {
    expect(planThumbnail(ctx, { title: "One", line: "x", lineScale: 2 }).linePx).toBe(80);
    expect(planThumbnail(ctx, { title: "One", line: "a".repeat(30), lineScale: 2 }).linePx).toBeLessThan(80);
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
