// "Looks": which accent colours read on which background, and which accent to
// suggest when one does not. No DOM, no WebGL, so it is tested directly.
//
// The answer is a stored table, not a formula. A rig glows, and the glow turns a
// pale accent (ivory, gold, yellow) into cream-white and washes out the wall
// behind it, most of all on bright mid-tone walls. No contrast number matched
// what the eye sees across the rigs, so every pair was looked at in a real
// render and the ones that read badly are listed in HARD_ON.
//
// If a palette's colours change, its entry in CHECKED_PALETTES stops matching
// and a test fails until the pairs have been looked at again.
//
// Colour rule: pink, coral, magenta and lavender are for LUKSO clips. A Music
// background (which is also what the General templates use) never gets one
// suggested, and Auto colour moves one off it. Dark, Lift and Bright do not say
// what the clip is, so such an accent is left alone there but is never suggested.

import { BACKGROUND_CHOICES, accentBlend, backgroundAt, isPalette, luminance, parseHex, resolveBackground } from "./background.js";
import { BRAND_PALETTE } from "./schema.js";

/** The accent swatches in picker order. `group` is the row they sit in. */
export const ACCENT_SWATCHES = [
  { id: "pink", hex: BRAND_PALETTE.pink, name: "Pink", group: "LUKSO" },
  { id: "coral", hex: "#FF6B5E", name: "Coral", group: "LUKSO" },
  { id: "magenta", hex: "#E83AC8", name: "Magenta", group: "LUKSO" },
  { id: "lavender", hex: "#B79CFF", name: "Lavender", group: "LUKSO" },
  { id: "gold", hex: BRAND_PALETTE.gold, name: "Gold", group: "Music" },
  { id: "yellow", hex: "#FFE14D", name: "Yellow", group: "Music" },
  { id: "orange", hex: "#FF8A1F", name: "Orange", group: "Music" },
  { id: "lime", hex: "#A6E22E", name: "Lime", group: "Music" },
  { id: "mint", hex: "#4DE8B0", name: "Mint", group: "Music" },
  { id: "sky", hex: "#55B6FF", name: "Sky", group: "Music" },
  { id: "cyan", hex: BRAND_PALETTE.cyan, name: "Cyan", group: "Any" },
  { id: "ivory", hex: BRAND_PALETTE.ivory, name: "Ivory", group: "Any" },
];

export const ACCENT_GROUPS = ["LUKSO", "Music", "Any"];
export const ACCENT_GROUP_LABEL = { LUKSO: "LUKSO", Music: "Music and General", Any: "Any clip" };

const LUKSO_ONLY = new Set(["pink", "coral", "magenta", "lavender"]);

/**
 * The checked table: for each accent, the backgrounds where it reads badly in a
 * real render (the glow washes the rig out, or rig and wall share a colour).
 * Anything not listed reads fine. Pink-family accents on Music backgrounds are a
 * colour rule, not a contrast problem, so they are not listed here.
 */
export const HARD_ON = {
  pink: ["bright"],
  coral: ["bright", "ember"],
  magenta: ["dusk", "neonclub", "rosewood"],
  lavender: ["bright", "nightfall", "aurora", "royal", "neonclub"],
  gold: ["bright", "nightfall", "aurora", "royal", "cobalt", "azure", "ocean", "emerald"],
  yellow: ["bright", "nightfall", "aurora", "lagoon", "royal", "cobalt", "emerald", "azure", "ocean", "golden"],
  orange: ["ember", "copper"],
  lime: ["bright", "emerald", "forest", "acid"],
  mint: ["bright", "lagoon", "aurora", "emerald", "ocean", "forest", "jade"],
  sky: ["bright", "lagoon", "royal", "cobalt", "azure", "ocean"],
  cyan: ["lagoon", "ocean"],
  ivory: ["bright", "lagoon", "royal", "cobalt", "emerald", "azure", "ocean", "forest", "copper", "midnight", "golden"],
};

/** A short fingerprint of a background's colours, to notice when a palette changes. */
export function backgroundFingerprint(mode) {
  const id = resolveBackground(mode);
  let h = 5381;
  for (const [u, v] of [[0.5, 0.44], [0.15, 0.2], [0.85, 0.2], [0.15, 0.7], [0.85, 0.7], [0.5, 0.95], [0.5, 0.05]]) {
    const c = backgroundAt(id, "#FFFFFF", u, v) || [0.02, 0.02, 0.03];
    for (const x of c) h = ((h * 33) ^ Math.round(x * 255)) >>> 0;
  }
  return h.toString(36);
}

/**
 * The fingerprint of each background at the moment its pairs were looked at.
 * Change a palette and the test for this fails until the sheets are re-checked
 * and these values are updated with the table.
 */
export const CHECKED_PALETTES = {
  void: "1lok5vx",
  lift: "1g73a33",
  bright: "12ge4bv",
  dusk: "436ecf",
  nightfall: "5u7qei",
  lagoon: "1i2xulo",
  ember: "b2zn5g",
  aurora: "k1xy9a",
  royal: "vcza9s",
  velvet: "1aeio1a",
  rosewood: "1eknath",
  neonclub: "upohv8",
  cobalt: "180cm9w",
  emerald: "clq4c0",
  azure: "17tb47m",
  ocean: "18qhoct",
  forest: "ipizcm",
  copper: "1xub8js",
  midnight: "hmjojg",
  acid: "hvxwfr",
  jade: "156pb3q",
  golden: "c6nq08",
  firstlight: "cvs9q6",
  storm: "16ajuwv",
};

