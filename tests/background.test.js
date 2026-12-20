import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { PrestigeStage } from "../src/studio/stage.js";
import {
  BACKGROUNDS,
  DEFAULT_BACKGROUND,
  LEVELS,
  backgroundAt,
  backgroundPixels,
  fogColour,
  luminance,
  resolveBackground,
  spot,
  tintAt,
} from "../src/studio/background.js";

const ACCENTS = { gold: "#D4AF37", pink: "#FF2975", cyan: "#3DD6F5", ivory: "#F4F1EA", white: "#FFFFFF" };

describe("background modes", () => {
  it("the default is the original dark, and unknown names fall back to it", () => {
    expect(DEFAULT_BACKGROUND).toBe("void");
    expect(BACKGROUNDS.slice(0, 3)).toEqual(["void", "lift", "bright"]);
    expect(BACKGROUNDS).toContain("dusk");
    for (const bad of [undefined, null, "", "neon", 3, {}]) expect(resolveBackground(bad)).toBe("void");
    for (const ok of BACKGROUNDS) expect(resolveBackground(ok)).toBe(ok);
  });
  it("void has no colour of its own, so the stage keeps the flat near-black", () => {
    expect(backgroundAt("void", ACCENTS.gold, 0.5, 0.5)).toBeNull();
    expect(fogColour("void", ACCENTS.gold)).toBeNull();
  });
});

describe("the tint", () => {
  it("every accent gets the same brightness, so a light accent does not glare", () => {
    for (const mode of ["lift", "bright"]) {
      for (const [u, v, want] of [[0.5, 0.44, LEVELS[mode].centre], [0, 0, LEVELS[mode].edge]]) {
        for (const hex of Object.values(ACCENTS)) {
          const lum = luminance(backgroundAt(mode, hex, u, v));
          expect(lum).toBeGreaterThan(want * 0.93);
          expect(lum).toBeLessThan(want * 1.07);
        }
      }
    }
  });
  it("keeps the accent's hue, only half strength: gold stays warm, cyan stays cool", () => {
    const [gr, , gb] = tintAt(ACCENTS.gold, 0.1);
    expect(gr).toBeGreaterThan(gb);
    const [cr, , cb] = tintAt(ACCENTS.cyan, 0.1);
    expect(cb).toBeGreaterThan(cr);
    // and never the full hue: a pure pink would have no green at all
    const [, pg] = tintAt(ACCENTS.pink, 0.1);
    expect(pg).toBeGreaterThan(0.2);
  });
  it("an unreadable accent still gives a colour", () => {
    const c = tintAt("not a colour", 0.1);
    expect(c).toHaveLength(3);
    for (const v of c) expect(Number.isFinite(v)).toBe(true);
  });
  it("bright is lighter than lift everywhere, and both are lighter than black", () => {
    for (const [u, v] of [[0.5, 0.44], [0.05, 0.05], [0.9, 0.95]]) {
      const lift = luminance(backgroundAt("lift", ACCENTS.gold, u, v));
      const bright = luminance(backgroundAt("bright", ACCENTS.gold, u, v));
      expect(bright).toBeGreaterThan(lift);
      expect(lift).toBeGreaterThan(0.005);
    }
  });
});

describe("the spotlight", () => {
  it("is strongest behind the rig and fades to nothing at the edge", () => {
    expect(spot(0.5, 0.44)).toBeCloseTo(1, 5);
    expect(spot(0, 0)).toBe(0);
    expect(spot(1, 1)).toBe(0);
    expect(spot(0.5, 0.44)).toBeGreaterThan(spot(0.5, 0.2));
    expect(spot(0.5, 0.2)).toBeGreaterThan(spot(0.5, 0.05));
  });
});

