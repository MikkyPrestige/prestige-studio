// The typefaces a sheet can draw its captions, lyrics and thumbnail in. All but
// "standard" ship with the app (main.js imports them), so a sheet looks the same
// on every device. Scripts a face has no letters for fall back to the system font.

const SYSTEM = 'system-ui, -apple-system, sans-serif';
const own = (id, label, face, box, lyric) =>
  Object.freeze({ id, label, face, family: `"${face}", ${SYSTEM}`, box, lyric });

export const CAPTION_FONTS = Object.freeze([
  Object.freeze({ id: "standard", label: "Standard", face: null, family: SYSTEM, box: 700, lyric: 800 }),
  own("montserrat", "Montserrat", "Montserrat", 700, 800),
  own("anton", "Anton", "Anton", 400, 400),
  own("bebas", "Bebas Neue", "Bebas Neue", 400, 400),
  own("grotesk", "Space Grotesk", "Space Grotesk", 700, 700),
  own("playfair", "Playfair Display", "Playfair Display", 700, 800),
]);

export const FONT_IDS = Object.freeze(CAPTION_FONTS.map((f) => f.id));

/** The font with this id; anything else is the standard one. */
export const fontOf = (id) => CAPTION_FONTS.find((f) => f.id === id) ?? CAPTION_FONTS[0];

/** "captionSize" is a percentage of the usual size. */
export const CAPTION_SIZE = Object.freeze({ min: 60, max: 160, default: 100 });

export function captionScale(value) {
  const S = CAPTION_SIZE;
  return typeof value === "number" && Number.isFinite(value) ? Math.min(S.max, Math.max(S.min, value)) / 100 : 1;
}

/**
 * Resolves once a font's files are in memory, so a canvas draws with it instead
 * of a fallback. `text` picks which subsets are needed. Never rejects.
 */
export async function loadFont(id, text = "", weights = null) {
  const f = fontOf(id);
  const fonts = globalThis.document?.fonts;
  if (!f.face || !fonts?.load) return;
  const need = [...new Set(weights ?? [f.box, f.lyric])];
  await Promise.all(need.map((w) => fonts.load(`${w} 40px "${f.face}"`, text || undefined))).catch(() => {});
}
