// What can be set on a cue, per rig, described as data so the edit panel can
// build its fields from it. No DOM.
//
// The list of settings comes from the registry (`entry.keys`, the shared
// params and the LUKSO badge labels) and the ranges from the same constants the
// validator and the rigs use, so a rig that is added later shows up with the
// right fields. Two tests keep this honest: every key a rig reads has a field
// here, and the badge defaults below match what the rigs really draw.

import { ACTION_REGISTRY } from "./actions.js";
import { PARAM_LIMITS } from "./rigs/limits.js";
import { MONOLITH_MAX_COUNT, MONOLITH_SHAPES, NODE_SHAPES } from "./rigs/shapes.js";
import { BPM_RANGE, FREQ_RANGE, VINYL_STYLES } from "./validate.js";

export const MAX_BADGE_TEXT = 40;
export const DEFAULT_BPM = 96;
export const DEFAULT_COUNT = 3;
export const DEFAULT_FREQ = 101;

// What each LUKSO rig's badges say when no label is given. `label` is the main
// badge, `labels` the others in the order the rig takes them. Text is
// upper-cased by the rig. tests/paramSpecs.test.js builds every rig and compares.
export const BADGE_DEFAULTS = {
  LUKSO_NETWORK: { label: "LUKSO NETWORK", labels: ["LYX NATIVE", "LSP STANDARDS", "CREATIVE ECONOMY"] },
  UP_PROFILE_HUB: { label: "UNIVERSAL PROFILE", labels: ["LSP3 METADATA", "LSP7 / LSP8 ASSETS", "SOCIAL GRAPH"] },
  SOCIAL_GRAPH_LINK: { label: "LSP26 SOCIAL GRAPH", labels: [] },
  SEED_VS_UP_COMPARE: { label: "SMART ACCOUNT", labels: ["FRAGMENTED EOAS"] },
  RELAY_GASLESS: { label: "RELAYER SERVICE", labels: ["USER (0 LYX GAS)", "EXECUTED ON LUKSO"] },
  MULTICALL_BATCH: { label: "1-CLICK MULTICALL", labels: ["1. APPROVE", "2. SWAP", "3. STAKE"] },
  KEY_MANAGER_GATE: { label: "LSP6 KEY MANAGER", labels: ["CONTROLLER KEY", "UNIVERSAL PROFILE"] },
  PERMISSION_MATRIX: {
    label: "LSP6 PERMISSIONS",
    labels: ["SIGN MESSAGES", "SET DATA KEYS", "CALL CONTRACTS", "TRANSFER VALUE"],
    note: "Each of these gets \": ON\" or \": LOCKED\" added after it automatically.",
  },
  LSP9_VAULT_SPLIT: { label: "MAIN IDENTITY", labels: ["LSP9 VAULT"] },
  ASSET_RECEIVE_FLOW: { label: "LSP1 UNIVERSAL RECEIVER", labels: ["LSP7 / LSP8 ASSET"] },
  SINGLE_KEY_VAULT: { label: "ONE KEY", labels: ["LOSE IT, LOSE ALL"] },
  GAS_SPONSOR: { label: "RELAYER PAYS GAS", labels: ["YOU KEEP CONTROL"] },
  GAS_ALLOWANCE: { label: "SPONSOR COVERS GAS", labels: ["NO COVER, NO SEND"] },
  COIN_VS_ITEM: { label: "LSP7 COINS", labels: ["LSP8 UNIQUE ITEM"] },
  TOKEN_CARD: { label: "LSP4: TOKEN DETAILS", labels: ["NAME + CREATORS ONCHAIN", "IMAGE: LINKED FILE"] },
  PROFILE_SHELVES: { label: "LSP5: RECEIVED ASSETS", labels: ["LSP12: ISSUED ASSETS"] },
  RECEIVER_REACT: { label: "LSP1 REACTS", labels: ["ASSET ARRIVES"] },
  PROFILE_PAGE: { label: "LSP28: THE GRID", labels: ["YOUR PROFILE PAGE"] },
  TILE_TYPES: { label: "TILE TYPES", labels: ["MINI-APPS, TEXT, IMAGES, QR"] },
  MINI_APP_FRAME: { label: "IFRAME TILE", labels: ["WEB APP IN YOUR PROFILE"] },
  GRID_KEY_POINTER: { label: "LSP28 KEY", labels: ["HASH + LINK", "JSON FILE"] },
  SETDATA_GATE: { label: "SETDATA PERMISSION", labels: ["ANYONE CAN READ"] },
  PRIVATE_TAB: { label: "PRIVATE IS A HINT", labels: ["ONCHAIN DATA IS PUBLIC"] },
  BUILDING_BLOCKS: { label: "LYX COIN", labels: ["LSP STANDARDS"] },
  CONTRACT_ACCOUNT: { label: "SMART CONTRACT", labels: ["CODE, NOT JUST A KEY"] },
  PROFILE_TRAVELS: { label: "ONE PROFILE", labels: ["EVERY APP"] },
  APP_SCOPE: { label: "POSTING APP", labels: ["DATA: YES. COINS: NO."] },
  AGENT_REVOKE: { label: "AGENT KEY", labels: ["REVOKE ANYTIME"] },
  OWNER_ROOT: { label: "YOU STAY IN CHARGE", labels: ["OWNER KEY ON TOP"] },
  PROFILE_SURVIVES: { label: "ONE KEY LOST", labels: ["PROFILE STAYS"] },
  GUARDIAN_THRESHOLD: { label: "GUARDIANS", labels: ["THRESHOLD, E.G. 3 OF 5"] },
  RECOVERY_KEY_SCOPE: { label: "RECOVERY CONTRACT", labels: ["SWAP CONTROLLERS ONLY"] },
  GUARDIAN_PICKS: { label: "SAME NEW KEY", labels: ["SECRET MATCHES"] },
  KEY_SWAP: { label: "OLD KEY OUT", labels: ["NEW KEY IN"] },
  SAME_ADDRESS: { label: "SAME ADDRESS", labels: ["SAME ASSETS, SAME HISTORY"] },
  FOLLOW_REGISTRY: { label: "LSP26", labels: ["ONE SHARED REGISTRY"] },
  TWO_LISTS: { label: "FOLLOWS", labels: ["FOLLOWERS"] },
  FOLLOW_CALL: { label: "FOLLOW / UNFOLLOW", labels: ["ANY ADDRESS"] },
  FOLLOW_BATCH: { label: "FOLLOW MANY", labels: ["ONE TRANSACTION"] },
  FOLLOW_NOTIFY: { label: "NOTIFICATION", labels: ["PROFILE CAN REACT"] },
  FOLLOW_COUNTS: { label: "COUNTS", labels: ["PAGED LIST"] },
  FIXED_CODE: { label: "FIXED CODE", labels: ["NO NEW FUNCTIONS"] },
  CALL_FORWARD: { label: "LSP17 EXTENSION", labels: ["UNKNOWN CALL FORWARDED"] },
  SELECTOR_MAP: { label: "ONE ENTRY PER FUNCTION", labels: ["POINTS TO AN EXTENSION"] },
  PLUG_IN_EXTENSION: { label: "ADDEXTENSIONS", labels: ["CHANGEEXTENSIONS"] },
  CALLER_APPENDED: { label: "CALLER + VALUE APPENDED", labels: ["EXTENSION SEES THE PROFILE"] },
  EXTENSION_TRUST: { label: "CODE NEVER CHANGES", labels: ["TRUST EACH EXTENSION"] },
  MUTUAL_ADDRESS: { label: "NEEDS THE OTHER'S ADDRESS", labels: ["PROFILE + KEY MANAGER"] },
  LINKED_DEPLOY: { label: "LSP23 FACTORY", labels: ["ONE CALL, TWO CONTRACTS"] },
  ADDRESS_PREVIEW: { label: "ADDRESSES KNOWN FIRST", labels: ["THEN DEPLOYED"] },
  OWNERSHIP_HANDOFF: { label: "POST-DEPLOYMENT MODULE", labels: ["OWNERSHIP PASSES TO KEY MANAGER"] },
  SETUP_BUNDLE: { label: "SETUP DATA", labels: ["PROFILE, RECEIVER, CONTROLLER"] },
  CHAINS_MATCH: { label: "SAME INPUTS, SAME ADDRESS", labels: ["LSP16 + LSP23 SALT"] },
  OWNER_DETOUR: { label: "OLD WAY", labels: ["VIA THE KEY MANAGER"] },
  DIRECT_CALL: { label: "LSP20", labels: ["CALL THE PROFILE"] },
  FORWARD_TO_OWNER: { label: "NOT THE OWNER", labels: ["FORWARDED TO OWNER"] },
  CALL_CHECKLIST: { label: "PERMISSIONS, ALLOWED CALLS", labels: ["VALUE, CALLDATA"] },
  MAGIC_VALUE_GO: { label: "LSP20 MAGIC VALUE", labels: ["RETURNED TO RUN THE CALL"] },
  POST_CALL_CHECK: { label: "AFTER THE CALL", labels: ["RESULT CHECKED"] },
  ONE_STEP_LOSS: { label: "ONE STEP", labels: ["WRONG ADDRESS, CONTROL GONE"] },
  PENDING_OWNER: { label: "STEP 1: TRANSFEROWNERSHIP", labels: ["PENDING OWNER, NOT OWNER"] },
  ACCEPT_SWITCH: { label: "STEP 2: ACCEPTOWNERSHIP", labels: ["CONTROL CHANGES HERE"] },
  NEVER_ACCEPTS: { label: "NO ACCEPT", labels: ["CONTROL STAYS"] },
  TRANSFER_NOTICE: { label: "LSP1 NOTIFICATION", labels: ["PENDING TRANSFER"] },
  RENOUNCE_TWO_STEP: { label: "RENOUNCE: TWO CALLS", labels: ["WAIT, THEN NO OWNER"] },
  SILENT_TRANSFER: { label: "ERC-20 TRANSFER", labels: ["RECIPIENT NEVER CALLED"] },
  RECEIVER_SOCKET: { label: "UNIVERSALRECEIVER", labels: ["TYPEID + DATA"] },
  TYPEID_TAGS: { label: "TYPEID = HASH OF A NAME", labels: ["TOKENS · LYX · FOLLOW"] },
  TRANSFER_HOOK: { label: "CALLS BOTH SIDES", labels: ["WALLET: NO CALL"] },
  DELEGATE_SWAP: { label: "UNIVERSAL RECEIVER DELEGATE", labels: ["ADDRESS CAN CHANGE"] },
  ACCEPT_OR_REJECT: { label: "ACCEPT OR REVERT", labels: ["REVERT TO REJECT"] },
  OWNED_LIST: { label: "RECEIVED ASSETS", labels: ["LSP5 LIST"] },
  ASSET_MAP: { label: "MAP KEY PER ASSET", labels: ["TYPE TAG, NO DUPLICATES"] },
  AUTO_REGISTER: { label: "LSP1 DELEGATE", labels: ["ADDS THE ENTRY"] },
  ENTRY_REMOVED: { label: "BALANCE ZERO", labels: ["ENTRY REMOVED"] },
  ISSUED_LIST: { label: "ISSUED ASSETS", labels: ["LSP12 LIST"] },
  CROSS_LINK: { label: "TOKEN > CREATOR > LIST", labels: ["CHECK THE CROSS-LINK"] },
  ONCHAIN_REGISTRY: { label: "LSP3: PROFILE DATA", labels: ["LSP4: TOKEN METADATA", "LSP12: ISSUED ASSETS", "ERC725Y: STORAGE"] },
};

