// The fixed-colour backgrounds. Pure data, no DOM, no WebGL: background.js turns
// these into colours and stage.js turns those into a texture.
//
// Unlike "lift" and "bright" (the accent scaled down to a soft spotlight) a
// palette has its own colours whatever the accent is, so clips from different
// templates do not all look alike. Any palette can be used with any accent; the
// validator warns when the accent is too close to the backdrop to read.
//
// Colours are sRGB hex, mixed in linear light. `stops` run top to bottom at a
// fraction of the frame height; each spot pulls the colour towards `hex` by `k`
// (0..1) at its centre, fading out smoothly at `r` (frame fractions, the frame
// is 9:16 so distances are measured in equal units). `vig` darkens the corners a
// little so the middle stays the lightest part.
//
// `group` is who it was designed for ("LUKSO" for the pink accent, "Music" for
// gold). It decides where the swatch sits in the picker and nothing else.
// Pink and its relatives (pink, magenta, rose, red, wine, purple) belong to LUKSO:
// the Music palettes never use them, and a test checks the hues. Velvet, Rosewood
// and Neon club are in that family, so they sit under LUKSO.

export const PALETTES = {
  dusk: {
    label: "Dusk", group: "LUKSO", hint: "Magenta-pink wall, violet core, coral glow",
    stops: [[0, "#B3185F"], [0.5, "#8C1C6E"], [1, "#C71F66"]],
    spots: [
      { x: 0.5, y: 0.44, r: 0.62, k: 0.9, hex: "#3B1FA8" }, // violet core behind the rig
      { x: 0.5, y: 1.04, r: 0.72, k: 0.4, hex: "#FF8A6A" }, // coral glow along the bottom
    ],
    vig: 0.15,
  },
  nightfall: {
    label: "Nightfall", group: "LUKSO", hint: "Indigo into violet and magenta, a coral rise",
    stops: [[0, "#14084F"], [0.45, "#3A1B9A"], [0.75, "#9A1F8E"], [1, "#F0605A"]],
    spots: [
      { x: 0.5, y: 0.44, r: 0.65, k: 0.45, hex: "#5B3BFF" },
      { x: 0.5, y: 1.04, r: 0.7, k: 0.5, hex: "#FF8A6A" },
    ],
    vig: 0.2,
  },
  lagoon: {
    label: "Lagoon", group: "LUKSO", hint: "Deep teal with a cyan glow",
    stops: [[0, "#052A40"], [0.5, "#084A62"], [1, "#0B6C78"]],
    spots: [
      { x: 0.5, y: 0.44, r: 0.6, k: 0.5, hex: "#12A4B4" },
    ],
    vig: 0.25,
  },
  ember: {
    label: "Ember", group: "LUKSO", hint: "Dark wine into red, an amber glow",
    stops: [[0, "#40092E"], [0.5, "#841A3E"], [1, "#D04A2C"]],
    spots: [
      { x: 0.5, y: 0.44, r: 0.6, k: 0.5, hex: "#A02052" },
      { x: 0.5, y: 1.04, r: 0.7, k: 0.45, hex: "#FFB04A" },
    ],
    vig: 0.2,
  },
  aurora: {
    label: "Aurora", group: "LUKSO", hint: "Navy and violet with a green glow up high",
    stops: [[0, "#071433"], [0.45, "#0B3B55"], [0.8, "#3B1B7A"], [1, "#5A1E8C"]],
    spots: [{ x: 0.5, y: 0.3, r: 0.45, k: 0.5, hex: "#1FD6A0" }],
    vig: 0.2,
  },
  royal: {
    label: "Royal", group: "LUKSO", hint: "Electric blue with a light-blue core",
    stops: [[0, "#0A1650"], [0.5, "#1432A8"], [1, "#2A1A8A"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.65, k: 0.5, hex: "#5C8CFF" }],
    vig: 0.2,
  },
  velvet: {
    label: "Velvet", group: "LUKSO", hint: "Dark red with a warm glow at the bottom",
    stops: [[0, "#2A0510"], [0.5, "#5A0F22"], [1, "#7A1A22"]],
    spots: [
      { x: 0.5, y: 0.44, r: 0.6, k: 0.6, hex: "#8A1A30" },
      { x: 0.5, y: 1.04, r: 0.7, k: 0.35, hex: "#E0603A" },
    ],
    vig: 0.2,
  },
  rosewood: {
    label: "Rosewood", group: "LUKSO", hint: "Dark mauve with a dusty-rose core",
    stops: [[0, "#2E1226"], [0.5, "#5A2342"], [1, "#7A3358"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.65, k: 0.55, hex: "#A24A78" }],
    vig: 0.2,
  },
  neonclub: {
    label: "Neon club", group: "LUKSO", hint: "Purple into hot magenta",
    stops: [[0, "#22063D"], [0.5, "#4A0F6E"], [1, "#B1136A"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.6, k: 0.5, hex: "#6A22C8" }],
    vig: 0.2,
  },
  cobalt: {
    label: "Cobalt", group: "Music", hint: "Deep blue with a bright blue core",
    stops: [[0, "#06123F"], [0.5, "#0F2E8A"], [1, "#1B2FA0"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.65, k: 0.5, hex: "#3B6BFF" }],
    vig: 0.2,
  },
  emerald: {
    label: "Emerald", group: "Music", hint: "Deep green with a lighter core",
    stops: [[0, "#03231A"], [0.5, "#0A4A33"], [1, "#0E6B4A"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.65, k: 0.5, hex: "#1FA877" }],
    vig: 0.2,
  },
  azure: {
    label: "Azure", group: "Music", hint: "Sky blue top and bottom, a deep navy core",
    stops: [[0, "#1C7CDC"], [0.5, "#0C4390"], [1, "#1E78CE"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.8, k: 0.8, hex: "#041636" }],
    vig: 0.2,
  },
  ocean: {
    label: "Ocean", group: "Music", hint: "Blue sliding into teal, a dark blue core",
    stops: [[0, "#0C5AA8"], [0.5, "#0A4A86"], [1, "#0E8A98"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.8, k: 0.65, hex: "#052A52" }],
    vig: 0.2,
  },
  forest: {
    label: "Forest", group: "Music", hint: "Green, a darker green core",
    stops: [[0, "#0E5A2A"], [0.5, "#093D1C"], [1, "#157A36"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.75, k: 0.6, hex: "#03180B" }],
    vig: 0.2,
  },
  copper: {
    label: "Copper", group: "Music", hint: "Brown into amber, a dark core and a golden glow below",
    stops: [[0, "#6A300A"], [0.5, "#5A280A"], [1, "#B8601A"]],
    spots: [
      { x: 0.5, y: 0.44, r: 0.75, k: 0.6, hex: "#2A1204" },
      { x: 0.5, y: 1.04, r: 0.7, k: 0.4, hex: "#FFC060" },
    ],
    vig: 0.2,
  },
  midnight: {
    label: "Midnight", group: "Music", hint: "A navy night with a golden glow rising from below",
    stops: [[0, "#10184E"], [0.55, "#0E2A5E"], [1, "#17504F"]],
    spots: [
      { x: 0.5, y: 0.44, r: 0.65, k: 0.45, hex: "#1F55AC" },
      { x: 0.5, y: 1.04, r: 0.75, k: 0.75, hex: "#CFAA2C" },
    ],
    vig: 0.2,
  },
  acid: {
    label: "Acid", group: "Music", hint: "Near black into a toxic green floor",
    stops: [[0, "#07170F"], [0.55, "#08291C"], [1, "#356005"]],
    spots: [{ x: 0.5, y: 1.04, r: 0.6, k: 0.5, hex: "#78C814" }],
    vig: 0.2,
  },
  jade: {
    label: "Jade night", group: "Music", hint: "Jade and teal around a dark core",
    stops: [[0, "#0B6656"], [0.5, "#06313A"], [1, "#0A586C"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.75, k: 0.7, hex: "#031418" }],
    vig: 0.2,
  },
  golden: {
    label: "Golden hour", group: "Music", hint: "Teal sky sinking into an amber evening",
    stops: [[0, "#0A4660"], [0.3, "#0C5C68"], [0.94, "#98601E"], [1, "#AC7428"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.6, k: 0.35, hex: "#08323C" }],
    vig: 0.2,
  },
  firstlight: {
    label: "First light", group: "Music", hint: "Night blue with morning gold at the bottom",
    stops: [[0, "#0A1232"], [0.5, "#1F3660"], [0.84, "#6E6452"], [1, "#B8945C"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.65, k: 0.3, hex: "#14234A" }],
    vig: 0.2,
  },
  storm: {
    label: "Storm", group: "Music", hint: "Slate blue clouds around a dark core",
    stops: [[0, "#36465A"], [0.5, "#1C2634"], [1, "#3E5268"]],
    spots: [{ x: 0.5, y: 0.44, r: 0.75, k: 0.7, hex: "#0C1118" }],
    vig: 0.2,
  },
};

