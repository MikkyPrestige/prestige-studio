// Rigs that do not fit the standard wide framing. Each entry lowers the camera
// zoom and/or the label size for that rig alone; a missing number keeps the
// format's own. Measured from renders: the drawing stays inside the frame and
// above the caption, and bigger labels add no new overlap.
export const WIDE_FIT = Object.freeze({
  MONOLITH_RISE: { zoom: 1 },
  CAMERA_ORBIT_PUSH: { zoom: 1.05 },
  HELIX_SPIRAL: { zoom: 1.05 },
  RINGS_ASCEND: { zoom: 1 },
  KEY_MANAGER_GATE: { zoom: 1.15 },
  LSP9_VAULT_SPLIT: { badgeScale: 1.15 },
  RELAY_GASLESS: { zoom: 1.15 },
  SOCIAL_GRAPH_LINK: { zoom: 1.15 },
  SEED_VS_UP_COMPARE: { badgeScale: 1.25 },
  ONCHAIN_REGISTRY: { zoom: 1 },
  TILE_TYPES: { zoom: 1.15 },
  LINKED_DEPLOY: { zoom: 1.15 },
  SETUP_BUNDLE: { zoom: 1.15 },
  VU_NEEDLE: { zoom: 1.05 },
  MICROPHONE: { zoom: 1.05 },
  KEYBOARD_ROLL: { zoom: 1.15 },
});
