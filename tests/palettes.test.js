import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PrestigeStage } from "../src/studio/stage.js";
import {
  BACKGROUNDS,
  BACKGROUND_CHOICES,
  BACKGROUND_GROUPS,
  BLEND_MIN_DISTANCE,
  BLEND_MIN_RATIO,
  DEFAULT_ACCENT,
  PALETTE_IDS,
  accentBlend,
  backgroundAt,
  backgroundPixels,
  fogColour,
  isPalette,
  luminance,
  paletteAt,
  parseHex,
  swatchCss,
} from "../src/studio/background.js";
import { PALETTES } from "../src/studio/palettes.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { TEMPLATES, templateText } from "../src/studio/templates.js";
import { BRAND_PALETTE, DEFAULT_CUE_SHEET } from "../src/studio/schema.js";

const PINK = BRAND_PALETTE.pink;
const GOLD = BRAND_PALETTE.gold;
const CYAN = BRAND_PALETTE.cyan;
const IVORY = [244 / 255, 241 / 255, 234 / 255];
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const byte = (c) => c.map((x) => Math.round(x * 255));
const grid = (id, fn) => {
  for (let v = 0; v <= 1.0001; v += 0.02) for (let u = 0; u <= 1.0001; u += 0.05) fn(u, v, paletteAt(id, u, v));
};
// LUKSO palettes are the pink family (pink, magenta, rose, red, wine, purple); Music
// palettes never are. The LUKSO templates use the first six; Velvet, Rosewood and
// Neon club stay for sheets that already use them.
const LUKSO = ["dusk", "nightfall", "lagoon", "ember", "aurora", "royal", "velvet", "rosewood", "neonclub"];
const LUKSO_TEMPLATES = ["dusk", "nightfall", "lagoon", "ember", "aurora", "royal"];
const MUSIC = ["cobalt", "emerald", "azure", "ocean", "forest", "copper", "midnight", "acid", "jade", "golden", "firstlight", "storm"];

describe("the palette registry", () => {
  it("has the LUKSO and the Music palettes, in picker order, after the three basic modes", () => {
    expect(PALETTE_IDS).toEqual([...LUKSO, ...MUSIC]);
    expect(BACKGROUNDS).toEqual(["void", "lift", "bright", ...LUKSO, ...MUSIC]);
    expect(BACKGROUND_GROUPS).toEqual(["Basic", "LUKSO", "Music"]);
    const byGroup = (g) => BACKGROUND_CHOICES.filter((c) => c.group === g).map((c) => c.id);
    expect(byGroup("Basic")).toEqual(["void", "lift", "bright"]);
    expect(byGroup("LUKSO")).toEqual(LUKSO);
    expect(byGroup("Music")).toEqual(MUSIC);
  });
  it("every choice has a unique id and label and a hint", () => {
    const ids = BACKGROUND_CHOICES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(BACKGROUNDS);
    const labels = BACKGROUND_CHOICES.map((c) => c.label);
    expect(new Set(labels).size).toBe(labels.length);
    for (const c of BACKGROUND_CHOICES) expect(c.hint.length, c.id).toBeGreaterThan(5);
  });
  it("isPalette is true for the palettes only (and not for names that merely exist on objects)", () => {
    for (const id of PALETTE_IDS) expect(isPalette(id)).toBe(true);
    for (const id of ["void", "lift", "bright", "", "neon", "constructor", "toString", "__proto__"]) expect(isPalette(id), id).toBe(false);
  });
  it("every palette is well formed: stops run 0 to 1 upwards, spots stay in the frame, all colours are hex", () => {
    const HEX = /^#[0-9A-F]{6}$/;
    for (const id of PALETTE_IDS) {
      const p = PALETTES[id];
      expect(p.stops.length, id).toBeGreaterThanOrEqual(2);
      expect(p.stops[0][0], id).toBe(0);
      expect(p.stops.at(-1)[0], id).toBe(1);
      for (let i = 1; i < p.stops.length; i++) expect(p.stops[i][0], id).toBeGreaterThan(p.stops[i - 1][0]);
      for (const [, hex] of p.stops) expect(hex, id).toMatch(HEX);
      for (const s of p.spots) {
        expect(s.hex, id).toMatch(HEX);
        expect(s.k, id).toBeGreaterThan(0);
        expect(s.k, id).toBeLessThanOrEqual(1);
        expect(s.x, id).toBeGreaterThanOrEqual(0);
        expect(s.x, id).toBeLessThanOrEqual(1);
        expect(s.y, id).toBeGreaterThanOrEqual(0);
        expect(s.y, id).toBeLessThanOrEqual(1.1);
        expect(s.r, id).toBeGreaterThan(0.2);
      }
      expect(p.vig, id).toBeGreaterThanOrEqual(0);
      expect(p.vig, id).toBeLessThan(0.5);
    }
  });
});