// Plain-language names for the settings every rig takes.
const SHARED = [
  { key: "speed", label: "Speed", hint: "1 is normal", step: 0.1 },
  { key: "scale", label: "Size", hint: "1 is normal", step: 0.05 },
  { key: "intensity", label: "Intensity", hint: "How strong the glow and motion are", step: 0.05 },
  { key: "react", label: "Audio reaction", hint: "How much it follows a loaded song or voiceover. 0 is not at all", step: 0.05 },
  { key: "transition", label: "Camera ease (s)", hint: "Seconds the camera takes to move into this cue. 0 is a hard cut", step: 0.1 },
];

// The settings only some rigs read.
const OWN = {
  shape: (action) => ({
    kind: "choice",
    key: "shape",
    label: "Shape",
    choices: action === "MONOLITH_RISE" ? MONOLITH_SHAPES : NODE_SHAPES,
  }),
  style: () => ({ kind: "choice", key: "style", label: "Style", choices: VINYL_STYLES }),
  count: () => ({ kind: "int", key: "count", label: "How many", min: 1, max: MONOLITH_MAX_COUNT, step: 1, default: DEFAULT_COUNT }),
  freq: () => ({ kind: "number", key: "freq", label: "Station (MHz)", hint: "FM, 88 to 108", min: FREQ_RANGE[0], max: FREQ_RANGE[1], step: 0.1, default: DEFAULT_FREQ }),
  bpm: () => ({ kind: "int", key: "bpm", label: "Tempo (BPM)", min: BPM_RANGE[0], max: BPM_RANGE[1], step: 1, default: DEFAULT_BPM }),
};

