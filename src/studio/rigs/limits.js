// Limits and clamping for the params every rig accepts.

// Limits for the params every rig accepts. Used by the renderer, the cue-sheet
// validator and the generated docs, so they can't disagree.
export const PARAM_LIMITS = {
  speed: { min: 0.1, max: 5, default: 1, zeroIgnored: true },
  scale: { min: 0.2, max: 3, default: 1, zeroIgnored: true },
  intensity: { min: 0.2, max: 3, default: 1, zeroIgnored: true },
  react: { min: 0, max: 3, default: 1, zeroIgnored: false },
  // Seconds the camera takes to ease into this cue from the previous one
  // (0 = hard cut). The sheet can set a default; read by timeline.js.
  transition: { min: 0, max: 3, default: 0.5, zeroIgnored: false },
};

// Positive finite number clamped to [min, max]; anything else -> fallback.
export function clampParam(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Finite number clamped to [min, max] (zero allowed); anything else -> fallback.
export function clampRange(value, fallback, min, max) {
  const n = Number(value);
  if (value === null || value === "" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
