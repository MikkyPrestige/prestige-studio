import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PrestigeStage } from "../src/studio/stage.js";
import {
  DUSK,
  DUSK_ACCENT,
  backgroundAt,
  backgroundPixels,
  duskAt,
  effectiveMode,
  fogColour,
  isDuskAccent,
  luminance,
} from "../src/studio/background.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { TEMPLATES, templateText } from "../src/studio/templates.js";
import { BRAND_PALETTE } from "../src/studio/schema.js";
import { DEFAULT_CUE_SHEET } from "../src/studio/schema.js";

const GOLD = "#D4AF37";
const IVORY = [244 / 255, 241 / 255, 234 / 255];
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const grid = (fn) => {
  for (let v = 0; v <= 1.0001; v += 0.02) for (let u = 0; u <= 1.0001; u += 0.05) fn(u, v, duskAt(u, v));
};
const byte = (c) => c.map((x) => Math.round(x * 255));

describe("dusk: the palette", () => {
  it("is made for the LUKSO pink, in any letter case, and nothing else", () => {
    expect(DUSK_ACCENT).toBe(BRAND_PALETTE.pink);
    expect(isDuskAccent("#ff2975")).toBe(true);
    expect(isDuskAccent("#FF2975")).toBe(true);
    for (const other of [GOLD, BRAND_PALETTE.cyan, "#FF2976", "", undefined, null]) expect(isDuskAccent(other)).toBe(false);
  });
  it("every colour is a real sRGB value", () => {
    grid((u, v, c) => {
      expect(c).toHaveLength(3);
      for (const x of c) {
        expect(Number.isFinite(x)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(1);
      }
    });
  });
  it("is far brighter than Lift over the frame (about 3x on average), with no dark corner left", () => {
    let sum = 0, liftSum = 0, n = 0, min = 1;
    grid((u, v, c) => {
      const l = luminance(c);
      sum += l; n++; min = Math.min(min, l);
      liftSum += luminance(backgroundAt("lift", BRAND_PALETTE.pink, u, v));
    });
    expect(sum / n).toBeGreaterThan(0.08);
    expect(sum / liftSum).toBeGreaterThan(2.5);
    expect(min).toBeGreaterThan(0.04);
    // the wall and the corners are the bright part; the middle is not
    for (const [u, v] of [[0.05, 0.05], [0.9, 0.95], [0, 0.44], [1, 0.44]]) {
      expect(luminance(duskAt(u, v))).toBeGreaterThan(luminance(backgroundAt("lift", BRAND_PALETTE.pink, u, v)) * 2);
    }
  });
  it("the violet core behind the rig is the darkest part (about as dark as Lift's centre): that is what makes the rig stand out", () => {
    const core = luminance(duskAt(0.5, 0.44));
    expect(core).toBeGreaterThan(0.04);
    expect(core).toBeLessThan(0.07);
    expect(core).toBeLessThan(luminance(duskAt(0, 0.44)));
    expect(core).toBeLessThan(luminance(duskAt(0.5, 0.95)));
  });
  it("has a violet core behind the rig: more blue and less red than the side of the frame at the same height", () => {
    const [cr, , cb] = duskAt(0.5, 0.44);
    const [sr, , sb] = duskAt(0, 0.44);
    expect(cb).toBeGreaterThan(sb);
    expect(cr).toBeLessThan(sr);
    expect(cb).toBeGreaterThan(cr); // blue-violet, not pink, in the middle
  });
  it("has a warm coral glow along the bottom: more green than the same column higher up", () => {
    expect(duskAt(0.5, 1)[1]).toBeGreaterThan(duskAt(0.5, 0.75)[1] + 0.1);
    expect(duskAt(0.5, 1)[0]).toBeGreaterThan(duskAt(0.5, 1)[2]); // warm: red over blue
  });
  it("keeps the ivory caption text readable even without its box (3:1 or better in the caption zone)", () => {
    grid((u, v, c) => {
      if (v < 0.5 || v > 0.9) return;
      expect(contrast(luminance(IVORY), luminance(c))).toBeGreaterThan(3);
    });
  });
  it("changes smoothly: no step bigger than 10 of 255 between neighbouring texture pixels (banding guard)", () => {
    const W = 32, H = 64;
    const px = backgroundPixels("dusk", DUSK_ACCENT, W, H);
    let max = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        for (let k = 0; k < 3; k++) {
          const here = px[(y * W + x) * 4 + k];
          if (y > 0) max = Math.max(max, Math.abs(here - px[((y - 1) * W + x) * 4 + k]));
          if (x > 0) max = Math.max(max, Math.abs(here - px[(y * W + x - 1) * 4 + k]));
        }
      }
    }
    expect(max).toBeLessThanOrEqual(10);
  });
  it("the palette numbers are the ones the design was approved on", () => {
    expect(DUSK.stops.map(([, hex]) => hex)).toEqual(["#B3185F", "#8C1C6E", "#C71F66"]);
    expect(DUSK.spots.map((s) => s.hex)).toEqual(["#3B1FA8", "#FF8A6A"]);
  });
});

