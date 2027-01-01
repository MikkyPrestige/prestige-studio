// Rigs that would draw behind a three-line lyric: how much smaller (`scale`, on
// top of the frame's zoom) and how far up (`lift`, share of the frame's height)
// each is shown so the words have the bottom of the frame to themselves.
// Measured with the lyric at captionY 84.

export const LYRIC_CLEAR = Object.freeze({
  "9:16": Object.freeze({
    GUITAR_STRINGS: Object.freeze({ scale: 1, lift: 0.015 }),
    KEYBOARD_ROLL: Object.freeze({ scale: 1, lift: 0.02 }),
    MICROPHONE: Object.freeze({ scale: 0.95, lift: 0.025 }),
    VICTORY_LAP: Object.freeze({ scale: 1, lift: 0.045 }),
    VU_NEEDLE: Object.freeze({ scale: 1, lift: 0.025 }),
  }),
  "16:9": Object.freeze({
    CHAIN_RESCUE: Object.freeze({ scale: 0.9, lift: 0.04 }),
    CHORD_PRISM: Object.freeze({ scale: 1, lift: 0.045 }),
    COIN_STACK: Object.freeze({ scale: 1, lift: 0.025 }),
    CORK_POP: Object.freeze({ scale: 0.9, lift: 0.04 }),
    DJ_DECKS: Object.freeze({ scale: 1, lift: 0.06 }),
    DRUM_KIT: Object.freeze({ scale: 0.87, lift: 0.045 }),
    DRUM_PAD_MATRIX: Object.freeze({ scale: 1, lift: 0.05 }),
    EQ_LED_BARS: Object.freeze({ scale: 1, lift: 0.035 }),
    KEYBOARD_ROLL: Object.freeze({ scale: 0.99, lift: 0.08 }),
    LASER_HARP: Object.freeze({ scale: 0.96, lift: 0.045 }),
    METRONOME: Object.freeze({ scale: 0.96, lift: 0.07 }),
    MICROPHONE: Object.freeze({ scale: 0.88, lift: 0.045 }),
    MIXER_FADERS: Object.freeze({ scale: 0.98, lift: 0.055 }),
    STAGE_LIGHTS: Object.freeze({ scale: 0.98, lift: 0.045 }),
    SUBWOOFER_CONE: Object.freeze({ scale: 1, lift: 0.05 }),
    VICTORY_LAP: Object.freeze({ scale: 0.91, lift: 0.03 }),
  }),
});
