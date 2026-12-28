import * as THREE from "three";
import { addLine, addMesh, bpmOf, ellipse, mod, shapeFor, twoShapes } from "../stage-kit.js";

// Upright beams of light; one is plucked on every beat.
const PLUCKS = [4, 1, 6, 2, 8, 3, 7, 0, 5];
const CHORDS = [[1, 5, 8, 11, 13], [0, 3, 6, 9, 12], [2, 5, 7, 10, 14]];

function buildLaserHarp(rig) {
  rig.harpGroup.visible = false;
  rig.harp = twoShapes(rig.harpGroup, (g, wide) => {
    const count = wide ? 15 : 9;
    const half = wide ? 3.4 : 1.35;
    const top = wide ? 1.65 : 1.85;
    const bottom = wide ? -1.4 : -1.65;
    addMesh(g, new THREE.BoxGeometry(half * 2 + 0.4, 0.22, 0.08), rig.tintMat(0.7), 0, bottom - 0.1, 0);
    addMesh(g, new THREE.BoxGeometry(half * 2 + 0.4, 0.14, 0.08), rig.tintMat(0.7), 0, top + 0.07, 0);
    const unit = new THREE.BoxGeometry(0.05, 1, 0.05);
    const beams = Array.from({ length: count }, (_, i) => {
      const x = -half + i * ((2 * half) / (count - 1));
      const lit = addMesh(g, unit, rig.tintMat(1.25), x, 0, 0);
      const dim = addLine(rig, g, [[x, bottom], [x, top]], 2, true);
      addMesh(g, new THREE.CircleGeometry(0.09, 20), rig.tintMat(1), x, bottom + 0.02, 0.06);
      return { x, lit, dim };
    });
    const spark = new THREE.Group();
    addMesh(spark, new THREE.CircleGeometry(0.17, 30), rig.tintMat(1.6), 0, 0, 0.05);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      addLine(rig, spark, [[Math.cos(a) * 0.24, Math.sin(a) * 0.24], [Math.cos(a) * 0.46, Math.sin(a) * 0.46]], 3);
    }
    g.add(spark);
    return { beams, spark, top, bottom };
  });
}

export const parts = [{ name: "LaserHarp", group: "harpGroup", build: buildLaserHarp }];

export const entries = {
  LASER_HARP: {
    category: "music",
    summary: "A harp of upright light beams. On every beat one is plucked: it stops at the finger with a spark, and the lit chord changes every four beats. With audio loaded, louder passages make the spark bigger.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.harpGroup.visible = true;
      const beatNo = t * (bpmOf(params) / 60);
      const { beams, spark, top, bottom } = shapeFor(rig, rig.harp);
      const beat = Math.floor(beatNo);
      const since = beatNo - beat;
      const plucked = PLUCKS[mod(beat, PLUCKS.length)] % beams.length;
      const chord = CHORDS[mod(Math.floor(beatNo / 4), CHORDS.length)];
      const y = -0.2 + 0.7 * Math.sin(beat * 2.3);
      beams.forEach(({ x, lit, dim }, i) => {
        const on = i === plucked || chord.includes(i);
        const end = i === plucked ? y : top;
        lit.visible = on;
        dim.visible = !on;
        lit.scale.y = end - bottom;
        lit.position.y = (end + bottom) / 2;
        lit.scale.x = lit.scale.z = i === plucked ? 1.6 : 1;
        if (i === plucked) spark.position.set(x, y, 0);
      });
      spark.scale.setScalar((0.6 + 0.6 * Math.exp(-since * 4)) * (energyAt ? 0.7 + 0.6 * energyAt(time) : 1));
    },
  },
};
