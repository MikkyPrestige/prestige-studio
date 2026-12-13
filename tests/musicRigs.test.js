import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { ActionRig, ACTION_REGISTRY } from "../src/studio/actions.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { scopeTrace } from "../src/studio/rigs/music/oscilloscope.js";
import { vuReading } from "../src/studio/rigs/music/vu-needle.js";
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
  it("there are ten, all with the music category", () => {
    expect(MUSIC.sort()).toEqual(
      ["CASSETTE_REELS", "CHORD_PRISM", "DRUM_PAD_MATRIX", "EQ_LED_BARS", "MIXER_FADERS", "OSCILLOSCOPE", "RADIAL_EQ_HALO", "SUBWOOFER_CONE", "VINYL_RECORD", "VU_NEEDLE"].sort(),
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

  it.each(["VINYL_RECORD", "EQ_LED_BARS", "RADIAL_EQ_HALO", "SUBWOOFER_CONE", "DRUM_PAD_MATRIX", "MIXER_FADERS", "VU_NEEDLE", "CHORD_PRISM"])(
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
});