/**
 * The fields for one rig, in the order the panel shows them: badge text (LUKSO
 * rigs), the rig's own settings, then the shared ones. Null for an unknown rig.
 *
 * Field kinds:
 *   number  key, label, hint, min, max, step, default
 *   int     the same, whole numbers
 *   choice  key, label, choices (the first is the default)
 *   text    key "label": the main badge; default is what it says now
 *   texts   key "labels": one entry per other badge, `slots` of { default }
 */
export function paramSpecs(action) {
  if (typeof action !== "string" || !Object.hasOwn(ACTION_REGISTRY, action)) return null;
  const entry = ACTION_REGISTRY[action];
  const fields = [];

  const badges = BADGE_DEFAULTS[action];
  if (entry.category === "lukso" && badges) {
    fields.push({ kind: "text", key: "label", label: "Main badge", default: badges.label, max: MAX_BADGE_TEXT });
    if (badges.labels.length > 0) {
      fields.push({
        kind: "texts",
        key: "labels",
        label: "Other badges",
        slots: badges.labels.map((d) => ({ default: d })),
        note: badges.note || null,
        max: MAX_BADGE_TEXT,
      });
    }
  }

  for (const key of entry.keys || []) {
    const make = OWN[key];
    if (make) fields.push(make(action));
  }

  for (const s of SHARED) {
    const L = PARAM_LIMITS[s.key];
    fields.push({ kind: "number", key: s.key, label: s.label, hint: s.hint, min: L.min, max: L.max, step: s.step, default: L.default });
  }
  return { action, fields };
}
