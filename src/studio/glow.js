// How bright the glow (bloom) is. One place, no DOM, so the numbers can be
// tuned and tested. stage.js uses these for every frame.
//
// Lowered in patch 48: at the old values (0.55 base, +0.4 with audio, exposure
// 1.08) a loud moment pushed gold, cyan and white scenes to pure white, so the
// colour was lost. These are about 0.65 of those.

export const GLOW_BASE = 0.36; // bloom strength with no audio, at intensity 1
export const GLOW_AUDIO = 0.26; // extra strength at full audio energy, at react 1
export const EXPOSURE = 1.0; // tone-mapping exposure

/**
 * Bloom strength for one cue.
 * @param {number} energy     0..1 audio energy at this moment (0 with no audio)
 * @param {number} react      the cue's audio reaction (0 = ignore audio)
 * @param {number} intensity  the cue's intensity setting (1 = normal)
 */
export function glowStrength(energy, react, intensity) {
  return (GLOW_BASE + energy * GLOW_AUDIO * react) * intensity;
}
