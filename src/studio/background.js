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

export const BACKGROUNDS = ["void", "lift", "bright", "dusk"];
export const DEFAULT_BACKGROUND = "void";

// "dusk" is the LUKSO look: a bright magenta-pink wall with a violet core behind
// the rig and a warm coral glow along the bottom. Unlike lift and bright it is
// a fixed palette, not the accent scaled down, so it is built for the LUKSO
// pink. With any other accent it falls back to "lift" (see effectiveMode), and
// the validator says so.
//
// Colours are sRGB hex, mixed in linear light. `stops` run top to bottom at a
// fraction of the frame height; each spot pulls the colour towards `hex` by
// `k` (0..1) at its centre, fading out smoothly at `r` (frame fractions).
// `vig` darkens the corners a little so the middle stays the brightest part.
export const DUSK_ACCENT = "#FF2975";
export const DUSK = {
  stops: [[0, "#B3185F"], [0.5, "#8C1C6E"], [1, "#C71F66"]],
  spots: [
    { x: 0.5, y: 0.44, r: 0.62, k: 0.9, hex: "#3B1FA8" }, // violet core behind the rig
    { x: 0.5, y: 1.04, r: 0.72, k: 0.4, hex: "#FF8A6A" }, // coral glow along the bottom
  ],
  vig: 0.15,
};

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
  return BACKGROUNDS.includes(mode) ? mode : DEFAULT_BACKGROUND;
}

/** True for the LUKSO pink that "dusk" is designed around (any letter case). */
export function isDuskAccent(accent) {
  return String(accent || "").toUpperCase() === DUSK_ACCENT;
}

/** The mode that is really drawn: "dusk" with a non-pink accent is "lift". */
export function effectiveMode(mode, accent) {
  const m = resolveBackground(mode);
  return m === "dusk" && !isDuskAccent(accent) ? "lift" : m;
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

const DUSK_STOPS = DUSK.stops.map(([at, hex]) => [at, parseHex(hex).map(toLinear)]);
const DUSK_SPOTS = DUSK.spots.map((sp) => ({ ...sp, rgb: parseHex(sp.hex).map(toLinear) }));

/** The dusk colour at one point (v from the top), as sRGB channels 0..1. */
export function duskAt(u, v) {
  let i = 0;
  while (i < DUSK_STOPS.length - 2 && v > DUSK_STOPS[i + 1][0]) i++;
  const [a, ca] = DUSK_STOPS[i];
  const [b, cb] = DUSK_STOPS[i + 1];
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  let c = ca.map((q, k) => q + (cb[k] - q) * t);
  for (const sp of DUSK_SPOTS) {
    const dx = (u - sp.x) * (9 / 16); // equal units, as in spot()
    const d = Math.min(1, Math.hypot(dx, v - sp.y) / (sp.r * (9 / 16)));
    const w = (1 - d * d * (3 - 2 * d)) * sp.k;
    c = c.map((q, k) => q + (sp.rgb[k] - q) * w);
  }
  const dx = (u - 0.5) * (9 / 16);
  const vd = Math.min(1, Math.hypot(dx, v - 0.46) / 0.8);
  return c.map((q) => Math.min(1, Math.max(0, toSrgb(q * (1 - DUSK.vig * vd * vd)))));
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
  const m = effectiveMode(mode, accent);
  if (m === "void") return null;
  if (m === "dusk") return duskAt(u, v);
  const { centre, edge } = LEVELS[m];
  const lum = edge + (centre - edge) * spot(u, v);
  return tintAt(accent, lum);
}

/** The edge colour, which the fog uses so far things fade into the background. */
export function fogColour(mode, accent) {
  const m = effectiveMode(mode, accent);
  if (m === "void") return null;
  if (m === "dusk") return duskAt(0, 0.3); // the side edge, which is where far things fade out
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
