import { fatPath, pathPositions } from "../fat-path.js";
import * as THREE from "three";
import { SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.84;

// A pair of over-ear headphones, seen from the front. Each ear cup has a speaker
// disc that swells with the loudness and rings of sound that spread out of it.
const CUP_X = 1.1;
const CUP_Y = -0.3;
const BAND_R = 1.1;
const SEGMENTS = 15;
const RINGS = 2;
const WAVE_POINTS = 120;

/** One side's waveform for wide video, from the cup outward. */
function wavePoints(side, t, level) {
  return Array.from({ length: WAVE_POINTS + 1 }, (_, i) => {
    const f = i / WAVE_POINTS;
    const fade = Math.pow(1 - f, 0.6) * Math.min(1, f * 8); // flat at both ends
    const y = fade * level * Math.sin(f * 34 - t * 9 + side) * (0.55 + 0.45 * Math.sin(f * 9 - t * 3));
    return [side * (1.82 + f * 2.2), CUP_Y + y];
  });
}

function ringLine(rig, r, muted) {
  return rig.fatEdges(new THREE.RingGeometry(r, r + 0.02, 56), { width: 3, muted });
}

function buildCup(rig, side) {
  const g = new THREE.Group();
  g.position.set(side * CUP_X, CUP_Y, 0);
  const cupGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.34, 28);
  cupGeo.rotateX(Math.PI / 2);
  const cup = new THREE.Mesh(cupGeo, rig.obsidianMat);
  cup.add(rig.bodyEdges(cupGeo));
  g.add(cup);
  const padRing = rig.fatEdges(new THREE.RingGeometry(0.4, 0.42, 40), { width: 3, muted: true });
  padRing.position.z = 0.19;
  g.add(padRing);
  const discGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24);
  discGeo.rotateX(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, rig.tintMat(SURFACE_GLOW));
  disc.position.z = 0.19;
  g.add(disc);
  const rings = [];
  for (let i = 0; i < RINGS; i++) {
    const bright = ringLine(rig, 1, false);
    const muted = ringLine(rig, 1, true);
    bright.position.z = muted.position.z = 0.2;
    g.add(bright, muted);
    rings.push({ bright, muted });
  }
  return { g, disc, rings };
}

function buildHeadphones(rig) {
  rig.phonesGroup.visible = false;
  rig.phonesGroup.scale.setScalar(FIT);
  const g = rig.phonesGroup;
  // the headband: short boxes along a half circle, so its edges read as a band
  const arc = Math.PI * 0.86;
  for (let i = 0; i < SEGMENTS; i++) {
    const a = Math.PI / 2 - arc / 2 + (i / (SEGMENTS - 1)) * arc;
    const geo = new THREE.BoxGeometry(0.2, 0.26, 0.18);
    const seg = new THREE.Mesh(geo, rig.obsidianMat);
    seg.add(rig.bodyEdges(geo));
    seg.position.set(Math.cos(a) * BAND_R, CUP_Y + 0.1 + Math.sin(a) * BAND_R, 0);
    seg.rotation.z = a - Math.PI / 2;
    g.add(seg);
  }
  const pad = rig.fatEdges(new THREE.RingGeometry(BAND_R - 0.24, BAND_R - 0.22, 48, 1, Math.PI / 2 - arc / 2 + 0.12, arc - 0.24), { width: 3, muted: true });
  pad.position.set(0, CUP_Y + 0.1, 0);
  g.add(pad);
  const left = buildCup(rig, -1);
  const right = buildCup(rig, 1);
  g.add(left.g, right.g);
  const waves = [-1, 1].map((side) => fatPath(rig, wavePoints(side, 0, 0.6), 5));
  for (const w of waves) w.visible = false;
  g.add(...waves);
  rig.phones = { cups: [left, right], waves };
}

export const parts = [{ name: "Headphones", group: "phonesGroup", build: buildHeadphones }];

export const entries = {
  HEADPHONES: {
    category: "music",
    summary: "A pair of over-ear headphones seen from the front. The speaker discs swell with the loudness and rings of sound spread out of each ear cup. Without audio they pulse on a steady synthetic beat.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.phonesGroup.visible = true;
      const level = energyAt ? Math.min(1, energyAt(time) * 1.2) : 0.5 + 0.3 * Math.sin(t * 2.2);
      rig.phones.waves.forEach((wave, n) => {
        wave.visible = rig.wide;
        if (rig.wide) wave.geometry.setPositions(pathPositions(wavePoints(n ? 1 : -1, t, 0.2 + level * 0.75)));
      });
      rig.phones.cups.forEach(({ disc, rings }, side) => {
        disc.scale.set(1 + 0.25 * level, 1 + 0.25 * level, 1);
        rings.forEach(({ bright, muted }, i) => {
          const phase = (t * (0.5 + 0.3 * level) + i / RINGS + side * 0.13) % 1;
          const r = 0.58 + 0.14 * phase;
          for (const line of [bright, muted]) line.scale.setScalar(r);
          bright.visible = phase < 0.5;
          muted.visible = phase >= 0.5 && phase < 0.9;
        });
      });
    },
  },
};
