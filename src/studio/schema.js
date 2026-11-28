import { ACTION_IDS } from "./actions.js";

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
        throw new Error(
          `Cue #${idx + 1} has unknown action: "${cue.action}". Valid actions: ${VALID_ACTIONS.join(", ")}`,
        );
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
