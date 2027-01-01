// The moods the Song builder can dress a song in. A mood is a set of rigs for
// each kind of section and the looks that suit it. Every music rig belongs to
// at least one mood (a test checks it). Pure data.

const mood = (id, name, looks, sets) => Object.freeze({ id, name, looks: Object.freeze(looks), sets: Object.freeze(sets) });

export const MOODS = Object.freeze([
  mood("hype", "Hype", ["acidrain", "frontline", "afterburn"], {
    intro: ["PATCH_BAY", "TILTING_ROOM"],
    verse: ["OFFBEAT_FIGURE", "FRACTURED_GRID", "MICROPHONE", "DIP_CLIMB", "LOW_POINT_RIDE", "CHAIN_RESCUE", "BLOCK_TOWER", "HEAD_QUESTIONS"],
    prechorus: ["SYNTH_KNOBS", "STEP_RING", "FIRM_GRIP"],
    chorus: ["STROBE_BEAMS", "SUBWOOFER_CONE", "EQ_LED_BARS", "STAGE_LIGHTS"],
    bridge: ["SOUND_TUNNEL", "BAG_AND_PLAN"],
    break: ["DRUM_KIT", "DRUM_PAD_MATRIX", "MIXER_FADERS"],
    outro: ["VU_NEEDLE", "OSCILLOSCOPE"],
  }),
  mood("smooth", "Smooth", ["jadenight", "lowtide", "nightshift"], {
    intro: ["MOON_WATER", "CASSETTE_REELS"],
    verse: ["SILK_CURRENT", "ZITHER_STRINGS", "HEADPHONES", "KEYBOARD_ROLL", "GUITAR_STRINGS", "HUSH_AND_ROAR", "DAW_TIMELINE"],
    prechorus: ["CHORD_PRISM", "LASER_HARP"],
    chorus: ["RADIAL_EQ_HALO", "RISING_LANTERNS", "SPARKLER_TRAILS"],
    bridge: ["TASTE_GEM", "MOON_WATER"],
    break: ["DJ_DECKS", "SILK_CURRENT"],
    outro: ["VINYL_RECORD", "RISING_LANTERNS"],
  }),
  mood("joy", "Joy", ["goldenhour", "cashout", "voltage"], {
    intro: ["OPEN_ROAD", "WAKE_UP_CALL"],
    verse: ["HEART_PULSE", "OPENING_DOORS", "WEEK_LOOP", "CHAT_BUBBLES", "VICTORY_LAP"],
    prechorus: ["CHEER_CLAP", "STEP_RING"],
    chorus: ["HANDS_UP", "TOAST_GLASSES", "FIREWORKS", "CORK_POP"],
    bridge: ["LONG_TABLE", "SPARKLER_TRAILS"],
    break: ["MARQUEE_SIGN", "DJ_DECKS"],
    outro: ["CLOSING_BELL", "OPEN_ROAD"],
  }),
  mood("emotional", "Emotional", ["firstlight", "stormlight", "coolmoney"], {
    intro: ["MORNING_WINDOW", "RADIO_DIAL"],
    verse: ["WARM_CUP", "SPROUT", "LONG_POST", "YEAR_CALENDAR", "RAIN_TOAST", "OPENING_DOORS", "KEYBOARD_ROLL"],
    prechorus: ["METRONOME", "CHORD_PRISM"],
    chorus: ["BOWED_CELLO", "CROWD_LIGHTS", "RISING_LANTERNS"],
    bridge: ["HAND_SHAKE", "MOON_WATER"],
    break: ["ZITHER_STRINGS", "BOWED_CELLO"],
    outro: ["MORNING_WINDOW", "VINYL_RECORD"],
  }),
  mood("anthem", "Anthem", ["vault", "daybreak", "voltage"], {
    intro: ["VOICES_JOINING", "PHONE_CROWD"],
    verse: ["PROFILE_ASSEMBLE", "LINKED_GLOBE", "COIN_STACK", "HAND_SHAKE", "MICROPHONE", "BLOCK_TOWER"],
    prechorus: ["CHEER_CLAP", "VOICES_JOINING"],
    chorus: ["MOSAIC_TILES", "PEOPLE_CIRCLE", "CROWD_LIGHTS", "FIREWORKS"],
    bridge: ["LINKED_GLOBE", "LONG_TABLE"],
    break: ["PHONE_CROWD", "DRUM_KIT"],
    outro: ["PEOPLE_CIRCLE", "LINKED_GLOBE"],
  }),
]);

export const moodById = (id) => MOODS.find((m) => m.id === id) ?? null;

/** Rigs with words or a story of their own: no mood brings them, a person picks them. */
export const HAND_PICKED = Object.freeze(["GM_SUNRISE"]);

/** Instruments, studio gear and plain light: fit any song, so any mood may borrow them. */
export const NEUTRAL = Object.freeze([
  "VINYL_RECORD", "CASSETTE_REELS", "RADIO_DIAL", "HEADPHONES", "KEYBOARD_ROLL", "DAW_TIMELINE", "MICROPHONE",
  "GUITAR_STRINGS", "LASER_HARP", "CHORD_PRISM", "RADIAL_EQ_HALO", "EQ_LED_BARS", "OSCILLOSCOPE", "STAGE_LIGHTS",
  "CROWD_LIGHTS", "SYNTH_KNOBS", "STEP_RING", "DRUM_KIT", "SUBWOOFER_CONE", "SOUND_TUNNEL", "DJ_DECKS",
  "DRUM_PAD_MATRIX", "MIXER_FADERS", "VU_NEEDLE", "METRONOME", "PATCH_BAY", "SILK_CURRENT", "ZITHER_STRINGS",
  "MOON_WATER", "RISING_LANTERNS", "OPEN_ROAD",
]);

/** A mood's rigs, each once, in the order its sections list them. */
export const moodRigs = (m) => [...new Set(Object.values(m.sets).flat())];
