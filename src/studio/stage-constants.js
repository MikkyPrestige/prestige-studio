// Output format constants, kept apart from stage.js so pure modules (the
// cue-sheet validator, tests) can use them without loading Three.js.
export const OUTPUT_WIDTH = 1080;
export const OUTPUT_HEIGHT = 1920;
export const OUTPUT_FPS = 30;
// Vertical centre of the brand strip at the top of the frame, in output pixels.
// The preview mirrors it in CSS (.top-header, 6.25%).
export const HEADER_Y = 120;

// Big filled glowing surfaces (a speaker cap, a record label) use this instead of the full
// 2.4x glow, which turns a light accent such as gold into a flat cream-white disc.
export const SURFACE_GLOW = 1.4;
// Thin shapes that light up (halo rays, prism beams) use this: they still bloom, but stay the accent
// colour instead of the cream-white that the full 2.4x glow gives gold.
export const LIT_GLOW = 2.0;
// Solid shapes that light up on a beat (a hit pad, a note gem, an LED peak) use this: the brightest
// level that stays under the bloom threshold, so a big lit square is bright gold, not a white blot.
export const SOLID_LIT = 1.8;
// Bloom starts at a brightness of about 0.82. A light accent (cyan, white) is already bright, so tints are
// scaled down for it until the brightest solid tint (SOLID_LIT) sits just under this. Gold and pink are unchanged.
export const TINT_CEILING = 0.84;

/** Scale for tint materials so the brightest solid tint of this accent stays under the bloom threshold. */
export function tintScale(accent) {
  const lum = 0.2126 * accent.r + 0.7152 * accent.g + 0.0722 * accent.b;
  return lum <= 0 ? 1 : Math.min(1, TINT_CEILING / (SOLID_LIT * lum));
}
