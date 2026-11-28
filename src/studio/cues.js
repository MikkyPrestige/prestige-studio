// Pure cue maths with no dependencies, so the renderer, the schema, the camera
// timeline and the tests can all share one definition without import cycles.

// Tolerance for floating point drift when a frame time lands on a boundary
// (for example 99 / 30 against a cue that ends at 3.3).
export const BOUNDARY_EPS = 1e-9;

// 0..1 progress of `t` through the cue (0 before it starts, 1 after it ends).
export function cueProgress(cue, t) {
  if (!cue || !(cue.end > cue.start)) return 0;
  return Math.max(0, Math.min(1, (t - cue.start) / (cue.end - cue.start)));
}

/**
 * The cue shown at time `t`. Cues are half-open, [start, end): at an exact
 * boundary the cue that starts there wins over the one that ends there, so
 * back-to-back cues switch on the right frame. If cues overlap, the one listed
 * first wins. At the very last instant of the clip (scrubbing to the end) the
 * final cue stays on screen instead of the stage going blank.
 */
export function getActiveCue(cues, t) {
  if (!Array.isArray(cues) || !Number.isFinite(t)) return null;
  const hit = cues.find(
    (c) => t >= c.start - BOUNDARY_EPS && t < c.end - BOUNDARY_EPS,
  );
  if (hit) return hit;

  const lastEnd = cues.reduce((m, c) => Math.max(m, c.end), -Infinity);
  if (Math.abs(t - lastEnd) <= BOUNDARY_EPS) {
    return cues.find((c) => Math.abs(c.end - lastEnd) <= BOUNDARY_EPS) || null;
  }
  return null;
}
