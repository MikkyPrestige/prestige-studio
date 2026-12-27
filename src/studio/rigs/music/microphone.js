import { fatPath, pathPositions } from "../fat-path.js";
import * as THREE from "three";
import { SOLID_LIT } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.9;

// A studio condenser microphone behind a pop filter. Sound rings leave the
// grille and spread toward the viewer; the grille bars light up with the loudness.
const BARS = 5;
const RINGS = 3;
const RING_FROM = 1.05;
const RING_TO = 1.6;
const HEAD_Y = 0.6;
// wide video: the sung melody scrolls right to left, passing behind the microphone
const TRACK = [1.95, 4.3]; // how far out each side of the track runs
const STEPS = [0, 2, 4, 3, 5, 1, 4, 2, 3, 5, 2, 1, 4, 0, 3, 2];
const LENGTHS = [0.55, 0.3, 0.42, 0.22];
const NOTE_GAP = 0.18;

function ring(rig, r, muted) {
  const line = rig.fatEdges(new THREE.RingGeometry(r, r + 0.02, 72), { width: 3, muted });
  line.position.set(0, HEAD_Y, 0.9);
  return line;
}

function buildMicrophone(rig) {
  rig.micGroup.visible = false;
  rig.micGroup.scale.setScalar(FIT);
  rig.micGroup.position.y = 0.3; // keeps the stand clear of a caption in the lower part of the frame
  const g = rig.micGroup;

  const headGeo = new THREE.CapsuleGeometry(0.5, 1.0, 4, 12);
  const head = new THREE.Mesh(headGeo, rig.obsidianMat);
  head.add(rig.bodyEdges(headGeo));
  head.position.y = HEAD_Y;
  g.add(head);

  const bars = [];
  for (let i = 0; i < BARS; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.05), rig.obsidianMat);
    bar.position.set(0, HEAD_Y - 0.55 + i * 0.28, 0.52);
    g.add(bar);
    bars.push(bar);
  }

  // the neck and a round base
  const neckGeo = new THREE.BoxGeometry(0.14, 1.75, 0.14);
  const neck = new THREE.Mesh(neckGeo, rig.obsidianMat);
  neck.add(rig.bodyEdges(neckGeo));
  neck.position.y = -1.28;
  g.add(neck);
  const baseGeo = new THREE.CylinderGeometry(0.85, 1.0, 0.14, 32);
  const base = new THREE.Mesh(baseGeo, rig.obsidianMat);
  base.add(rig.bodyEdges(baseGeo));
  base.position.y = -2.25;
  g.add(base);

  // the pop filter: two plain rings in front of the grille
  const pop = rig.fatEdges(new THREE.RingGeometry(0.93, 0.98, 72), { width: 4 });
  pop.position.set(0, HEAD_Y, 0.7);
  const popInner = rig.fatEdges(new THREE.RingGeometry(0.62, 0.64, 56), { width: 2, muted: true });
  popInner.position.set(0, HEAD_Y, 0.7);
  g.add(pop, popInner);

  // sound rings: each has a bright and a muted version, one shown at a time
  const rings = [];
  for (let i = 0; i < RINGS; i++) {
    const bright = ring(rig, 1, false);
    const muted = ring(rig, 1, true);
    g.add(bright, muted);
    rings.push({ bright, muted });
  }
  const track = new THREE.Group();
  track.visible = false;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = -0.3 + i * 0.45;
      track.add(fatPath(rig, [[side * TRACK[0], y], [side * TRACK[1], y]], 2, true));
    }
  }
  let x = 0;
  const unit = new THREE.BoxGeometry(1, 0.2, 0.1);
  const notes = STEPS.map((step, i) => {
    const length = LENGTHS[i % LENGTHS.length];
    const at = x;
    x += length + NOTE_GAP;
    // one mesh per side, so a note can be cut off where the side ends
    const sides = [new THREE.Mesh(unit, rig.tintMat(1.3)), new THREE.Mesh(unit, rig.tintMat(0.75))];
    track.add(...sides);
    return { at, length, y: -0.3 + step * 0.36, sides };
  });
  g.add(track);
  rig.mic = { head, bars, rings, track, notes, loop: x };
}

export const parts = [{ name: "Microphone", group: "micGroup", build: buildMicrophone }];

export const entries = {
  MICROPHONE: {
    category: "music",
    summary: "A studio condenser microphone behind a pop filter. Rings of sound leave the grille and spread toward the viewer, and the grille bars light from the bottom up with the loudness. Without audio it hums on a steady synthetic level.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.micGroup.visible = true;
      const level = energyAt ? Math.min(1, energyAt(time) * 1.25) : 0.5 + 0.3 * Math.sin(t * 1.6);
      rig.mic.head.scale.setScalar(1 + 0.05 * level);
      const { track, notes, loop } = rig.mic;
      track.visible = rig.wide;
      if (rig.wide) {
        for (const note of notes) {
          const from = ((((note.at - t * 1.1) % loop) + loop) % loop) - loop / 2;
          [[-TRACK[1], -TRACK[0]], [TRACK[0], TRACK[1]]].forEach(([lo, hi], n) => {
            const a = Math.max(lo, from);
            const b = Math.min(hi, from + note.length);
            const mesh = note.sides[n];
            mesh.visible = b - a > 0.04;
            if (!mesh.visible) return;
            mesh.scale.x = b - a;
            mesh.position.set((a + b) / 2, note.y, 0.02);
          });
        }
      }
      rig.mic.bars.forEach((bar, i) => {
        bar.material = (i + 0.5) / BARS <= level ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
      });
      rig.mic.rings.forEach(({ bright, muted }, i) => {
        const phase = (t * (0.45 + 0.35 * level) + i / RINGS) % 1;
        const r = RING_FROM + (RING_TO - RING_FROM) * phase;
        for (const line of [bright, muted]) line.scale.setScalar(r);
        bright.visible = phase < 0.5;
        muted.visible = phase >= 0.5 && phase < 0.9;
      });
    },
  },
};