describe("every palette, measured", () => {
  let liftMean = 0, n = 0;
  for (let v = 0; v <= 1.0001; v += 0.02) for (let u = 0; u <= 1.0001; u += 0.05) { liftMean += luminance(backgroundAt("lift", PINK, u, v)); n++; }
  liftMean /= n;

  it("is a real sRGB colour everywhere", () => {
    for (const id of PALETTE_IDS) {
      grid(id, (u, v, c) => {
        expect(c, id).toHaveLength(3);
        for (const x of c) {
          expect(Number.isFinite(x), id).toBe(true);
          expect(x, id).toBeGreaterThanOrEqual(0);
          expect(x, id).toBeLessThanOrEqual(1);
        }
      });
    }
  });
  it("is at least as bright as Lift over the frame, and has no pure-black corner", () => {
    for (const id of PALETTE_IDS) {
      let sum = 0, cnt = 0, min = 1;
      grid(id, (u, v, c) => { const l = luminance(c); sum += l; cnt++; min = Math.min(min, l); });
      expect(sum / cnt, id).toBeGreaterThan(liftMean);
      expect(min, id).toBeGreaterThan(0.005);
    }
  });
  it("Ember and Lagoon stay lifted: about 2.5 times Lift's brightness, so they do not read as dark on a feed", () => {
    for (const id of ["ember", "lagoon"]) {
      let sum = 0, cnt = 0;
      grid(id, (u, v, c) => { sum += luminance(c); cnt++; });
      expect(sum / cnt, id).toBeGreaterThan(liftMean * 2.4);
    }
  });
  it("keeps the ivory caption text at 3:1 or better in the caption zone, even without its box", () => {
    for (const id of PALETTE_IDS) {
      grid(id, (u, v, c) => {
        if (v < 0.5 || v > 0.9) return;
        expect(contrast(luminance(IVORY), luminance(c)), `${id} at ${u.toFixed(2)},${v.toFixed(2)}`).toBeGreaterThan(3);
      });
    }
  });
  it("the Music palettes stay out of the pink family: no pink, magenta, rose, red, wine or purple anywhere in the frame", () => {
    const hue = ([r, g, b]) => {
      const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
      if (!d) return null;
      const h = (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
      return { h: (h + 360) % 360, s: d / mx };
    };
    for (const id of MUSIC) {
      grid(id, (u, v, c) => {
        const x = hue(c);
        if (!x || x.s < 0.25 || luminance(c) < 0.01) return;
        expect(x.h < 250 && x.h >= 15, `${id} hue ${Math.round(x.h)} at ${u.toFixed(2)},${v.toFixed(2)}`).toBe(true);
      });
    }
  });
  it("changes smoothly: no step bigger than 16 of 255 between neighbouring texture pixels (banding guard)", () => {
    const W = 32, H = 64;
    for (const id of PALETTE_IDS) {
      const px = backgroundPixels(id, PINK, W, H);
      let max = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) {
        const here = px[(y * W + x) * 4 + k];
        if (y > 0) max = Math.max(max, Math.abs(here - px[((y - 1) * W + x) * 4 + k]));
        if (x > 0) max = Math.max(max, Math.abs(here - px[(y * W + x - 1) * 4 + k]));
      }
      expect(max, id).toBeLessThanOrEqual(16);
    }
  });
  it("no two palettes look alike: their middle, corner and bottom colours differ", () => {
    for (let i = 0; i < PALETTE_IDS.length; i++) for (let j = i + 1; j < PALETTE_IDS.length; j++) {
      let diff = 0;
      for (const [u, v] of [[0.5, 0.44], [0, 0], [0.5, 1]]) {
        const a = paletteAt(PALETTE_IDS[i], u, v), b = paletteAt(PALETTE_IDS[j], u, v);
        diff += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      }
      expect(diff, `${PALETTE_IDS[i]} vs ${PALETTE_IDS[j]}`).toBeGreaterThan(0.3);
    }
  });
  it("sample colours are the ones the designs were approved on, so a palette change is a deliberate edit", () => {
    const want = {
      midnight: [[23,65,135],[15,23,74],[173,146,53]],
      dusk: [[74, 31, 163], [173, 23, 92], [216, 89, 100]],
      nightfall: [[75, 44, 207], [19, 7, 75], [237, 114, 94]],
      lagoon: [[13, 128, 145], [4, 39, 60], [10, 102, 113]],
      ember: [[144, 28, 72], [61, 8, 44], [221, 126, 56]],
      aurora: [[17, 116, 106], [6, 19, 48], [86, 28, 134]],
      royal: [[67, 107, 215], [9, 21, 76], [40, 24, 132]],
      velvet: [[121, 22, 42], [40, 5, 15], [159, 58, 42]],
      emerald: [[22, 131, 92], [3, 33, 24], [13, 102, 71]],
      cobalt: [[43, 83, 206], [5, 17, 60], [25, 45, 153]],
      azure: [[6, 40, 87], [26, 119, 211], [28, 115, 197]],
      ocean: [[7, 57, 106], [11, 86, 161], [13, 132, 146]],
      forest: [[6, 46, 20], [13, 86, 40], [20, 117, 51]],
      copper: [[67, 29, 6], [101, 46, 9], [206, 137, 61]],
      neonclub: [[90, 26, 162], [32, 5, 58], [170, 18, 101]],
      rosewood: [[135, 60, 99], [44, 17, 36], [117, 48, 84]],
    };
    Object.assign(want, {
      acid: [[8, 38, 26], [6, 22, 14], [89, 151, 12]],
      jade: [[4, 36, 40], [10, 97, 82], [9, 84, 103]],
      golden: [[61, 81, 84], [9, 67, 92], [165, 111, 38]],
      firstlight: [[27, 47, 87], [9, 17, 48], [176, 142, 88]],
      storm: [[20, 27, 38], [51, 67, 86], [59, 78, 99]],
    });
    for (const id of PALETTE_IDS) {
      expect([paletteAt(id, 0.5, 0.44), paletteAt(id, 0, 0), paletteAt(id, 0.5, 1)].map(byte), id).toEqual(want[id]);
    }
  });
});

