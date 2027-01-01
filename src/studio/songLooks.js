// The looks the Song builder dresses a song in, and the order it takes its rigs
// in. A look is a background, one for each part of the song (verses, choruses and
// the stretches nobody sings), an accent, a lyric font and a transition that were
// chosen together. Pure: no DOM, randomness comes from the caller.

// A look whose chorus is a brighter copy of itself sings its verses on a deeper
// copy, so the step into the chorus can be seen.
const look = (id, name, group, background, chorus, rest, accent, font, transition, size = 100) =>
  Object.freeze({ id, name, group, background, chorus, rest, verse: chorus === `${background}-lift` ? `${background}-deep` : background, accent, font, transition, size });

export const SONG_LOOKS = Object.freeze([
  look("vault", "Vault", "Music", "forest", "copper", "midnight", "#D4AF37", "anton", "zoomin"),
  look("afterburn", "Afterburn", "Music", "cobalt", "cobalt-lift", "midnight", "#FF8A1F", "bebas", "slide", 120),
  look("cashout", "Cash Out", "Music", "copper", "copper-lift", "forest", "#FFE14D", "grotesk", "wipe"),
  look("voltage", "Voltage", "Music", "azure", "azure-lift", "storm", "#A6E22E", "montserrat", "whip"),
  look("lowtide", "Low Tide", "Music", "ocean", "ocean-lift", "forest", "#FF8A1F", "playfair", "ripple"),
  look("nightshift", "Night Shift", "Music", "forest", "emerald-lift", "midnight", "#55B6FF", "grotesk", "iris"),
  look("coolmoney", "Cool Money", "Music", "cobalt", "azure", "midnight", "#4DE8B0", "montserrat", "flash"),
  look("acidrain", "Acid Rain", "Music", "acid", "acid-lift", "storm", "#3DD6F5", "bebas", "tilt", 120),
  look("frontline", "Front Line", "Music", "storm", "storm-lift", "ocean", "#FF8A1F", "anton", "tilt"),
  look("jadenight", "Jade Night", "Music", "jade", "jade-lift", "midnight", "#D4AF37", "playfair", "ink"),
  look("goldenhour", "Golden Hour", "Music", "golden", "golden-lift", "cobalt", "#4DE8B0", "montserrat", "leak"),
  look("firstlight", "First Light", "Music", "firstlight", "firstlight-lift", "forest", "#D4AF37", "playfair", "bloom"),
  look("stormlight", "Storm Light", "Music", "storm", "storm-lift", "midnight", "#55B6FF", "grotesk", "bloom"),
  look("daybreak", "Daybreak", "Music", "firstlight", "firstlight-lift", "ocean", "#A6E22E", "anton", "leak"),
  look("dusk", "Dusk", "LUKSO", "dusk", "nightfall", "royal", "#FF2975", "anton", "zoom"),
  look("afterglow", "Afterglow", "LUKSO", "nightfall", "nightfall-lift", "royal", "#FF6B5E", "montserrat", "doors"),
  look("aurora", "Aurora", "LUKSO", "aurora", "aurora-lift", "royal", "#FF2975", "grotesk", "spin"),
  look("signal", "Signal", "LUKSO", "royal", "royal-lift", "nightfall", "#E83AC8", "bebas", "glitch", 120),
]);

export const LOOK_GROUPS = Object.freeze(["Music", "LUKSO"]);

export const lookById = (id) => SONG_LOOKS.find((l) => l.id === id) ?? null;

/**
 * A look from `group` that is not `current` and was not among the last few
 * built (half the group, rounded down). `used` is oldest first. `only` narrows
 * the group to a mood's looks, when it has any there.
 */
export function pickLook(group, used = [], current = null, random = Math.random, only = null) {
  const inGroup = SONG_LOOKS.filter((l) => l.group === group);
  const narrowed = only ? inGroup.filter((l) => only.includes(l.id)) : [];
  const all = narrowed.length ? narrowed : inGroup;
  const recent = used.filter((id) => all.some((l) => l.id === id)).slice(-Math.floor(all.length / 2));
  let open = all.filter((l) => l.id !== current && !recent.includes(l.id));
  if (open.length === 0) open = all.filter((l) => l.id !== current);
  return open[Math.floor(random() * open.length) % open.length];
}

/** `sheet` wearing `chosen`; with no look it is returned as it is. */
export function applyLook(sheet, chosen) {
  if (!chosen) return sheet;
  const out = {
    ...sheet,
    background: chosen.background,
    accent: chosen.accent,
    captionFont: chosen.font,
    captionSize: chosen.size,
    transitionStyle: chosen.transition,
  };
  if (chosen.size === 100) delete out.captionSize;
  return out;
}

// mulberry32: the same seed always gives the same order
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The rig order for each kind of section. Seed 0 is the order as given. A rig
 * picked by hand (picks[kind][place]) stays in its place whatever the seed.
 */
export function orderSets(defaults, picks = {}, seed = 0) {
  const out = {};
  Object.entries(defaults).forEach(([kind, list], k) => {
    const own = picks[kind] ?? {};
    const taken = new Set(Object.values(own));
    let pool = [...list];
    if (seed) {
      const random = seeded(seed + k * 7919);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      pool = pool.filter((id) => !taken.has(id));
    }
    let next = 0;
    out[kind] = list.map((id, i) => own[i] ?? (seed ? pool[next++] ?? id : id));
  });
  return out;
}
