// Starter cue sheets. Each is built from real rigs and passes the validator
// with no errors and no warnings (tests/templates.test.js checks that), so a
// template is always a safe place to start from. Captions state only things
// that are true of LUKSO's standards (LSP0, LSP1, LSP6, LSP7/8, LSP9, LSP15,
// ERC725Y); the "Hook · Proof · CTA" captions are placeholders to rewrite.

import { DEFAULT_CUE_SHEET, BRAND_PALETTE } from "./schema.js";

const cue = (start, end, action, caption, params = {}) => ({ start, end, action, caption, params });
const clone = (v) => JSON.parse(JSON.stringify(v));

export const TEMPLATES = [
  {
    id: "lukso-architecture",
    name: "LUKSO Architecture",
    description: "The default tour: network, Universal Profile, Key Manager, vaults.",
    group: "LUKSO",
    sheet: clone(DEFAULT_CUE_SHEET),
  },
  {
    id: "gasless-in-3-beats",
    name: "Gasless in 3 beats",
    description: "Seed phrase vs Universal Profile, relayed transactions, batched calls.",
    group: "LUKSO",
    sheet: {
      title: "02 GASLESS IN 3 BEATS",
      accent: BRAND_PALETTE.pink,
      duration: 10,
      cues: [
        cue(0, 3.5, "SEED_VS_UP_COMPARE", "A SEED PHRASE IS ONE KEY. A UNIVERSAL PROFILE IS AN ACCOUNT."),
        cue(3.5, 7, "RELAY_GASLESS", "RELAYED TRANSACTIONS LET SOMEONE ELSE PAY THE GAS."),
        cue(7, 10, "MULTICALL_BATCH", "BATCH SEVERAL CALLS INTO ONE TRANSACTION."),
      ],
    },
  },
  {
    id: "permissions-explained",
    name: "Permissions explained",
    description: "Controllers, the permission matrix, and a vault with its own rules.",
    group: "LUKSO",
    sheet: {
      title: "03 PERMISSIONS EXPLAINED",
      accent: BRAND_PALETTE.gold,
      duration: 12,
      cues: [
        cue(0, 4, "KEY_MANAGER_GATE", "EVERY CONTROLLER GOES THROUGH THE LSP6 KEY MANAGER."),
        cue(4, 8, "PERMISSION_MATRIX", "EACH CONTROLLER GETS ONLY THE PERMISSIONS IT NEEDS."),
        cue(8, 12, "LSP9_VAULT_SPLIT", "KEEP EXPERIMENTS IN A SEPARATE LSP9 VAULT."),
      ],
    },
  },
  {
    id: "assets-and-social",
    name: "Assets & social",
    description: "Receiving assets, following profiles, and reading on-chain data.",
    group: "LUKSO",
    sheet: {
      title: "04 ASSETS & SOCIAL",
      accent: BRAND_PALETTE.pink,
      duration: 12,
      cues: [
        cue(0, 4, "ASSET_RECEIVE_FLOW", "LSP7 AND LSP8 ASSETS CAN NOTIFY THE PROFILE THEY ARRIVE AT."),
        cue(4, 8, "SOCIAL_GRAPH_LINK", "PROFILES CONNECT TO EACH OTHER."),
        cue(8, 12, "ONCHAIN_REGISTRY", "PROFILE DATA LIVES ON-CHAIN AS ERC725Y KEYS."),
      ],
    },
  },
  {
    id: "hook-proof-cta",
    name: "Hook · Proof · CTA",
    description: "A generic three-part short. Rewrite the captions for your topic.",
    group: "General",
    sheet: {
      title: "YOUR TITLE HERE",
      accent: BRAND_PALETTE.pink,
      duration: 15,
      cues: [
        cue(0, 4, "PORTAL_TUNNEL", "THE HOOK: ONE LINE THAT MAKES THEM STAY."),
        cue(4, 11, "DATA_MATRIX", "THE PROOF: SHOW HOW IT WORKS."),
        cue(11, 15, "CROWN_HALO", "THE CALL TO ACTION."),
      ],
    },
  },
  {
    id: "camera-showcase",
    name: "Camera showcase",
    description: "Slow, long transitions: a good way to see the camera moves.",
    group: "General",
    sheet: {
      title: "CAMERA SHOWCASE",
      accent: BRAND_PALETTE.gold,
      duration: 14,
      cues: [
        cue(0, 5, "CARTOGRAPHY_TRACE", "TRACE THE MAP."),
        cue(5, 10, "CAMERA_ORBIT_PUSH", "ORBIT AND PUSH IN.", { transition: 1.5 }),
        cue(10, 14, "HOLD_RESOLVE", "HOLD, THEN RESOLVE.", { transition: 1.5 }),
      ],
    },
  },
  {
    id: "blank-starter",
    name: "Blank starter",
    description: "One cue. Start from here and add your own.",
    group: "General",
    sheet: {
      title: "UNTITLED",
      accent: BRAND_PALETTE.pink,
      duration: 6,
      cues: [cue(0, 6, "MONOLITH_RISE", "YOUR CAPTION HERE.")],
    },
  },
];

export const getTemplate = (id) => TEMPLATES.find((t) => t.id === id) || null;

/** The editor text for a template (a fresh copy every time). */
export function templateText(id) {
  const t = getTemplate(id);
  return t ? JSON.stringify(clone(t.sheet), null, 2) : null;
}
