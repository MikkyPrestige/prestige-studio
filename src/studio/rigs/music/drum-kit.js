import * as THREE from "three";
import { addLine, addMesh, bpmOf, ellipse, mod, shapeFor, twoShapes } from "../stage-kit.js";

// A drum kit seen from the front, each piece hit on its own part of the bar.
// which of the bar's sixteen steps each voice plays
const PARTS_PLAYED = {
  kick: [0, 6, 10],
  snare: [4, 12],
  hat: [0, 2, 4, 6, 8, 10, 12, 13, 14, 15],
  tomLow: [15],
  tomHigh: [14],
  floor: [11],
  crash: [0],
  ride: [8],
};

/** 1 as the voice is struck, dying away to 0, at `step` sixteenths into the song. */
export function struck(voice, step) {
  const at = mod(step, 16);
  return Math.exp(-1.6 * Math.min(...PARTS_PLAYED[voice].map((p) => mod(at - p, 16))));
}

function buildDrumKit(rig) {
  rig.kitGroup.visible = false;
  rig.kit = twoShapes(rig.kitGroup, (g, wide) => {
    const sx = wide ? 1.75 : 1;
    const oy = wide ? 0 : 0.1;
    const pieces = [];
    const piece = (voice, x, y) => {
      const group = new THREE.Group();
      group.position.set(x, y, 0);
      g.add(group);
      pieces.push({ voice, group });
      return group;
    };
    const drum = (voice, x, y, r, width = 5) => {
      const d = piece(voice, x, y);
      addMesh(d, new THREE.CircleGeometry(r, 48), rig.obsidianMat);
      addLine(rig, d, ellipse(0, 0, r), width, false, 0.02);
      addLine(rig, d, ellipse(0, 0, r * 0.82), 2, true, 0.02);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.39;
        addMesh(d, new THREE.CircleGeometry(0.05, 12), rig.tintMat(0.9), Math.cos(a) * r * 0.91, Math.sin(a) * r * 0.91, 0.03);
      }
      return d;
    };
    const cymbal = (voice, x, y, r, tilt, width = 4) => {
      addLine(rig, g, [[x, y], [x, oy - 1.75]], 2, true);
      const c = piece(voice, x, y);
      const shape = ellipse(0, 0, r, r * 0.17).map(([a, b]) => [a * Math.cos(tilt) - b * Math.sin(tilt), a * Math.sin(tilt) + b * Math.cos(tilt)]);
      addLine(rig, c, shape, width);
      addMesh(c, new THREE.CircleGeometry(0.07, 16), rig.tintMat(1.4), 0, 0, 0.03);
    };
    const kick = drum("kick", 0, oy - 0.75, wide ? 1 : 0.85, 7);
    addMesh(kick, new THREE.CircleGeometry(0.22, 30), rig.tintMat(1.6), 0, 0, 0.04);
    drum("tomHigh", -0.55 * sx, oy + 0.65, 0.46);
    drum("tomLow", 0.55 * sx, oy + 0.65, 0.46);
    drum("snare", -1.3 * sx, oy - 0.45, 0.42);
    drum("floor", 1.3 * sx, oy - 0.85, 0.55);
    cymbal("hat", -1.25 * sx, oy + 1.35, wide ? 0.8 : 0.5, 0.18, 5);
    cymbal("hat", -1.25 * sx, oy + 1.19, wide ? 0.8 : 0.5, 0.18, 3);
    cymbal("ride", 1.2 * sx, oy + 1.75, wide ? 0.95 : 0.6, -0.22, 5);
    if (wide) {
      cymbal("crash", -3.3, oy + 0.55, 0.7, -0.1);
      drum("snare", 3.35, oy + 0.3, 0.42);
    }
    for (const s of [-1, 1]) addLine(rig, g, [[s * 0.6, oy - 1.4], [s * 1.05, oy - 1.8]], 4);
    if (!wide) g.scale.setScalar(0.86);
    return { pieces };
  });
}

export const parts = [{ name: "DrumKit", group: "kitGroup", build: buildDrumKit }];

export const entries = {
  DRUM_KIT: {
    category: "music",
    summary: "A drum kit seen from the front playing a trap pattern: each drum jumps and each cymbal shakes when it is hit. With audio loaded, louder passages hit harder.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.kitGroup.visible = true;
      const beatNo = t * (bpmOf(params) / 60);
      const { pieces } = shapeFor(rig, rig.kit);
      const gain = energyAt ? 0.6 + 0.9 * energyAt(time) : 1;
      for (const { voice, group } of pieces) {
        const hit = struck(voice, beatNo * 4) * gain;
        const metal = voice === "hat" || voice === "ride" || voice === "crash";
        group.scale.setScalar(1 + (metal ? 0.06 : 0.14) * hit);
        group.rotation.z = metal ? 0.14 * hit * Math.sin(t * 38) : 0;
      }
    },
  },
};
