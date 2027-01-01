// Rigs that would draw behind a three-line lyric: how much smaller (`scale`, on
// top of the frame's zoom) and how far up (`lift`, share of the frame's height)
// each is shown so the words have the bottom of the frame to themselves.
// Measured with the lyric at captionY 84. The sound and portal tunnels and the
// cartography grid fill the frame on purpose and are left as they are.

export const LYRIC_CLEAR = Object.freeze({
  "9:16": Object.freeze({
    CAMERA_ORBIT_PUSH: Object.freeze({ scale: 0.99, lift: 0.039 }),
    GUITAR_STRINGS: Object.freeze({ scale: 1, lift: 0.015 }),
    KEYBOARD_ROLL: Object.freeze({ scale: 1, lift: 0.02 }),
    MICROPHONE: Object.freeze({ scale: 0.95, lift: 0.025 }),
    MONOLITH_RISE: Object.freeze({ scale: 0.87, lift: 0.146 }),
    VICTORY_LAP: Object.freeze({ scale: 1, lift: 0.045 }),
    VU_NEEDLE: Object.freeze({ scale: 1, lift: 0.025 }),
  }),
  "16:9": Object.freeze({
    CAMERA_ORBIT_PUSH: Object.freeze({ scale: 0.91, lift: 0.054 }),
    CHAIN_RESCUE: Object.freeze({ scale: 0.9, lift: 0.04 }),
    CHAMBER_SCAN: Object.freeze({ scale: 1, lift: 0.052 }),
    CHORD_PRISM: Object.freeze({ scale: 1, lift: 0.045 }),
    COIN_STACK: Object.freeze({ scale: 1, lift: 0.025 }),
    CORK_POP: Object.freeze({ scale: 0.9, lift: 0.04 }),
    DJ_DECKS: Object.freeze({ scale: 1, lift: 0.06 }),
    DRUM_KIT: Object.freeze({ scale: 0.87, lift: 0.045 }),
    DRUM_PAD_MATRIX: Object.freeze({ scale: 1, lift: 0.05 }),
    EQ_LED_BARS: Object.freeze({ scale: 1, lift: 0.035 }),
    HELIX_SPIRAL: Object.freeze({ scale: 0.91, lift: 0.017 }),
    HOLD_RESOLVE: Object.freeze({ scale: 1, lift: 0.063 }),
    KEYBOARD_ROLL: Object.freeze({ scale: 0.99, lift: 0.08 }),
    KEY_MANAGER_GATE: Object.freeze({ scale: 0.86, lift: 0.035 }),
    LASER_HARP: Object.freeze({ scale: 0.96, lift: 0.045 }),
    LUKSO_NETWORK: Object.freeze({ scale: 1, lift: 0.048 }),
    METRONOME: Object.freeze({ scale: 0.96, lift: 0.07 }),
    MICROPHONE: Object.freeze({ scale: 0.88, lift: 0.045 }),
    MIXER_FADERS: Object.freeze({ scale: 0.98, lift: 0.055 }),
    MONOLITH_RISE: Object.freeze({ scale: 0.84, lift: 0.16 }),
    ONCHAIN_REGISTRY: Object.freeze({ scale: 1, lift: 0.127 }),
    PERMISSION_MATRIX: Object.freeze({ scale: 0.92, lift: 0.023 }),
    RELAY_GASLESS: Object.freeze({ scale: 0.87, lift: 0.034 }),
    RINGS_ASCEND: Object.freeze({ scale: 1, lift: 0.03 }),
    SOCIAL_GRAPH_LINK: Object.freeze({ scale: 0.91, lift: 0.037 }),
    STAGE_LIGHTS: Object.freeze({ scale: 0.98, lift: 0.045 }),
    SUBWOOFER_CONE: Object.freeze({ scale: 1, lift: 0.05 }),
    VAULT_LOCK: Object.freeze({ scale: 1, lift: 0.037 }),
    VICTORY_LAP: Object.freeze({ scale: 0.91, lift: 0.03 }),
  }),
});
