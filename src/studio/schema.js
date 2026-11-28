export const BRAND_PALETTE = {
  void: "#050507",
  pink: "#FF2975",
  gold: "#D4AF37",
  ivory: "#F4F1EA",
};

export const VALID_ACTIONS = [
  // Original 10
  "MONOLITH_RISE",
  "CARTOGRAPHY_TRACE",
  "NODE_IGNITE",
  "SIGNAL_ARC",
  "VAULT_LOCK",
  "PRISM_SPLIT",
  "CHAMBER_SCAN",
  "GRAVITY_CONVERGE",
  "CAMERA_ORBIT_PUSH",
  "HOLD_RESOLVE",
  // Motion & Geometry 10
  "WAVEFORM_PULSE",
  "HELIX_SPIRAL",
  "ORBITAL_ATOM",
  "PORTAL_TUNNEL",
  "DATA_MATRIX",
  "CROWN_HALO",
  "SHATTER_SCATTER",
  "RINGS_ASCEND",
  "PENDULUM_SWING",
  "GRID_RIPPLE",
  // LUKSO & Universal Profile Concept Rigs (11)
  "LUKSO_NETWORK",
  "UP_PROFILE_HUB",
  "KEY_MANAGER_GATE",
  "PERMISSION_MATRIX",
  "LSP9_VAULT_SPLIT",
  "MULTICALL_BATCH",
  "RELAY_GASLESS",
  "ASSET_RECEIVE_FLOW",
  "SOCIAL_GRAPH_LINK",
  "SEED_VS_UP_COMPARE",
  "ONCHAIN_REGISTRY",
];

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

export function parseCueSheet(jsonString) {
  const data = JSON.parse(jsonString);
  if (!data || !Array.isArray(data.cues) || data.cues.length === 0) {
    throw new Error('Cue sheet must contain a non-empty "cues" array.');
  }
  const maxCueEnd = Math.max(...data.cues.map((c) => Number(c.end) || 0));
  return {
    title: data.title || "ZERO PRESTIGE",
    accent: data.accent || BRAND_PALETTE.pink,
    duration: Number(data.duration) || maxCueEnd || 5.0,
    cues: data.cues.map((cue, idx) => {
      if (!VALID_ACTIONS.includes(cue.action)) {
        throw new Error(`Cue #${idx + 1} has unknown action: "${cue.action}"`);
      }
      return {
        start: Number(cue.start),
        end: Number(cue.end),
        action: cue.action,
        caption: cue.caption || "",
        params: cue.params || {},
      };
    }),
  };
}
