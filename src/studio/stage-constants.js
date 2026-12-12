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