describe("Dusk keeps its look", () => {
  it("violet core behind the rig: more blue and less red than the side of the frame at the same height", () => {
    const [cr, , cb] = paletteAt("dusk", 0.5, 0.44);
    const [sr, , sb] = paletteAt("dusk", 0, 0.44);
    expect(cb).toBeGreaterThan(sb);
    expect(cr).toBeLessThan(sr);
    expect(cb).toBeGreaterThan(cr);
  });
  it("warm coral glow along the bottom", () => {
    expect(paletteAt("dusk", 0.5, 1)[1]).toBeGreaterThan(paletteAt("dusk", 0.5, 0.75)[1] + 0.1);
    expect(paletteAt("dusk", 0.5, 1)[0]).toBeGreaterThan(paletteAt("dusk", 0.5, 1)[2]);
  });
  it("the core is the darkest part, about as dark as Lift's centre, so the rig stands out", () => {
    const core = luminance(paletteAt("dusk", 0.5, 0.44));
    expect(core).toBeGreaterThan(0.04);
    expect(core).toBeLessThan(0.07);
    expect(core).toBeLessThan(luminance(paletteAt("dusk", 0, 0.44)));
    expect(core).toBeLessThan(luminance(paletteAt("dusk", 0.5, 0.95)));
  });
});