describe("the pixels", () => {
  const W = 8, H = 16;
  const lumAt = (px, x, y) => luminance([0, 1, 2].map((k) => px[(y * W + x) * 4 + k] / 255));
  it("are W x H RGBA, fully opaque", () => {
    const px = backgroundPixels("lift", ACCENTS.gold, W, H);
    expect(px).toHaveLength(W * H * 4);
    for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
  });
  it("row 0 is the bottom of the frame: the middle rows are lighter than either end", () => {
    const px = backgroundPixels("bright", ACCENTS.gold, W, H);
    const bottom = lumAt(px, 4, 0);
    const top = lumAt(px, 4, H - 1);
    const middle = lumAt(px, 4, Math.round((1 - 0.44) * H));
    expect(middle).toBeGreaterThan(top);
    expect(middle).toBeGreaterThan(bottom);
    // the spotlight sits above the middle, so the top end is lighter than the bottom end
    expect(top).toBeGreaterThan(bottom);
  });
});

// The stage without WebGL: just the scene and fog setBackground writes to.
function fakeStage() {
  const s = Object.create(PrestigeStage.prototype);
  s.scene = { background: new THREE.Color("#050507"), fog: new THREE.FogExp2("#050507", 0.03) };
  return s;
}

describe("stage.setBackground", () => {
  it("lift puts a colour-managed gradient texture behind everything", () => {
    const s = fakeStage();
    s.setBackground("lift", ACCENTS.gold);
    const tex = s.scene.background;
    expect(tex.isDataTexture).toBe(true);
    expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(tex.image.width).toBe(32);
    expect(tex.image.height).toBe(64);
    expect(tex.magFilter).toBe(THREE.LinearFilter);
  });
  it("the fog follows the edge colour so far things fade into the background", () => {
    const s = fakeStage();
    s.setBackground("bright", ACCENTS.cyan);
    const [r, g, b] = fogColour("bright", ACCENTS.cyan);
    const want = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
    expect(s.scene.fog.color.getHex()).toBe(want.getHex());
    expect(s.scene.fog.color.getHex()).not.toBe(new THREE.Color("#050507").getHex());
  });
  it("is called every frame, so the same mode and accent changes nothing", () => {
    const s = fakeStage();
    s.setBackground("lift", ACCENTS.gold);
    const first = s.scene.background;
    s.setBackground("lift", "#d4af37"); // same accent in lower case
    expect(s.scene.background).toBe(first);
  });
  it("a new accent or mode builds a new texture and frees the old one", () => {
    const s = fakeStage();
    s.setBackground("lift", ACCENTS.gold);
    const old = s.scene.background;
    const dispose = vi.spyOn(old, "dispose");
    s.setBackground("lift", ACCENTS.pink);
    expect(s.scene.background).not.toBe(old);
    expect(dispose).toHaveBeenCalledTimes(1);
  });
  it("going back to void restores the flat near-black and frees the texture", () => {
    const s = fakeStage();
    s.setBackground("bright", ACCENTS.gold);
    const dispose = vi.spyOn(s.scene.background, "dispose");
    s.setBackground("void", ACCENTS.gold);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(s.scene.background.isColor).toBe(true);
    expect(s.scene.background.getHexString()).toBe("050507");
    expect(s.scene.fog.color.getHexString()).toBe("050507");
  });
  it("an unknown mode is treated as void", () => {
    const s = fakeStage();
    s.setBackground("neon", ACCENTS.gold);
    expect(s.scene.background.isColor).toBe(true);
  });
});

// main.js needs the whole page, so its wiring is held by reading the source.
import { readFileSync } from "node:fs";
describe("main.js applies the sheet's background", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  it("every preview frame sets it next to the accent", () => {
    expect(main).toMatch(/stage\.setAccentColor\(cueSheet\.accent\);\s*stage\.setBackground\(cueSheet\.background, cueSheet\.accent\);/);
  });
  it("a batch export sets each sheet's own background before it renders", () => {
    expect(main).toMatch(/stage\.setAccentColor\(sheet\.accent\);\s*stage\.setBackground\(sheet\.background, sheet\.accent\);/);
  });
});
