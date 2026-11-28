import { ACTION_IDS } from "./actions.js";
import { validateCueSheet, formatProblem } from "./validate.js";

export const BRAND_PALETTE = {
  void: "#050507",
  pink: "#FF2975",
  gold: "#D4AF37",
  ivory: "#F4F1EA",
};

// Derived from the rig registry so the schema, the rigs and the generated
// docs can never drift apart. To add an action, add it to ACTION_REGISTRY.
export const VALID_ACTIONS = ACTION_IDS;

export const DEFAULT_CUE_SHEET = {
  title: "01 LUKSO ARCHITECTURE",
  accent: "#FF2975",
  duration: 12.0,
  cues: [
    {
      start: 0.0,
      end: 3.0,
      action: "LUKSO_NETWORK",
      caption: "LUKSO IS BUILT FOR CREATIVE & SOCIAL ECONOMIES.",
      params: {},
    },
    {
      start: 3.0,
      end: 6.0,
      action: "UP_PROFILE_HUB",
      caption: "YOUR UNIVERSAL PROFILE HOLDS METADATA, ASSETS & IDENTITY.",
      params: {},
    },
    {
      start: 6.0,
      end: 9.0,
      action: "KEY_MANAGER_GATE",
      caption: "LSP6 KEY MANAGER VERIFIES EVERY CONTROLLER PERMISSION.",
      params: {},
    },
    {
      start: 9.0,
      end: 12.0,
      action: "LSP9_VAULT_SPLIT",
      caption: "SEPARATE MAIN ASSETS FROM EXPERIMENTAL VAULTS.",
      params: {},
    },
  ],
};

/**
 * Validates and loads a cue sheet (JSON text or object), filling in defaults.
 * Never throws: check `errors` before using `sheet`.
 * @returns {{ sheet: object|null, errors: Problem[], warnings: Problem[] }}
 */
export function loadCueSheet(input) {
  const { sheet, errors, warnings } = validateCueSheet(input);
  if (!sheet) return { sheet: null, errors, warnings };
  return {
    sheet: {
      ...sheet,
      title: sheet.title || "ZERO PRESTIGE",
      accent: sheet.accent || BRAND_PALETTE.pink,
    },
    errors,
    warnings,
  };
}

// Throwing variant: the message lists every error.
export function parseCueSheet(jsonString) {
  const { sheet, errors } = loadCueSheet(jsonString);
  if (!sheet) {
    const err = new Error(errors.map(formatProblem).join(" | "));
    err.problems = errors;
    throw err;
  }
  return sheet;
}

// Tolerance for floating point drift when a frame time lands on a boundary
// (for example 99 / 30 against a cue that ends at 3.3).
const BOUNDARY_EPS = 1e-9;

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