describe("a palette keeps its colours with any accent", () => {
  it("the colour at a point does not depend on the accent", () => {
    for (const id of PALETTE_IDS) {
      for (const [u, v] of [[0.5, 0.44], [0, 0], [1, 1]]) {
        expect(backgroundAt(id, GOLD, u, v), id).toEqual(backgroundAt(id, PINK, u, v));
        expect(backgroundAt(id, CYAN, u, v), id).toEqual(paletteAt(id, u, v));
      }
      expect(fogColour(id, GOLD), id).toEqual(fogColour(id, PINK));
      expect(fogColour(id, PINK), id).toEqual(paletteAt(id, 0, 0.3)); // the side edge, where far things fade out
    }
  });
  it("lift and bright still follow the accent, so they are not palettes", () => {
    expect(backgroundAt("lift", GOLD, 0.5, 0.44)).not.toEqual(backgroundAt("lift", PINK, 0.5, 0.44));
    expect(accentBlend("lift", GOLD)).toBeNull();
    expect(accentBlend("bright", GOLD)).toBeNull();
    expect(accentBlend("void", GOLD)).toBeNull();
  });
});

describe("the accent warning", () => {
  it("never fires for the colours the templates use: pink on the LUKSO palettes, gold on the Music ones", () => {
    for (const id of LUKSO) expect(accentBlend(id, PINK).blends, `pink on ${id}`).toBe(false);
    for (const id of MUSIC) expect(accentBlend(id, GOLD).blends, `gold on ${id}`).toBe(false);
  });
  it("does not fire for any of the four brand colours on any palette", () => {
    for (const id of PALETTE_IDS) for (const a of [PINK, GOLD, CYAN, BRAND_PALETTE.ivory]) expect(accentBlend(id, a).blends, `${a} on ${id}`).toBe(false);
  });
  it("fires for an accent that is close in both brightness and colour: dark blue on Cobalt, near-black on Velvet", () => {
    expect(accentBlend("cobalt", "#1B2FA0").blends).toBe(true);
    expect(accentBlend("velvet", "#111111").blends).toBe(true);
    expect(accentBlend("royal", "#1432A8").blends).toBe(true);
  });
  it("needs both: pink on Aurora is the same brightness as the green glow but a different colour, so it is fine", () => {
    const r = accentBlend("aurora", PINK);
    expect(r.ratio).toBeLessThan(BLEND_MIN_RATIO);
    expect(r.distance).toBeGreaterThan(BLEND_MIN_DISTANCE);
    expect(r.blends).toBe(false);
  });
  it("is null for something that is not a colour, and a missing accent counts as the LUKSO pink", () => {
    expect(accentBlend("dusk", "pink")).toBeNull();
    expect(accentBlend("dusk", undefined)).toBeNull();
    expect(DEFAULT_ACCENT).toBe(PINK);
  });
});

function fakeStage() {
  const s = Object.create(PrestigeStage.prototype);
  s.scene = { background: new THREE.Color("#050507"), fog: new THREE.FogExp2("#050507", 0.03) };
  return s;
}

