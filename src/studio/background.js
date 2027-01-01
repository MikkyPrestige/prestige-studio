// The stage background. No DOM, no WebGL: the colours are worked out here so
// they can be tested, and stage.js only turns them into a texture.
//
// "void" is the original near-black and is the default, so every existing
// sheet renders exactly as before. "lift" and "bright" are a soft spotlight
// in the sheet's accent colour: lighter behind the rig, darker at the edges.
// Dark videos tend to do worse in a feed, so these keep the picture off pure
// black without washing out the rigs or the captions.
//
// The accent is scaled to a fixed brightness first, so gold, pink, cyan and
// white all give the same lift. A white accent gives a neutral grey, not a
// glare that the ivory captions would disappear into.

import { CHORUS_PALETTES, PALETTES, VERSE_PALETTES } from "./palettes.js";

// the picker's palettes plus the brighter copies a chorus cue can wear
const ALL_PALETTES = { ...PALETTES, ...CHORUS_PALETTES, ...VERSE_PALETTES };

export const DEFAULT_BACKGROUND = "void";

// Beside those three there are fixed-colour palettes (src/studio/palettes.js):
// "dusk" for the LUKSO look, and more for LUKSO and for music. They keep their
// own colours with any accent. The accent only matters for lift and bright, and
// for the warning when an accent would blend into a palette (see accentBlend).
export const PALETTE_IDS = Object.keys(PALETTES);
export const BACKGROUNDS = ["void", "lift", "bright", ...PALETTE_IDS];

/** The backgrounds in picker order: id, label, group ("Basic", "LUKSO", "Music"), hint. */
export const BACKGROUND_CHOICES = [
  { id: "void", label: "Dark", group: "Basic", hint: "The original near-black" },
  { id: "lift", label: "Lift", group: "Basic", hint: "A soft spotlight in the accent colour" },
  { id: "bright", label: "Bright", group: "Basic", hint: "A stronger spotlight, for feeds where dark videos get skipped" },
  ...PALETTE_IDS.map((id) => ({ id, label: PALETTES[id].label, group: PALETTES[id].group, hint: PALETTES[id].hint })),
];
export const BACKGROUND_GROUPS = ["Basic", "LUKSO", "Music"];

/** True for the fixed-colour palettes. */
export const isPalette = (mode) => Object.hasOwn(ALL_PALETTES, mode);

// Relative luminance (linear light, 0..1) at the middle of the spotlight and
// at the frame edge. Tuned on rendered frames: the stage's tone mapping lifts
// dark colours, so these look brighter on screen than they read here.
export const LEVELS = {
  lift: { centre: 0.06, edge: 0.02 },
  bright: { centre: 0.15, edge: 0.06 },
};

// How much of the accent's colour the backdrop keeps (0 = neutral grey, 1 =
// the full accent hue). Pink and cyan at full strength turn into a flat red or
// teal wall; half keeps the colour but lets the rigs and captions stand out.
export const TINT_AMOUNT = 0.5;

// Where the spotlight sits and how fast it falls off, in frame fractions.
export const SPOT = { x: 0.5, y: 0.44, radius: 0.78 };

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export function parseHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

/** The mode a sheet asks for; anything unknown is the default. */
export function resolveBackground(mode) {
  return BACKGROUNDS.includes(mode) || isPalette(mode) ? mode : DEFAULT_BACKGROUND;
}

