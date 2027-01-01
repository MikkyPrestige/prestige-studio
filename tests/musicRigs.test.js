import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { ActionRig, ACTION_REGISTRY } from "../src/studio/actions.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { scopeTrace } from "../src/studio/rigs/music/oscilloscope.js";
import { vuReading } from "../src/studio/rigs/music/vu-needle.js";
import { struck } from "../src/studio/rigs/music/drum-kit.js";
import { LIT_GLOW, SOLID_LIT, SURFACE_GLOW, TINT_CEILING, tintScale } from "../src/studio/stage-constants.js";
import { LED_FILL } from "../src/studio/rigs/music/eq-led-bars.js";
import { ARMED_REST } from "../src/studio/rigs/music/drum-pad-matrix.js";
import { OUTPUT_HEIGHT, OUTPUT_WIDTH } from "../src/studio/stage-constants.js";

const MUSIC = Object.entries(ACTION_REGISTRY).filter(([, e]) => e.category === "music").map(([id]) => id);

function mount(id, t = 2.2, params = {}, audio = null, end = 4) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end, params }, t / end, t, camera, audio);
  scene.updateMatrixWorld(true);
  return { scene, rig, camera };
}

const state = (ctx) => {
  const out = [];
  ctx.scene.traverseVisible((o) => out.push(`${o.type}:${o.matrixWorld.elements.map((v) => v.toFixed(5)).join(",")}:${o.material?.uuid ?? ""}`));
  return out.join("|");
};

function visibleLines(scene) {
  const thin = [];
  const fat = [];
  scene.traverse((o) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return;
    if (o instanceof LineSegments2) fat.push(o);
    else if (o.isLine || o.isLineSegments) thin.push(o);
  });
  return { thin, fat };
}

// The size of everything on screen, in world units on the 9:16 frame at z = 0
// (the camera sees about 3.8 wide and 6.8 tall there).
function extent(scene) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  scene.traverseVisible((o) => {
    if (!o.isMesh || o instanceof LineSegments2) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
  });
  return box;
}