describe("stage.setBackground with a palette", () => {
  it("every palette puts a colour-managed gradient texture behind the rig and tints the fog", () => {
    for (const id of PALETTE_IDS) {
      const s = fakeStage();
      s.setBackground(id, PINK);
      const tex = s.scene.background;
      expect(tex.isDataTexture, id).toBe(true);
      expect(tex.colorSpace, id).toBe(THREE.SRGBColorSpace);
      expect([tex.image.width, tex.image.height], id).toEqual([32, 64]);
      const [r, g, b] = fogColour(id, PINK);
      expect(s.scene.fog.color.getHex(), id).toBe(new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace).getHex());
    }
  });
  it("the texture matches the palette: row 0 is the bottom of the frame", () => {
    const s = fakeStage();
    s.setBackground("dusk", PINK);
    const d = s.scene.background.image.data;
    const at = (x, y) => [0, 1, 2].map((k) => d[(y * 32 + x) * 4 + k]);
    const core = at(16, Math.round((1 - 0.44) * 64));
    expect(core[2]).toBeGreaterThan(core[0]);
    const bottom = at(16, 0);
    expect(bottom[0]).toBeGreaterThan(bottom[2]);
  });
  it("changing the accent does not rebuild a palette's texture (it is not part of its look), but it does for lift", () => {
    const s = fakeStage();
    s.setBackground("ember", PINK);
    const first = s.scene.background;
    s.setBackground("ember", GOLD);
    expect(s.scene.background).toBe(first);
    s.setBackground("lift", PINK);
    const lift = s.scene.background;
    s.setBackground("lift", GOLD);
    expect(s.scene.background).not.toBe(lift);
  });
  it("switching palettes changes the texture, and void restores the flat dark", () => {
    const s = fakeStage();
    s.setBackground("dusk", PINK);
    const a = Array.from(s.scene.background.image.data);
    s.setBackground("royal", PINK);
    expect(Array.from(s.scene.background.image.data)).not.toEqual(a);
    s.setBackground("void", PINK);
    expect(s.scene.background.isColor).toBe(true);
    expect(s.scene.background.getHexString()).toBe("050507");
  });
});