/** Relative luminance of an sRGB colour given as 0..1 channels. */
export function luminance([r, g, b]) {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * The accent scaled (in linear light, so the hue holds) to a relative
 * luminance of `lum`. Returns sRGB channels 0..1.
 */
export function tintAt(accent, lum) {
  const rgb = parseHex(accent) || parseHex("#FF2975");
  const l = luminance(rgb);
  const k = l > 0 ? lum / l : 0;
  // Both the scaled accent and the grey have luminance `lum`, so any mix of
  // them does too: the amount of colour changes, the brightness does not.
  return rgb.map((c) => {
    const hue = toLinear(c) * k;
    return Math.min(1, Math.max(0, toSrgb(lum + (hue - lum) * TINT_AMOUNT)));
  });
}

/** Spotlight weight at a point: 1 at the centre, 0 at and beyond the radius. */
export function spot(u, v) {
  const dx = (u - SPOT.x) * (9 / 16); // the frame is 9:16, so measure in equal units
  const dy = v - SPOT.y;
  const d = Math.hypot(dx, dy) / (SPOT.radius * (9 / 16));
  const t = Math.min(1, d);
  const s = 1 - t * t * (3 - 2 * t); // smoothstep falloff
  return s;
}

const prepared = new Map();
function prepare(id) {
  let p = prepared.get(id);
  if (!p) {
    const pal = ALL_PALETTES[id];
    p = {
      vig: pal.vig,
      stops: pal.stops.map(([at, hex]) => [at, parseHex(hex).map(toLinear)]),
      spots: pal.spots.map((sp) => ({ ...sp, rgb: parseHex(sp.hex).map(toLinear) })),
    };
    prepared.set(id, p);
  }
  return p;
}

/** A palette's colour at one point (v from the top), as sRGB channels 0..1. */
export function paletteAt(id, u, v) {
  const { stops, spots, vig } = prepare(id);
  let i = 0;
  while (i < stops.length - 2 && v > stops[i + 1][0]) i++;
  const [a, ca] = stops[i];
  const [b, cb] = stops[i + 1];
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  let c = ca.map((q, k) => q + (cb[k] - q) * t);
  for (const sp of spots) {
    const dx = (u - sp.x) * (9 / 16); // equal units, as in spot()
    const d = Math.min(1, Math.hypot(dx, v - sp.y) / (sp.r * (9 / 16)));
    const w = (1 - d * d * (3 - 2 * d)) * sp.k;
    c = c.map((q, k) => q + (sp.rgb[k] - q) * w);
  }
  const dx = (u - 0.5) * (9 / 16);
  const vd = Math.min(1, Math.hypot(dx, v - 0.46) / 0.8);
  return c.map((q) => Math.min(1, Math.max(0, toSrgb(q * (1 - vig * vd * vd)))));
}

// Where the rig sits: the part of the frame an accent-coloured outline has to stand out in.
const RIG_ZONE = { u: [0.15, 0.85], v: [0.2, 0.7] };
/** The accent you get when a sheet has none (the LUKSO pink). */
export const DEFAULT_ACCENT = "#FF2975";
/**
 * An accent is flagged when, somewhere in the rig zone, it is both close in
 * brightness (contrast ratio under BLEND_MIN_RATIO) and close in colour (distance
 * in sRGB, 0..1.7, under BLEND_MIN_DISTANCE). Brightness alone would flag pink on
 * a green backdrop, which reads fine because the colours differ.
 */
export const BLEND_MIN_RATIO = 1.5;
export const BLEND_MIN_DISTANCE = 0.35;

/**
 * How well an accent colour stands out against a palette where the rig sits.
 * null for the modes that follow the accent themselves, or an accent that is not a colour.
 * `ratio` and `distance` are the worst (smallest) seen over that part of the frame.
 * @returns {{ ratio: number, distance: number, blends: boolean } | null}
 */
export function accentBlend(mode, accent) {
  const id = resolveBackground(mode);
  const rgb = parseHex(accent);
  if (!isPalette(id) || !rgb) return null;
  const a = luminance(rgb);
  let ratio = Infinity, distance = Infinity, blends = false;
  for (let v = RIG_ZONE.v[0]; v <= RIG_ZONE.v[1] + 1e-9; v += 0.05) {
    for (let u = RIG_ZONE.u[0]; u <= RIG_ZONE.u[1] + 1e-9; u += 0.1) {
      const bg = paletteAt(id, u, v);
      const b = luminance(bg);
      const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const d = Math.hypot(rgb[0] - bg[0], rgb[1] - bg[1], rgb[2] - bg[2]);
      ratio = Math.min(ratio, r);
      distance = Math.min(distance, d);
      if (r < BLEND_MIN_RATIO && d < BLEND_MIN_DISTANCE) blends = true;
    }
  }
  return { ratio, distance, blends };
}

/**
 * A CSS background for a small preview swatch of a mode (a gradient made from the
 * palette's own stops and spots; lift and bright get a neutral stand-in because
 * their colour follows the accent).
 */
export function swatchCss(mode) {
  const id = resolveBackground(mode);
  if (id === "void") return "#050507";
  if (id === "lift") return "radial-gradient(ellipse at 50% 44%, #4a3f46 0%, #14101a 85%)";
  if (id === "bright") return "radial-gradient(ellipse at 50% 44%, #8a6f7a 0%, #2a2030 85%)";
  const pal = ALL_PALETTES[id];
  const rgba = (hex, a) => {
    const [r, g, b] = parseHex(hex).map((x) => Math.round(x * 255));
    return `rgba(${r},${g},${b},${a})`;
  };
  const layers = pal.spots.map((sp) =>
    `radial-gradient(ellipse at ${Math.round(sp.x * 100)}% ${Math.round(sp.y * 100)}%, ${rgba(sp.hex, sp.k)} 0%, ${rgba(sp.hex, 0)} ${Math.round(sp.r * 100)}%)`);
  const base = `linear-gradient(to bottom, ${pal.stops.map(([at, hex]) => `${hex} ${Math.round(at * 100)}%`).join(", ")})`;
  return [...layers, base].join(", ");
}

/**
 * The colour at one point of the frame, as sRGB channels 0..1, or null for the
 * plain void (the caller keeps its own flat colour for that).
 * @param {string} mode
 * @param {string} accent  "#RRGGBB"
 * @param {number} u  0..1 from the left
 * @param {number} v  0..1 from the top
 */
export function backgroundAt(mode, accent, u, v) {
  const m = resolveBackground(mode);
  if (m === "void") return null;
  if (isPalette(m)) return paletteAt(m, u, v);
  const { centre, edge } = LEVELS[m];
  const lum = edge + (centre - edge) * spot(u, v);
  return tintAt(accent, lum);
}

/** The edge colour, which the fog uses so far things fade into the background. */
export function fogColour(mode, accent) {
  const m = resolveBackground(mode);
  if (m === "void") return null;
  if (isPalette(m)) return paletteAt(m, 0, 0.3); // the side edge, which is where far things fade out
  return tintAt(accent, LEVELS[m].edge);
}

/**
 * RGBA bytes for a small gradient texture. Row 0 is the BOTTOM of the frame,
 * which is how WebGL reads a data texture (it is not flipped).
 * Small on purpose: the GPU stretches it smoothly over the whole frame.
 */
export function backgroundPixels(mode, accent, width = 32, height = 64) {
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = backgroundAt(mode, accent, (x + 0.5) / width, 1 - (y + 0.5) / height);
      const i = (y * width + x) * 4;
      out[i] = Math.round(c[0] * 255);
      out[i + 1] = Math.round(c[1] * 255);
      out[i + 2] = Math.round(c[2] * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}