const sameHex = (a, b) => typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();
const swatchOf = (hex) => ACCENT_SWATCHES.find((s) => sameHex(s.hex, hex));
const labelOf = (id) => BACKGROUND_CHOICES.find((b) => b.id === id)?.label ?? "this background";

/** "Basic", "LUKSO" or "Music" for a background id. Unknown ids count as Basic. */
export function backgroundGroup(mode) {
  const id = resolveBackground(mode);
  return BACKGROUND_CHOICES.find((b) => b.id === id)?.group ?? "Basic";
}

/** Whether Auto colour may suggest this swatch on this background. */
export function suggestable(mode, swatch) {
  return !(LUKSO_ONLY.has(swatch.id) && backgroundGroup(mode) !== "LUKSO");
}

// A custom colour has not been looked at, but one that is plainly the colour of the
// wall can still be called out. The palettes have a check of their own; Dark, Lift
// and Bright are judged by the average contrast where the rig sits.
const FLAT_VOID = "#050507";
const ZONE = { u: [0.15, 0.85], v: [0.2, 0.7] };
const PLAIN_MIN_RATIO = 1.9;
function customBlends(id, accent) {
  if (isPalette(id)) return accentBlend(id, accent)?.blends === true;
  const a = luminance(parseHex(accent));
  let sum = 0;
  let n = 0;
  for (let v = ZONE.v[0]; v <= ZONE.v[1] + 1e-9; v += 0.05) {
    for (let u = ZONE.u[0]; u <= ZONE.u[1] + 1e-9; u += 0.1) {
      const b = luminance(backgroundAt(id, accent, u, v) || parseHex(FLAT_VOID));
      sum += (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      n++;
    }
  }
  return sum / n < PLAIN_MIN_RATIO;
}

/**
 * How an accent reads on a background.
 *  - "good": checked, reads fine
 *  - "low": checked, hard to see (or the validator says it blends into the wall)
 *  - "locked": a LUKSO colour on a Music background
 *  - "unchecked": a custom colour, which has not been looked at
 * @returns {{ level: "good" | "low" | "locked" | "unchecked", swatch: object | null } | null} null if not a colour
 */
export function accentStatus(mode, accent) {
  if (!parseHex(accent)) return null;
  const id = resolveBackground(mode);
  const swatch = swatchOf(accent) ?? null;
  if (swatch) {
    if (LUKSO_ONLY.has(swatch.id) && backgroundGroup(id) === "Music") return { level: "locked", swatch };
    return { level: HARD_ON[swatch.id].includes(id) ? "low" : "good", swatch };
  }
  return { level: customBlends(id, accent) ? "low" : "unchecked", swatch: null };
}

/**
 * What the panel says about the current accent, or null when there is nothing to say.
 * @returns {{ kind: "warn" | "info", text: string } | null}
 */
export function accentNote(mode, accent) {
  const s = accentStatus(mode, accent);
  if (!s) return null;
  const id = resolveBackground(mode);
  const name = s.swatch?.name ?? "This colour";
  if (s.level === "low") return { kind: "warn", text: `${name} is hard to see on ${labelOf(id)}. Press Auto colour.` };
  if (s.level === "locked") return { kind: "warn", text: `${name} is for LUKSO clips. Press Auto colour.` };
  if (s.level === "unchecked") return { kind: "info", text: `Custom colour: not checked against ${labelOf(id)}.` };
  return null;
}

// Which colour Auto colour tries first, in order. LUKSO clips lead with pink, the
// others with gold; every list ends on the colours that work almost everywhere.
const ORDER = {
  LUKSO: ["pink", "lavender", "coral", "magenta", "cyan", "ivory", "gold", "sky", "mint", "orange", "lime", "yellow"],
  Music: ["gold", "cyan", "sky", "mint", "orange", "lime", "yellow", "ivory"],
  Basic: ["gold", "cyan", "sky", "mint", "orange", "lime", "yellow", "ivory"],
};

/**
 * The accent to suggest for a background. The person's accent is kept when it reads
 * and breaks no colour rule; otherwise the first colour in the group's order that
 * reads is used.
 * @returns {{ accent: string, name: string, changed: boolean, kind: "kept" | "changed" | "stuck", text: string }}
 */
export function autoAccent(mode, current) {
  const id = resolveBackground(mode);
  const label = labelOf(id);
  const status = accentStatus(id, current);
  const nameOf = (hex) => swatchOf(hex)?.name ?? "Your colour";

  if (status && (status.level === "good" || status.level === "unchecked")) {
    const text = status.level === "good" ? `${nameOf(current)} already reads fine on ${label}.` : `Custom colour kept. It has not been checked against ${label}.`;
    return { accent: current, name: nameOf(current), changed: false, kind: "kept", text };
  }

  const group = backgroundGroup(id);
  const pick = ORDER[group]
    .map((k) => ACCENT_SWATCHES.find((s) => s.id === k))
    .find((s) => suggestable(id, s) && !sameHex(s.hex, current) && accentStatus(id, s.hex).level === "good");
  if (!pick) return { accent: current, name: nameOf(current), changed: false, kind: "stuck", text: `No colour in the list reads well on ${label}.` };
  const why = status?.level === "locked" ? `${nameOf(current)} is for LUKSO clips` : `${nameOf(current)} was hard to see on ${label}`;
  return { accent: pick.hex, name: pick.name, changed: true, kind: "changed", text: `Switched to ${pick.name}. ${why}.` };
}