describe("dusk with another accent", () => {
  it("shows as lift, so gold and cyan sheets never get a pink wall", () => {
    expect(effectiveMode("dusk", BRAND_PALETTE.pink)).toBe("dusk");
    expect(effectiveMode("dusk", "#ff2975")).toBe("dusk");
    expect(effectiveMode("dusk", GOLD)).toBe("lift");
    expect(effectiveMode("dusk", undefined)).toBe("lift");
    for (const m of ["void", "lift", "bright"]) expect(effectiveMode(m, GOLD)).toBe(m);
    expect(effectiveMode("nonsense", GOLD)).toBe("void");
  });
  it("draws exactly the lift colours, and the lift fog", () => {
    for (const [u, v] of [[0.5, 0.44], [0, 0], [1, 1]]) {
      expect(backgroundAt("dusk", GOLD, u, v)).toEqual(backgroundAt("lift", GOLD, u, v));
    }
    expect(fogColour("dusk", GOLD)).toEqual(fogColour("lift", GOLD));
  });
  it("with the LUKSO pink it draws dusk, and the fog is the side-edge colour", () => {
    expect(backgroundAt("dusk", DUSK_ACCENT, 0.5, 0.44)).toEqual(duskAt(0.5, 0.44));
    expect(fogColour("dusk", DUSK_ACCENT)).toEqual(duskAt(0, 0.3));
  });
});

function fakeStage() {
  const s = Object.create(PrestigeStage.prototype);
  s.scene = { background: new THREE.Color("#050507"), fog: new THREE.FogExp2("#050507", 0.03) };
  return s;
}

describe("stage.setBackground with dusk", () => {
  it("puts a colour-managed gradient texture behind the rig and tints the fog to the edge", () => {
    const s = fakeStage();
    s.setBackground("dusk", DUSK_ACCENT);
    const tex = s.scene.background;
    expect(tex.isDataTexture).toBe(true);
    expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(tex.image.width).toBe(32);
    expect(tex.image.height).toBe(64);
    const [r, g, b] = fogColour("dusk", DUSK_ACCENT);
    expect(s.scene.fog.color.getHex()).toBe(new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace).getHex());
  });
  it("the middle of the texture is the violet core and the bottom row is warm (row 0 is the bottom)", () => {
    const s = fakeStage();
    s.setBackground("dusk", DUSK_ACCENT);
    const d = s.scene.background.image.data;
    const at = (x, y) => [0, 1, 2].map((k) => d[(y * 32 + x) * 4 + k]);
    const core = at(16, Math.round((1 - 0.44) * 64));
    expect(core[2]).toBeGreaterThan(core[0]); // blue over red
    const bottom = at(16, 0);
    expect(bottom[0]).toBeGreaterThan(bottom[2]); // red over blue
  });
  it("a gold sheet asked for dusk gets the lift texture, byte for byte", () => {
    const a = fakeStage();
    const b = fakeStage();
    a.setBackground("dusk", GOLD);
    b.setBackground("lift", GOLD);
    expect(Array.from(a.scene.background.image.data)).toEqual(Array.from(b.scene.background.image.data));
  });
  it("is called every frame: the same mode and accent changes nothing, and void restores the flat dark", () => {
    const s = fakeStage();
    s.setBackground("dusk", DUSK_ACCENT);
    const first = s.scene.background;
    s.setBackground("dusk", "#ff2975");
    expect(s.scene.background).toBe(first);
    s.setBackground("void", DUSK_ACCENT);
    expect(s.scene.background.isColor).toBe(true);
    expect(s.scene.background.getHexString()).toBe("050507");
  });
});