describe("music rigs", () => {
  it("there are seventy-five, all with the music category", () => {
    expect(MUSIC.sort()).toEqual(
      [
        "CASSETTE_REELS", "CHORD_PRISM", "CROWD_LIGHTS", "DAW_TIMELINE", "DRUM_KIT", "LASER_HARP", "PATCH_BAY", "SOUND_TUNNEL", "STAGE_LIGHTS", "DJ_DECKS", "DRUM_PAD_MATRIX", "EQ_LED_BARS", "GUITAR_STRINGS", "HEADPHONES", "KEYBOARD_ROLL", "METRONOME", "MICROPHONE",
        "TOAST_GLASSES", "FIREWORKS", "PHONE_CROWD", "GM_SUNRISE", "DIP_CLIMB", "BLOCK_TOWER", "PEOPLE_CIRCLE", "CHAIN_RESCUE", "COIN_STACK", "CHAT_BUBBLES", "CLOSING_BELL", "LONG_POST", "TASTE_GEM", "VICTORY_LAP", "WEEK_LOOP", "YEAR_CALENDAR", "CHEER_CLAP", "FIRM_GRIP", "HEAD_QUESTIONS", "HUSH_AND_ROAR", "WAKE_UP_CALL", "LOW_POINT_RIDE", "HAND_SHAKE", "RAIN_TOAST", "BAG_AND_PLAN", "CORK_POP", "SPARKLER_TRAILS", "LONG_TABLE", "MARQUEE_SIGN", "TILTING_ROOM", "FRACTURED_GRID", "STROBE_BEAMS", "OFFBEAT_FIGURE", "SILK_CURRENT", "ZITHER_STRINGS", "RISING_LANTERNS", "MOON_WATER", "OPEN_ROAD", "HANDS_UP", "HEART_PULSE", "OPENING_DOORS", "BOWED_CELLO", "MORNING_WINDOW", "WARM_CUP", "SPROUT", "VOICES_JOINING", "LINKED_GLOBE", "MOSAIC_TILES", "PROFILE_ASSEMBLE", "MIXER_FADERS", "OSCILLOSCOPE", "RADIAL_EQ_HALO", "RADIO_DIAL", "STEP_RING", "SUBWOOFER_CONE", "SYNTH_KNOBS", "VINYL_RECORD", "VU_NEEDLE",
      ].sort(),
    );
  });

  it.each(MUSIC)("%s draws thick outlines only, sized to the output frame", (id) => {
    const { scene } = mount(id);
    const { thin, fat } = visibleLines(scene);
    expect(fat.length, id).toBeGreaterThan(0);
    expect(thin.map((o) => o.type), id).toEqual([]);
    for (const f of fat) {
      expect(f.material.resolution.x).toBe(OUTPUT_WIDTH);
      expect(f.material.resolution.y).toBe(OUTPUT_HEIGHT);
      expect(f.material.linewidth).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(MUSIC)("%s keeps its side margins (at most 3.15 of the 3.7 wide frame) at every point of a cue", (id) => {
    for (const t of [0.1, 1, 2, 3, 3.9]) {
      const box = extent(mount(id, t).scene);
      expect(box.max.x - box.min.x, `${id} width at ${t}`).toBeLessThanOrEqual(3.15);
      expect(box.max.y - box.min.y, `${id} height at ${t}`).toBeLessThanOrEqual(6.0);
    }
  });

  it.each(MUSIC)("%s keeps its side margins at full loudness too", (id) => {
    const loud = { energyAt: () => 1 };
    for (const t of [0.1, 1, 2, 3, 3.9]) {
      const box = extent(mount(id, t, {}, loud).scene);
      // loudness swells every rig by up to 4% on purpose
      expect(box.max.x - box.min.x, `${id} width at ${t}`).toBeLessThanOrEqual(3.15 * 1.04);
    }
  });

  it.each(MUSIC)("%s moves over time and passes the validator with no params", (id) => {
    expect(state(mount(id, 1))).not.toBe(state(mount(id, 1.3)));
    const r = validateCueSheet({ title: "T", accent: "#FF2975", duration: 4, cues: [{ start: 0, end: 4, action: id, caption: "TEST." }] });
    expect(r.errors).toEqual([]);
  });

  it.each(["VINYL_RECORD", "EQ_LED_BARS", "RADIAL_EQ_HALO", "SUBWOOFER_CONE", "DRUM_PAD_MATRIX", "MIXER_FADERS", "VU_NEEDLE", "CHORD_PRISM", "MICROPHONE", "KEYBOARD_ROLL", "SYNTH_KNOBS", "METRONOME", "HEADPHONES", "STEP_RING", "DAW_TIMELINE", "RADIO_DIAL", "DJ_DECKS", "GUITAR_STRINGS", "CHAT_BUBBLES", "CLOSING_BELL", "LONG_POST", "TASTE_GEM", "VICTORY_LAP", "WEEK_LOOP", "YEAR_CALENDAR", "TOAST_GLASSES", "FIREWORKS", "PHONE_CROWD", "GM_SUNRISE", "DIP_CLIMB", "BLOCK_TOWER", "PEOPLE_CIRCLE", "CHAIN_RESCUE", "COIN_STACK", "CHEER_CLAP", "FIRM_GRIP", "HEAD_QUESTIONS", "HUSH_AND_ROAR", "WAKE_UP_CALL", "LOW_POINT_RIDE", "HAND_SHAKE", "RAIN_TOAST", "BAG_AND_PLAN", "CORK_POP", "SPARKLER_TRAILS", "LONG_TABLE", "MARQUEE_SIGN", "TILTING_ROOM", "FRACTURED_GRID", "STROBE_BEAMS", "OFFBEAT_FIGURE", "SILK_CURRENT", "ZITHER_STRINGS", "RISING_LANTERNS", "MOON_WATER", "OPEN_ROAD", "HANDS_UP", "HEART_PULSE", "OPENING_DOORS", "BOWED_CELLO", "MORNING_WINDOW", "WARM_CUP", "SPROUT", "VOICES_JOINING", "LINKED_GLOBE", "MOSAIC_TILES", "PROFILE_ASSEMBLE"])(
    "%s follows the loudness of the audio",
    (id) => {
      const loud = state(mount(id, 1.7, {}, { energyAt: () => 1 }));
      const quiet = state(mount(id, 1.7, {}, { energyAt: () => 0 }));
      expect(loud).not.toBe(quiet);
    },
  );

  it("SUBWOOFER_CONE waves stay inside the frame width", () => {
    for (const t of [0.1, 1, 2, 3, 3.9]) {
      for (const w of mount("SUBWOOFER_CONE", t).rig.sub.waves) expect(w.scale.x * 2).toBeLessThanOrEqual(3.2);
    }
  });

  it("VINYL_RECORD switches between the vinyl and disc looks", () => {
    const a = mount("VINYL_RECORD", 2, { style: "vinyl" });
    const b = mount("VINYL_RECORD", 2, { style: "disc" });
    expect(a.rig.vinyl.vinyl.visible).toBe(true);
    expect(a.rig.vinyl.arm.visible).toBe(true);
    expect(b.rig.vinyl.disc.visible).toBe(true);
    expect(b.rig.vinyl.vinyl.visible).toBe(false);
    expect(b.rig.vinyl.arm.visible).toBe(false);
  });

  it("DRUM_PAD_MATRIX lights armed pads, and bpm changes the pattern timing", () => {
    const slow = state(mount("DRUM_PAD_MATRIX", 1.9, { bpm: 60 }));
    const fast = state(mount("DRUM_PAD_MATRIX", 1.9, { bpm: 160 }));
    expect(slow).not.toBe(fast);
    const { rig } = mount("DRUM_PAD_MATRIX", 0.01);
    const armedLit = rig.drum.pads.filter((p) => p.armed && p.m.material === rig.tintMat(SOLID_LIT));
    expect(armedLit.length).toBeGreaterThan(0);
    expect(rig.drum.pads.filter((p) => !p.armed && p.m.material === rig.tintMat(SOLID_LIT))).toEqual([]);
  });

  it("EQ_LED_BARS fills more segments when it is loud", () => {
    const count = (e) => {
      const { rig } = mount("EQ_LED_BARS", 1.7, {}, { energyAt: () => e });
      return rig.eqLed.cols.flat().filter((m) => m.material !== rig.obsidianMat).length;
    };
    expect(count(1)).toBeGreaterThan(count(0.3));
    expect(count(0.3)).toBeGreaterThan(count(0));
  });

  it("EQ_LED_BARS: the peak segment is the brightest, the filled ones a richer pink under it", () => {
    const { rig } = mount("EQ_LED_BARS", 1.7, {}, { energyAt: () => 0.8 });
    const segs = rig.eqLed.cols.flat();
    const peaks = segs.filter((m) => m.material === rig.tintMat(SOLID_LIT));
    const filled = segs.filter((m) => m.material === rig.tintMat(LED_FILL));
    expect(peaks.length).toBeGreaterThan(0);
    expect(filled.length).toBeGreaterThan(peaks.length);
    expect(LED_FILL).toBeLessThan(2.4);
  });

  it("DRUM_PAD_MATRIX: every armed pad keeps a dim fill so the pattern can be read, and unarmed pads stay dark", () => {
    for (const t of [0.3, 0.9, 1.6, 2.4]) {
      const { rig } = mount("DRUM_PAD_MATRIX", t);
      for (const { m, armed } of rig.drum.pads) {
        if (armed) expect([rig.tintMat(SOLID_LIT), rig.tintMat(ARMED_REST)], `armed pad at ${t}`).toContain(m.material);
        else expect(m.material, `unarmed pad at ${t}`).toBe(rig.obsidianMat);
      }
    }
    expect(ARMED_REST).toBeGreaterThan(0.3);
    expect(ARMED_REST).toBeLessThan(2.4);
  });

  it.each([["SUBWOOFER_CONE", "the speaker cap"], ["VINYL_RECORD", "the record label"], ["CASSETTE_REELS", "the cassette label"]])("%s: %s glows at the calmer surface level, not the full 2.4x", (id) => {
    const { rig, scene } = mount(id, 1);
    let n = 0;
    scene.traverseVisible((o) => { if (o.isMesh && o.material === rig.tintMat(SURFACE_GLOW)) n++; });
    expect(n).toBe(1);
    expect(SURFACE_GLOW).toBeGreaterThanOrEqual(1);
    expect(SURFACE_GLOW).toBeLessThan(2);
  });

  it("tint materials follow the accent colour of the cue", () => {
    const { rig } = mount("DRUM_PAD_MATRIX", 1);
    const mat = rig.tintMat(ARMED_REST);
    rig.setAccentColor(new THREE.Color("#00AAFF"));
    const want = new THREE.Color("#00AAFF");
    expect(mat.color.getHex()).toBe(want.clone().multiplyScalar(ARMED_REST * tintScale(want)).getHex());
    expect(rig.tintMat(ARMED_REST)).toBe(mat);
  });

  it("CASSETTE_REELS winds the tape from the left spool to the right over the cue", () => {
    const early = mount("CASSETTE_REELS", 0.2).rig.cassette.reels;
    const late = mount("CASSETTE_REELS", 3.8).rig.cassette.reels;
    expect(late[0].spool.scale.x).toBeLessThan(early[0].spool.scale.x);
    expect(late[1].spool.scale.x).toBeGreaterThan(early[1].spool.scale.x);
  });

  it("bpm is accepted by the validator on DRUM_PAD_MATRIX and flagged elsewhere", () => {
    const sheet = (action, params) => ({ title: "T", accent: "#FF2975", duration: 4, cues: [{ start: 0, end: 4, action, caption: "TEST.", params }] });
    expect(validateCueSheet(sheet("DRUM_PAD_MATRIX", { bpm: 120 })).warnings).toEqual([]);
    expect(validateCueSheet(sheet("EQ_LED_BARS", { bpm: 120 })).warnings.length).toBeGreaterThan(0);
  });

  it("MIXER_FADERS pushes the caps up when it is loud", () => {
    const y = (e) => mount("MIXER_FADERS", 1.7, {}, { energyAt: () => e }).rig.mixer.strips.map((s) => s.cap.position.y);
    y(1).forEach((v, i) => expect(v).toBeGreaterThan(y(0)[i]));
  });

  it("VU_NEEDLE swings further when loud, and falls back slowly after a hit", () => {
    const angle = (e) => mount("VU_NEEDLE", 1.7, {}, { energyAt: () => e }).rig.vu.left.rotation.z;
    expect(angle(1)).toBeLessThan(angle(0.2)); // more loudness turns the needle right (smaller z)
    // one loud hit around t=1.0: the reading is full right after it, has fallen part way later, and is gone after
    const hit = (x) => (x > 0.95 && x < 1.05 ? 1 : 0);
    expect(vuReading(hit, 1.05)).toBeGreaterThan(0.9);
    const later = vuReading(hit, 1.3);
    expect(later).toBeGreaterThan(0.15);
    expect(later).toBeLessThan(0.8);
    expect(vuReading(hit, 1.9)).toBe(0);
  });

  it("OSCILLOSCOPE draws a trace that follows the loudness and moves in time", () => {
    const quiet = scopeTrace(1, 1, () => 0);
    const loud = scopeTrace(1, 1, () => 1);
    const peak = (a) => Math.max(...[...a].filter((_, i) => i % 3 === 1).map(Math.abs));
    expect(peak(loud)).toBeGreaterThan(peak(quiet) + 0.3);
    expect(scopeTrace(1, 1, null)).not.toEqual(scopeTrace(1.2, 1.2, null));
    const { rig } = mount("OSCILLOSCOPE", 1.3);
    expect(rig.scope.trace.geometry.attributes.instanceStart.count).toBe(95);
  });

  it("CHORD_PRISM lights one note per beat, then all three together", () => {
    const on = (t) => {
      const { rig } = mount("CHORD_PRISM", t, { bpm: 60 });
      return rig.chord.gems.map((g) => g.m.material === rig.tintMat(SOLID_LIT));
    };
    expect(on(0.1)).toEqual([true, false, false]);
    expect(on(1.1)).toEqual([false, true, false]);
    expect(on(2.1)).toEqual([false, false, true]);
    expect(on(3.1)).toEqual([true, true, true]);
  });
  it("lit shapes use calmer levels than the full 2.4x glow, in a fixed order", () => {
    expect(SURFACE_GLOW).toBeLessThan(SOLID_LIT);
    expect(SOLID_LIT).toBeLessThan(LIT_GLOW);
    expect(LIT_GLOW).toBeLessThan(2.4);
  });

  it("tintScale: gold and pink are untouched, light accents (cyan, white) are scaled down under the bloom level", () => {
    expect(tintScale(new THREE.Color("#D4AF37"))).toBe(1);
    expect(tintScale(new THREE.Color("#FF2975"))).toBe(1);
    for (const hex of ["#00E5FF", "#FFFFFF"]) {
      const c = new THREE.Color(hex);
      const k = tintScale(c);
      expect(k, hex).toBeLessThan(1);
      const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      expect(SOLID_LIT * k * lum, hex).toBeLessThanOrEqual(TINT_CEILING + 1e-9);
    }
  });

  it("a rig's tint materials stay under the bloom level for a white accent, new or already made", () => {
    const { rig } = mount("DRUM_PAD_MATRIX", 1);
    const before = rig.tintMat(SOLID_LIT);
    rig.setAccentColor(new THREE.Color("#FFFFFF"));
    const fresh = rig.tintMat(1.5);
    for (const mat of [before, fresh]) {
      const c = mat.color;
      expect(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b).toBeLessThanOrEqual(TINT_CEILING + 1e-9);
    }
  });

  it("RADIAL_EQ_HALO: the centre disc is at the surface level, the long rays at the lit level", () => {
    const { rig, scene } = mount("RADIAL_EQ_HALO", 1.4);
    let disc = 0;
    let rays = 0;
    scene.traverseVisible((o) => {
      if (o.material === rig.tintMat(SURFACE_GLOW)) disc++;
      if (o.material === rig.tintMat(LIT_GLOW)) rays++;
    });
    expect(disc).toBe(1);
    expect(rays).toBeGreaterThan(0);
  });

  it("CHORD_PRISM: the beams are at the lit level and nothing uses the full 2.4x glow", () => {
    const { rig, scene } = mount("CHORD_PRISM", 0.1, { bpm: 60 });
    let beams = 0;
    scene.traverseVisible((o) => {
      if (o.material === rig.tintMat(LIT_GLOW)) beams++;
      expect(o.material, "full glow still used").not.toBe(rig.glowMat);
    });
    expect(beams).toBe(4);
  });
  const NEW_RIGS = ["MICROPHONE", "KEYBOARD_ROLL", "SYNTH_KNOBS", "METRONOME", "HEADPHONES", "STEP_RING", "DAW_TIMELINE", "RADIO_DIAL", "DJ_DECKS"];

  it.each(NEW_RIGS)("%s never uses the full 2.4x glow on a surface", (id) => {
    for (const t of [0.2, 1.1, 2.3]) {
      const { rig, scene } = mount(id, t, {}, { energyAt: () => 0.8 });
      scene.traverseVisible((o) => expect(o.material, `${id} at ${t}`).not.toBe(rig.glowMat));
    }
  });

  it("MICROPHONE: more grille bars light up the louder it is, and the sound rings spread out and cycle", () => {
    const lit = (e) => {
      const { rig } = mount("MICROPHONE", 1.7, {}, { energyAt: () => e });
      return rig.mic.bars.filter((b) => b.material !== rig.obsidianMat).length;
    };
    expect(lit(0)).toBe(0);
    expect(lit(0.5)).toBeGreaterThan(lit(0));
    expect(lit(1)).toBe(5);
    const scales = (t) => mount("MICROPHONE", t).rig.mic.rings.map((r) => +r.bright.scale.x.toFixed(4));
    expect(scales(1)).not.toEqual(scales(1.4));
    for (const s of scales(0.7)) {
      expect(s).toBeGreaterThanOrEqual(1.05);
      expect(s).toBeLessThanOrEqual(1.6);
    }
  });

  it("KEYBOARD_ROLL: exactly one white key is down, and it follows the melody beat by beat", () => {
    const down = (t, bpm = 60) => {
      const { rig } = mount("KEYBOARD_ROLL", t, { bpm });
      return rig.keys.whites.map((w, i) => (w.key.material === rig.tintMat(SOLID_LIT) ? i : -1)).filter((i) => i >= 0);
    };
    expect(down(0.2)).toEqual([0]);
    expect(down(1.2)).toEqual([2]);
    expect(down(2.2)).toEqual([4]);
    expect(down(3.2)).toEqual([2]);
    expect(down(4.2)).toEqual([5]);
    expect(down(16.2)).toEqual([0]); // the 16-step pattern repeats
    expect(down(0.2, 120)).toEqual([0]);
    expect(down(0.7, 120)).toEqual([2]); // twice as fast
  });

  it("KEYBOARD_ROLL: a note drops onto its key, one beat apart, and the playing note is eaten by the key", () => {
    const { rig } = mount("KEYBOARD_ROLL", 0.5, { bpm: 60 });
    const ys = rig.keys.notes.map((n) => n.position.y);
    expect(ys[0]).toBeLessThan(ys[1]);
    for (let j = 2; j < ys.length; j++) expect(+(ys[j] - ys[j - 1]).toFixed(4)).toBe(0.55);
    const early = mount("KEYBOARD_ROLL", 0.1, { bpm: 60 }).rig.keys.notes[0].scale.y;
    const late = mount("KEYBOARD_ROLL", 0.9, { bpm: 60 }).rig.keys.notes[0].scale.y;
    expect(late).toBeLessThan(early);
  });

  it("KEYBOARD_ROLL: each note falls in the lane of the key it will press", () => {
    const { rig } = mount("KEYBOARD_ROLL", 0.5, { bpm: 60 });
    const lanes = rig.keys.notes.map((n) => Math.round(n.position.x / 0.46 + 3));
    expect(lanes).toEqual([0, 2, 4, 2, 5, 4]);
    const later = mount("KEYBOARD_ROLL", 4.5, { bpm: 60 }).rig.keys.notes.map((n) => Math.round(n.position.x / 0.46 + 3));
    expect(later).toEqual([5, 4, 2, 0, 1, 3]);
  });

  it("SYNTH_KNOBS: every knob lights more ticks the louder it is, and the marks turn", () => {
    const lit = (e) => {
      const { rig } = mount("SYNTH_KNOBS", 1.7, {}, { energyAt: () => e });
      return rig.knobs.knobs.map(({ ticks }) => ticks.filter((t) => t.material !== rig.obsidianMat).length);
    };
    const quiet = lit(0.1);
    const loud = lit(1);
    loud.forEach((n, i) => expect(n).toBeGreaterThan(quiet[i]));
    const turn = (t) => mount("SYNTH_KNOBS", t).rig.knobs.knobs.map((k) => +k.turn.rotation.z.toFixed(3));
    expect(turn(1)).not.toEqual(turn(2));
  });

  it("METRONOME: the arm is upright on each beat and swings to the other side every two beats; the lamp flashes at the start of each beat", () => {
    const arm = (t, bpm = 60) => mount("METRONOME", t, { bpm }).rig.metro.arm.rotation.z;
    expect(Math.abs(arm(0))).toBeLessThan(1e-9);
    expect(Math.abs(arm(1))).toBeLessThan(1e-9);
    expect(arm(0.5)).toBeGreaterThan(0.3);
    expect(arm(1.5)).toBeLessThan(-0.3);
    expect(arm(0.25, 120)).toBeCloseTo(arm(0.5, 60), 6); // twice the tempo, half the time
    const { rig: onBeat } = mount("METRONOME", 2.1, { bpm: 60 });
    const { rig: offBeat } = mount("METRONOME", 2.6, { bpm: 60 });
    expect(onBeat.metro.lamp.material).toBe(onBeat.tintMat(SOLID_LIT));
    expect(offBeat.metro.lamp.material).toBe(offBeat.obsidianMat);
  });

  it("HEADPHONES: the speaker discs swell with the loudness", () => {
    const size = (e) => mount("HEADPHONES", 1.7, {}, { energyAt: () => e }).rig.phones.cups.map((c) => +c.disc.scale.x.toFixed(3));
    const quiet = size(0);
    const loud = size(1);
    loud.forEach((s, i) => expect(s).toBeGreaterThan(quiet[i]));
  });
  it("STEP_RING: armed steps keep a fill, the hand turns once per bar, and the step under it lights up", () => {
    const { rig } = mount("STEP_RING", 0.01, { bpm: 60 });
    const filled = (r) => r.stepRing.steps.map((m, i) => (m.material !== r.obsidianMat ? i : -1)).filter((i) => i >= 0);
    expect(filled(rig)).toEqual([0, 3, 6, 8, 10, 13]);
    const hand = (t) => mount("STEP_RING", t, { bpm: 60 }).rig.stepRing.hand.rotation.z;
    expect(hand(1)).toBeCloseTo(-Math.PI / 2, 6);
    expect(hand(2)).toBeCloseTo(-Math.PI, 6);
    const lit = (t) => {
      const r = mount("STEP_RING", t, { bpm: 60 }).rig;
      return r.stepRing.steps.map((m, i) => (m.material === r.tintMat(SOLID_LIT) ? i : -1)).filter((i) => i >= 0);
    };
    expect(lit(0.05)).toEqual([0]);
    expect(lit(0.8)).toEqual([3]); // step 3 starts at 0.75 s
    expect(lit(0.3)).toEqual([]); // step 1 is not armed
  });

  it("DAW_TIMELINE: the playhead sweeps left to right and loops every four bars, and the clips under it light up", () => {
    const head = (t) => mount("DAW_TIMELINE", t, { bpm: 60 }).rig.daw.head.position.x;
    expect(head(0)).toBeCloseTo(-1.5, 6);
    expect(head(8)).toBeCloseTo(0, 6);
    expect(head(16)).toBeCloseTo(-1.5, 6);
    const lit = (t) => {
      const r = mount("DAW_TIMELINE", t, { bpm: 60 }).rig;
      return r.daw.clips.filter((c) => c.clip.material === r.tintMat(SOLID_LIT)).map((c) => c.lane);
    };
    expect(lit(8)).toEqual([0, 1, 2]); // at 50% of the loop
    expect(lit(14.4)).toEqual([0, 2, 3]); // at 90%
    expect(lit(15.9)).toEqual([]); // nothing under the head right at the end
  });

  it("RADIO_DIAL: the needle hunts, then settles on params.freq, and the signal lights only follow the loudness once it has locked", () => {
    const x = (freq, t) => mount("RADIO_DIAL", t, freq === undefined ? {} : { freq }).rig.radio.needle.position.x;
    expect(x(undefined, 8)).toBeCloseTo(-1.4 + ((101 - 88) / 20) * 2.8, 4); // default station 101.0
    expect(x(95.5, 8)).toBeCloseTo(-1.4 + ((95.5 - 88) / 20) * 2.8, 4);
    expect(x(undefined, 0.3)).not.toBeCloseTo(x(undefined, 8), 2); // still hunting
    const lit = (t) => {
      const { rig } = mount("RADIO_DIAL", t, {}, { energyAt: () => 1 });
      return rig.radio.leds.filter((l) => l.material !== rig.obsidianMat).length;
    };
    expect(lit(0.1)).toBe(0);
    expect(lit(8)).toBe(5);
    const half = mount("RADIO_DIAL", 8, {}, { energyAt: () => 0.5 });
    expect(half.rig.radio.leds.filter((l) => l.material !== half.rig.obsidianMat).length).toBeLessThan(5);
  });

  it("DJ_DECKS: the platters spin at different speeds, the crossfader slides inside its slot, and the lights follow the loudness", () => {
    const { rig } = mount("DJ_DECKS", 1.3);
    expect(rig.decks.left.spin.rotation.z).not.toBeCloseTo(rig.decks.right.spin.rotation.z, 3);
    for (const t of [0, 0.7, 1.9, 3.3]) expect(Math.abs(mount("DJ_DECKS", t).rig.decks.fader.position.x)).toBeLessThanOrEqual(0.7 + 1e-9);
    const lit = (e) => {
      const r = mount("DJ_DECKS", 1.3, {}, { energyAt: () => e }).rig;
      return [r.decks.left, r.decks.right].map((d) => d.leds.filter((l) => l.material !== r.obsidianMat).length);
    };
    expect(lit(0)).toEqual([0, 0]);
    expect(lit(1)).toEqual([4, 4]);
  });
  it("KEYBOARD_ROLL and MICROPHONE stay clear of the caption area at the bottom of the frame", () => {
    // a caption in the lyric style sits at about 84% of the frame height; the rigs end above y = -1.95
    for (const id of ["KEYBOARD_ROLL", "MICROPHONE"]) {
      for (const t of [0.3, 1.7]) expect(extent(mount(id, t).scene).min.y, `${id} at ${t}`).toBeGreaterThan(-1.95);
    }
  });
});

describe("wide layouts", () => {
  // [rig, how many pieces show] in vertical and in wide
  const shown = {
    KEYBOARD_ROLL: (rig) => rig.keys.whites.filter((w) => w.pivot.visible).length,
    EQ_LED_BARS: (rig) => [...rig.eqLed.cols, ...rig.eqLed.extra].filter((c) => c[0].visible).length,
    MIXER_FADERS: (rig) => [...rig.mixer.strips, ...rig.mixer.extra].filter((s) => s.cap.visible).length,
    DRUM_PAD_MATRIX: (rig) => [...rig.drum.pads, ...rig.drum.extra].filter((p) => p.m.visible).length,
    CASSETTE_REELS: (rig) => rig.cassette.reels[1].g.position.x,
    VU_NEEDLE: (rig) => rig.vu.meters[1].position.x,
  };
  const want = { KEYBOARD_ROLL: [7, 14], EQ_LED_BARS: [10, 20], MIXER_FADERS: [6, 11], DRUM_PAD_MATRIX: [16, 32], CASSETTE_REELS: [0.8, 1.55], VU_NEEDLE: [0, 1.8] };

  it.each(Object.keys(want))("%s spreads out in wide and comes back", (id) => {
    const { rig } = mount(id, 1);
    const draw = (wide) => {
      rig.wide = wide;
      ACTION_REGISTRY[id].update(rig, { u: 0.25, t: 1, time: 1, local: 1, energy: 0, energyAt: null, params: {} });
      return shown[id](rig);
    };
    expect([draw(false), draw(true), draw(false)]).toEqual([...want[id], want[id][0]]);
  });

  // the other thirteen: what proves the wide layout is on
  const more = {
    VINYL_RECORD: (rig) => [rig.vinyl.sleeve.visible, rig.vinyl.spin.position.x, rig.vinyl.arm.position.x],
    HEADPHONES: (rig) => rig.phones.waves.map((w) => w.visible),
    MICROPHONE: (rig) => rig.mic.track.visible,
    METRONOME: (rig) => [rig.metro.pads.visible, rig.metro.beats.length],
    SUBWOOFER_CONE: (rig) => [rig.sub.second.speaker.visible, rig.sub.first.speaker.position.x],
    RADIAL_EQ_HALO: (rig) => rig.haloEq.orbits.visible,
    CHORD_PRISM: (rig) => [rig.chord.wheel.visible, rig.chord.spin.position.x],
    DAW_TIMELINE: (rig) => [rig.daw.wideClips.visible, rig.daw.clips[0].clip.visible, rig.daw.rows[0].scale.x > 1],
    DJ_DECKS: (rig) => [rig.decks.desk.visible, rig.decks.right.g.position.x],
    OSCILLOSCOPE: (rig) => [rig.scope.longTrace.visible, rig.scope.trace.visible],
    RADIO_DIAL: (rig) => [...rig.radio.leds, ...rig.radio.extra].filter((l) => l.visible).length,
    STEP_RING: (rig) => rig.stepRing.sides.map((r) => r.g.visible),
    SYNTH_KNOBS: (rig) => [rig.knobs.twins.filter((k) => k.g.visible).length, rig.knobs.knobs[0].g.position.x < -1.5],
  };
  const draw = (rig, id, t, wide) => {
    rig.wide = wide;
    ACTION_REGISTRY[id].update(rig, { u: t / 4, t, time: t, local: t, energy: 0, energyAt: null, params: {} });
  };

  it.each(Object.keys(more))("%s has a wide layout, and vertical is left as it was", (id) => {
    const ctx = mount(id, 1.3);
    const read = () => JSON.stringify(more[id](ctx.rig));
    const look = () => {
      ctx.scene.updateMatrixWorld(true);
      return state(ctx);
    };
    draw(ctx.rig, id, 1.3, false);
    const vertical = [read(), look()];
    draw(ctx.rig, id, 1.3, true);
    expect(read()).not.toBe(vertical[0]);
    draw(ctx.rig, id, 1.3, false);
    expect([read(), look()]).toEqual(vertical);
  });

  it("the headphone waves and the scope trace move with the clock", () => {
    const at = (id, t, line) => {
      const { rig } = mount(id, t);
      draw(rig, id, t, true);
      return Array.from(line(rig).geometry.attributes.instanceStart.data.array);
    };
    expect(at("HEADPHONES", 1, (r) => r.phones.waves[0])).not.toEqual(at("HEADPHONES", 1.4, (r) => r.phones.waves[0]));
    expect(at("OSCILLOSCOPE", 1, (r) => r.scope.longTrace)).not.toEqual(at("OSCILLOSCOPE", 1.4, (r) => r.scope.longTrace));
  });

  it("the microphone's pitch track stays on its two sides", () => {
    const { rig, scene } = mount("MICROPHONE", 0.5);
    for (const t of [0.5, 2.1, 3.7, 9.4]) {
      draw(rig, "MICROPHONE", t, true);
      scene.updateMatrixWorld(true);
      const notes = rig.mic.notes.flatMap((n) => n.sides).filter((m) => m.visible);
      expect(notes.length).toBeGreaterThan(3);
      for (const m of notes) {
        expect(Math.abs(m.position.x) - m.scale.x / 2).toBeGreaterThanOrEqual(1.95 - 1e-9);
        expect(Math.abs(m.position.x) + m.scale.x / 2).toBeLessThanOrEqual(4.3 + 1e-9);
      }
    }
  });

  it("the stage tells the rigs which shape it is", () => {
    const stage = readFileSync(new URL("../src/studio/stage.js", import.meta.url), "utf8");
    expect(stage).toMatch(/this\.actionRig\.wide = \(this\.format \?\? VERTICAL\) === WIDE/);
  });
});

describe("GUITAR_STRINGS", () => {
  const at = (t, wide) => {
    const { rig } = mount("GUITAR_STRINGS", t);
    rig.wide = wide;
    ACTION_REGISTRY.GUITAR_STRINGS.update(rig, { u: t / 8, t, time: t, local: t, energy: 0, energyAt: null, params: { bpm: 60 } });
    const ringing = rig.guitar.strings.flatMap((s, i) => (s.ringing.visible ? [i] : []));
    return { rig, ringing, shape: (i) => Array.from(rig.guitar.strings[i].ringing.geometry.attributes.instanceStart.data.array) };
  };

  it("stands upright in vertical and lies flat in wide", () => {
    expect(at(1, false).rig.guitarGroup.rotation.z).toBeCloseTo(Math.PI / 2);
    expect(at(1, true).rig.guitarGroup.rotation.z).toBe(0);
  });

  it("rings three strings, moving with the clock, and changes chord every four beats", () => {
    expect(at(1, false).ringing).toEqual([1, 3, 4]);
    expect(at(5, false).ringing).toEqual([0, 2, 3]);
    expect(at(1, false).shape(1)).not.toEqual(at(1.2, false).shape(1));
  });
});

describe("the two-shape rigs", () => {
  const NEW = ["SOUND_TUNNEL", "LASER_HARP", "STAGE_LIGHTS", "CROWD_LIGHTS", "PATCH_BAY", "DRUM_KIT"];
  const shapes = { SOUND_TUNNEL: "soundTunnel", LASER_HARP: "harp", STAGE_LIGHTS: "lights", CROWD_LIGHTS: "crowd", PATCH_BAY: "patch", DRUM_KIT: "kit" };
  const look = (id, t, wide) => {
    const ctx = mount(id, t);
    ctx.rig.wide = wide;
    ACTION_REGISTRY[id].update(ctx.rig, { u: t / 8, t, time: t, local: t, energy: 0, energyAt: null, params: {} });
    ctx.scene.updateMatrixWorld(true);
    return ctx;
  };

  it.each(NEW)("%s shows one layout for each shape", (id) => {
    const own = (wide) => look(id, 1.3, wide).rig[shapes[id]];
    expect([own(false).tall.group.visible, own(false).wide.group.visible]).toEqual([true, false]);
    expect([own(true).tall.group.visible, own(true).wide.group.visible]).toEqual([false, true]);
  });

  it.each(NEW.filter((id) => id !== "SOUND_TUNNEL"))("%s is wider in wide and moves with the clock", (id) => {
    for (const wide of [false, true]) expect(state(look(id, 1.3, wide)).replace(/:[0-9a-f-]{36}/g, "")).not.toBe(state(look(id, 1.55, wide)).replace(/:[0-9a-f-]{36}/g, ""));
    const across = (wide) => { const box = extent(look(id, 1.3, wide).scene); return box.max.x - box.min.x; };
    expect(across(true)).toBeGreaterThan(across(false));
  });

  it("the kit's drums are struck on their own steps", () => {
    expect([struck("kick", 0), struck("snare", 4), struck("kick", 16)]).toEqual([1, 1, 1]);
    expect(struck("snare", 3)).toBeLessThan(0.01);
  });
});

// Like extent, but counting the thick lines too (their ends are per instance).
function drawnWidth(scene) {
  const v = new THREE.Vector3();
  let lo = Infinity, hi = -Infinity;
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const { position, instanceStart, instanceEnd } = o.geometry.attributes;
    for (const attr of o instanceof LineSegments2 ? [instanceStart, instanceEnd] : [position]) {
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld);
        lo = Math.min(lo, v.x);
        hi = Math.max(hi, v.x);
      }
    }
  });
  return hi - lo;
}

describe("every music rig has a wide layout", () => {
  // A 16:9 frame is about 9 units across at z = 0; a rig left in its tall shape
  // is under 3.15 and leaves both sides empty.
  it.each(MUSIC)("%s spreads past the tall frame's width in wide", (id) => {
    let widest = 0;
    for (const t of [1, 2, 3.4]) {
      const { scene, rig, camera } = mount(id, t);
      rig.wide = true;
      rig.applyCue({ action: id, start: 0, end: 4, params: {} }, t / 4, t, camera, null);
      scene.updateMatrixWorld(true);
      widest = Math.max(widest, drawnWidth(scene));
    }
    expect(widest, id).toBeGreaterThan(4.3);
  });
});