// A song's chorus can wear a brighter copy of its background: every colour
// scaled up and the corners darkened less. They are set on single cues by the
// Song builder and are not in the picker. The number is how much brighter.
const scaled = (id, by) => {
  const p = PALETTES[id];
  const up = (hex) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by)).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  return {
    ...p,
    stops: p.stops.map(([at, hex]) => [at, up(hex)]),
    spots: p.spots.map((spot) => ({ ...spot, hex: up(spot.hex) })),
  };
};

const brighter = (id, by) => {
  const p = PALETTES[id];
  return { ...scaled(id, by), label: `${p.label}, brighter`, hint: `${p.label} lifted for a chorus`, vig: p.vig / 2 };
};
const deeper = (id) => {
  const p = PALETTES[id];
  return { ...scaled(id, DEEP_BY), label: `${p.label}, deeper`, hint: `${p.label} dimmed for a verse` };
};
const DEEP_BY = 0.68;

export const CHORUS_PALETTES = Object.fromEntries(Object.entries({
  midnight: 1.3, cobalt: 1.5, azure: 1.25, copper: 1.3, ocean: 1.3, emerald: 1.3,
  nightfall: 1.3, aurora: 1.5, royal: 1.3,
  acid: 1.4, jade: 1.35, golden: 1.2, firstlight: 1.25, storm: 1.3,
}).map(([id, by]) => [`${id}-lift`, brighter(id, by)]));

// The other step: verses on a dimmed copy of the backgrounds whose chorus is the
// brighter one. Also set on single cues only.
export const VERSE_PALETTES = Object.fromEntries(Object.keys(CHORUS_PALETTES).map((lift) => lift.replace("-lift", "")).map((id) => [`${id}-deep`, deeper(id)]));