describe("dusk in the validator", () => {
  const sheet = (extra) => JSON.stringify({ ...DEFAULT_CUE_SHEET, ...extra });
  it("is accepted with the pink accent, or with no accent, and keeps the key", () => {
    for (const extra of [{ background: "dusk", accent: "#FF2975" }, { background: "dusk", accent: "#ff2975" }]) {
      const r = validateCueSheet(sheet(extra));
      expect(r.warnings.filter((w) => w.field === "background")).toEqual([]);
      expect(r.sheet.background).toBe("dusk");
    }
    const noAccent = JSON.parse(sheet({ background: "dusk" }));
    delete noAccent.accent;
    const r = validateCueSheet(JSON.stringify(noAccent));
    expect(r.warnings.filter((w) => w.field === "background")).toEqual([]);
    expect(r.sheet.background).toBe("dusk");
  });
  it("warns, and still keeps dusk, when the accent is not the LUKSO pink", () => {
    const r = validateCueSheet(sheet({ background: "dusk", accent: GOLD }));
    expect(r.ok).toBe(true);
    const w = r.warnings.filter((x) => x.field === "background");
    expect(w).toHaveLength(1);
    expect(w[0].message).toMatch(/built for the LUKSO pink.*shows as "lift"/);
    expect(r.sheet.background).toBe("dusk");
  });
});

describe("the LUKSO templates use dusk", () => {
  const lukso = TEMPLATES.filter((t) => t.group === "LUKSO");
  it("every LUKSO template asks for it, ahead of the cues, with the pink accent it is built for", () => {
    expect(lukso.length).toBeGreaterThan(0);
    for (const t of lukso) {
      expect(t.sheet.background, t.id).toBe("dusk");
      expect(isDuskAccent(t.sheet.accent), t.id).toBe(true);
      const keys = Object.keys(t.sheet);
      expect(keys.indexOf("background"), t.id).toBeLessThan(keys.indexOf("cues"));
      expect(keys.indexOf("cues"), t.id).toBe(keys.length - 1);
    }
  });
  it("Music and General templates keep the original dark", () => {
    for (const t of TEMPLATES.filter((x) => x.group !== "LUKSO")) expect(t.sheet, t.id).not.toHaveProperty("background");
  });
  it("the editor text carries it, and validates with no warnings", () => {
    for (const t of lukso) {
      const text = templateText(t.id);
      expect(JSON.parse(text).background).toBe("dusk");
      const r = validateCueSheet(text);
      expect(r.errors, t.id).toEqual([]);
      expect(r.warnings, t.id).toEqual([]);
      expect(r.sheet.background, t.id).toBe("dusk");
    }
  });
  it("a fresh copy each time: changing one does not change the template", () => {
    const text = templateText(lukso[0].id);
    const edited = JSON.parse(text);
    edited.background = "void";
    expect(JSON.parse(templateText(lukso[0].id)).background).toBe("dusk");
  });
});

describe("pixel bytes", () => {
  it("a sample of the bytes the export gets, so a palette change is a deliberate edit", () => {
    expect(byte(duskAt(0.5, 0.44))).toEqual([74, 31, 163]);
    expect(byte(duskAt(0, 0.44))).toEqual([139, 28, 114]);
  });
});
