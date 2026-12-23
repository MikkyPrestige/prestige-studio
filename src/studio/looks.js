// "Looks": how well an accent colour reads on a background, and which accent to
// suggest when it does not. No DOM, no WebGL, so it is tested directly.
//
// The measure is the contrast ratio between the accent and the background,
// averaged over the part of the frame where the rig sits. The worst spot is
// not used: a glow behind a rig always has a bright patch, and the rigs keep
// their dark bodies and outlines there. The average tracks what the eye sees.
//
// Colour rule: pink is for LUKSO clips. A Music background (which is also what
// the General templates use) never gets pink suggested, and Auto colour moves
// a pink accent off it. Dark, Lift and Bright do not say what the clip is, so a
// pink accent is left alone there but is never suggested.

import { BACKGROUND_CHOICES, accentBlend, backgroundAt, luminance, parseHex, resolveBackground } from "./background.js";
import { BRAND_PALETTE } from "./schema.js";

/** The accent swatches, in picker order. */
export const ACCENT_SWATCHES = [
  { id: "pink", hex: BRAND_PALETTE.pink, name: "Pink", hint: "LUKSO" },
  { id: "gold", hex: BRAND_PALETTE.gold, name: "Gold", hint: "music" },
  { id: "cyan", hex: BRAND_PALETTE.cyan, name: "Cyan", hint: "general" },
  { id: "ivory", hex: BRAND_PALETTE.ivory, name: "Ivory", hint: "" },
];

export const GOOD_RATIO = 3.0; // reads clearly
export const OK_RATIO = 1.9; // reads, but not boldly; below this it is hard to see (every built-in template sits above it)

// The part of the frame where a rig sits, as fractions from the left and top.
const ZONE = { u: [0.15, 0.85], v: [0.2, 0.7] };
const FLAT_VOID = "#050507"; // the plain dark background has no gradient

const sameHex = (a, b) => typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();

export const levelOf = (ratio) => (ratio >= GOOD_RATIO ? "good" : ratio >= OK_RATIO ? "ok" : "low");

/** "Basic", "LUKSO" or "Music" for a background id. Unknown ids count as Basic. */
export function backgroundGroup(mode) {
  const id = resolveBackground(mode);
  return BACKGROUND_CHOICES.find((b) => b.id === id)?.group ?? "Basic";
}

const fitCache = new Map();

/**
 * How an accent reads on a background.
 * @returns {{ ratio: number, level: "good" | "ok" | "low" } | null}  null if the accent is not a colour
 */
export function accentFit(mode, accent) {
  const rgb = parseHex(accent);
  if (!rgb) return null;
  const id = resolveBackground(mode);
  const key = `${id}|${String(accent).toUpperCase()}`;
  let hit = fitCache.get(key);
  if (!hit) {
    const a = luminance(rgb);
    let sum = 0;
    let n = 0;
    for (let v = ZONE.v[0]; v <= ZONE.v[1] + 1e-9; v += 0.05) {
      for (let u = ZONE.u[0]; u <= ZONE.u[1] + 1e-9; u += 0.1) {
        const bg = backgroundAt(id, accent, u, v) || parseHex(FLAT_VOID);
        const b = luminance(bg);
        sum += (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        n++;
      }
    }
    const ratio = sum / n;
    // An accent the validator already warns about is low whatever its average.
    const blends = accentBlend(id, accent)?.blends === true;
    hit = { ratio, level: blends ? "low" : levelOf(ratio) };
    fitCache.set(key, hit);
  }
  return hit;
}

const isPink = (hex) => sameHex(hex, BRAND_PALETTE.pink);
const BRAND_BY_GROUP = { LUKSO: "pink", Music: "gold" };

/** Whether Auto colour may suggest this swatch on this background. */
export function suggestable(mode, swatch) {
  return !(swatch.id === "pink" && backgroundGroup(mode) !== "LUKSO");
}

/**
 * The accent to suggest for a background. The person's accent is kept when it
 * reads fine and breaks no colour rule; otherwise the brand colour of the
 * background's group is tried first, then the other colours, ivory last.
 * @returns {{ accent: string, name: string, changed: boolean, text: string }}
 */
export function autoAccent(mode, current) {
  const id = resolveBackground(mode);
  const label = BACKGROUND_CHOICES.find((b) => b.id === id)?.label ?? "this background";
  const group = backgroundGroup(id);
  const swatchOf = (hex) => ACCENT_SWATCHES.find((s) => sameHex(s.hex, hex));
  const nameOf = (hex) => swatchOf(hex)?.name ?? "Your colour";
  const cur = accentFit(id, current);

  const offRule = isPink(current) && group === "Music";
  if (cur && cur.level !== "low" && !offRule) {
    return { accent: current, name: nameOf(current), changed: false, text: `${nameOf(current)} already reads fine on ${label}.` };
  }

  const brand = ACCENT_SWATCHES.find((s) => s.id === BRAND_BY_GROUP[group]);
  const order = [
    ...(brand ? [brand] : []),
    ...ACCENT_SWATCHES.filter((s) => s !== brand && s.id !== "ivory").sort((a, b) => accentFit(id, b.hex).ratio - accentFit(id, a.hex).ratio),
    ACCENT_SWATCHES.find((s) => s.id === "ivory"),
  ].filter((s) => suggestable(id, s) && !sameHex(s.hex, current));

  const pick = order.find((s) => accentFit(id, s.hex).level !== "low")
    ?? order.reduce((best, s) => (accentFit(id, s.hex).ratio > accentFit(id, best.hex).ratio ? s : best));
  const why = offRule ? "Pink is for LUKSO clips" : `${nameOf(current)} was hard to see on ${label}`;
  return { accent: pick.hex, name: pick.name, changed: true, text: `Switched to ${pick.name}. ${why}.` };
}