describe("swatches", () => {
  it("void is the flat dark, lift and bright are neutral stand-ins, and each palette is a gradient of its own colours", () => {
    expect(swatchCss("void")).toBe("#050507");
    expect(swatchCss("lift")).toMatch(/^radial-gradient/);
    expect(swatchCss("bright")).toMatch(/^radial-gradient/);
    expect(swatchCss("lift")).not.toBe(swatchCss("bright"));
    const seen = new Set();
    for (const id of PALETTE_IDS) {
      const css = swatchCss(id);
      for (const [, hex] of PALETTES[id].stops) expect(css, id).toContain(hex);
      expect(css, id).toMatch(/linear-gradient\(to bottom/);
      expect(css, id).not.toMatch(/undefined|NaN/);
      seen.add(css);
    }
    expect(seen.size).toBe(PALETTE_IDS.length);
  });
  it("an unknown name gets the dark swatch, like everywhere else", () => {
    expect(swatchCss("nonsense")).toBe("#050507");
  });
});

describe("palettes in the validator", () => {
  const sheet = (extra) => JSON.stringify({ ...DEFAULT_CUE_SHEET, ...extra });
  const bgWarnings = (r) => r.warnings.filter((w) => w.field === "background");
  it("every palette is accepted and kept, with no warning for the brand accents", () => {
    for (const id of PALETTE_IDS) {
      for (const accent of [PINK, GOLD]) {
        const r = validateCueSheet(sheet({ background: id, accent }));
        expect(bgWarnings(r), `${id} ${accent}`).toEqual([]);
        expect(r.sheet.background, id).toBe(id);
      }
    }
  });
  it("a sheet with no accent counts as the LUKSO pink", () => {
    const noAccent = JSON.parse(sheet({ background: "ember" }));
    delete noAccent.accent;
    expect(bgWarnings(validateCueSheet(JSON.stringify(noAccent)))).toEqual([]);
  });
  it("warns, and still keeps the background, when the accent would blend into it", () => {
    const r = validateCueSheet(sheet({ background: "cobalt", accent: "#1B2FA0" }));
    expect(r.ok).toBe(true);
    const w = bgWarnings(r);
    expect(w).toHaveLength(1);
    expect(w[0].message).toMatch(/accent colour is very close to the "cobalt" background/);
    expect(r.sheet.background).toBe("cobalt");
  });
  it("lift and bright never warn about the accent, and an unknown name still lists every valid one", () => {
    for (const b of ["lift", "bright"]) expect(bgWarnings(validateCueSheet(sheet({ background: b, accent: "#111111" })))).toEqual([]);
    const r = validateCueSheet(sheet({ background: "nonsense" }));
    expect(bgWarnings(r)[0].message).toContain(`Valid: ${BACKGROUNDS.join(", ")}`);
  });
  it("suggests the near miss for a mistyped palette name", () => {
    const r = validateCueSheet(sheet({ background: "emrald" }));
    expect(bgWarnings(r)[0].message).toMatch(/emerald/);
  });
});

describe("the built-in templates and their backgrounds", () => {
  const lukso = TEMPLATES.filter((t) => t.group === "LUKSO");
  it("every LUKSO template asks for a LUKSO palette, ahead of the cues, with no warning", () => {
    expect(lukso.length).toBeGreaterThan(0);
    for (const t of lukso) {
      expect(LUKSO, t.id).toContain(t.sheet.background);
      const keys = Object.keys(t.sheet);
      expect(keys.indexOf("background"), t.id).toBeLessThan(keys.indexOf("cues"));
      expect(keys.indexOf("cues"), t.id).toBe(keys.length - 1);
      const r = validateCueSheet(templateText(t.id));
      expect(r.errors, t.id).toEqual([]);
      expect(r.warnings, t.id).toEqual([]);
      expect(r.sheet.background, t.id).toBe(t.sheet.background);
    }
  });
  it("every built-in template has a background, none of them the plain dark", () => {
    for (const t of TEMPLATES) {
      expect(PALETTE_IDS, t.id).toContain(t.sheet.background);
      const r = validateCueSheet(templateText(t.id));
      expect(r.errors, t.id).toEqual([]);
      expect(r.warnings, t.id).toEqual([]);
    }
  });
  it("Music and General templates use a Music palette: pink and its relatives are for LUKSO only", () => {
    for (const t of TEMPLATES.filter((x) => x.group !== "LUKSO")) {
      expect(MUSIC, t.id).toContain(t.sheet.background);
      expect(PALETTES[t.sheet.background].group, t.id).toBe("Music");
    }
  });
  it("gold reads on the palettes of the Music templates, 3:1 or better where the rigs are", () => {
    const gold = luminance(parseHex(GOLD));
    for (const t of TEMPLATES.filter((x) => x.group === "Music")) {
      let min = Infinity;
      grid(t.sheet.background, (u, v, c) => {
        if (u >= 0.15 && u <= 0.85 && v >= 0.2 && v <= 0.7) min = Math.min(min, contrast(gold, luminance(c)));
      });
      expect(min, t.id).toBeGreaterThan(3);
    }
  });
  it("the LUKSO templates are spread out: all six palettes used, none on more than three", () => {
    const counts = {};
    for (const t of lukso) counts[t.sheet.background] = (counts[t.sheet.background] || 0) + 1;
    expect(Object.keys(counts).sort()).toEqual([...LUKSO_TEMPLATES].sort());
    for (const n of Object.values(counts)) expect(n).toBeLessThanOrEqual(3);
  });
  it("two templates of the same group do not sit side by side with the same background", () => {
    for (let i = 1; i < TEMPLATES.length; i++) {
      const a = TEMPLATES[i - 1];
      const b = TEMPLATES[i];
      if (a.group === b.group) expect(b.sheet.background, `${a.id} then ${b.id}`).not.toBe(a.sheet.background);
    }
  });
  it("the General templates sit on palettes the cyan accent reads on at 3.5:1 or better, where the rigs are", () => {
    const cyan = luminance(parseHex(CYAN));
    for (const t of TEMPLATES.filter((x) => x.group === "General")) {
      let min = Infinity;
      grid(t.sheet.background, (u, v, c) => {
        if (u >= 0.15 && u <= 0.85 && v >= 0.2 && v <= 0.7) min = Math.min(min, contrast(cyan, luminance(c)));
      });
      expect(min, t.id).toBeGreaterThan(3.5);
    }
  });
  it("a fresh copy each time: changing one does not change the template", () => {
    const text = templateText(lukso[0].id);
    const before = JSON.parse(text).background;
    const edited = JSON.parse(text);
    edited.background = "void";
    expect(JSON.parse(templateText(lukso[0].id)).background).toBe(before);
  });
});
