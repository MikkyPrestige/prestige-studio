import * as THREE from "three";
import { LIT_GLOW, SOLID_LIT } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.9;

// A beam enters a prism and splits into three notes. The notes light one after
// another, like an arpeggio, then the whole chord rings together.
const GEMS = [
  { x: 1.1, y: 1.25 }, // top
  { x: 1.25, y: 0 }, // middle
  { x: 1.1, y: -1.25 }, // bottom
];

function beam(rig, from, to) {
  const geo = new THREE.BoxGeometry(1, 0.07, 0.07);
  geo.translate(0.5, 0, 0); // base at the origin, so scale.x is the length
  const m = new THREE.Mesh(geo, rig.tintMat(LIT_GLOW));
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  m.position.set(from.x, from.y, 0);
  m.scale.x = Math.hypot(dx, dy);
  m.rotation.z = Math.atan2(dy, dx);
  return m;
}

function buildChordPrism(rig) {
  rig.chordGroup.visible = false;
  rig.chordGroup.scale.setScalar(FIT);
  const prismGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.7, 3);
  prismGeo.rotateX(Math.PI / 2);
  const prism = new THREE.Mesh(prismGeo, rig.obsidianMat);
  prism.add(rig.bodyEdges(prismGeo));
  const spin = new THREE.Group();
  spin.add(prism);
  const incoming = beam(rig, { x: -1.75, y: 0 }, { x: -0.45, y: 0 });
  const gems = GEMS.map((p) => {
    const geo = new THREE.OctahedronGeometry(0.3, 0);
    const m = new THREE.Mesh(geo, rig.obsidianMat);
    m.add(rig.bodyEdges(geo));
    m.position.set(p.x, p.y, 0);
    const out = beam(rig, { x: 0.35, y: p.y * 0.12 }, { x: p.x - 0.3, y: p.y });
    rig.chordGroup.add(out, m);
    return { m, out };
  });
  rig.chordGroup.add(spin, incoming);
  rig.chord = { spin, gems, incoming };
}

export const parts = [{ name: "ChordPrism", group: "chordGroup", build: buildChordPrism }];

export const entries = {
  CHORD_PRISM: {
    category: "music",
    summary: "A beam enters a turning prism and splits into three notes. The notes light up one after another (an arpeggio) and every fourth step all three ring together. With audio loaded, louder passages make the notes swell.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.chordGroup.visible = true;
      const bpm = Math.min(200, Math.max(40, Number(params.bpm) || 96));
      const beatNo = t * (bpm / 60);
      const step = Math.floor(beatNo) % 4; // 0,1,2 = one note each, 3 = all together
      const since = beatNo % 1;
      const gain = energyAt ? 0.7 + 0.6 * energyAt(time) : 1;
      rig.chord.spin.rotation.y = Math.sin(t * 0.7) * 0.6;
      rig.chord.gems.forEach(({ m, out }, i) => {
        const on = step === i || step === 3;
        const pulse = on ? Math.exp(-since * 2.2) * gain : 0;
        m.material = on ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        m.scale.setScalar(1 + pulse * 0.6);
        m.rotation.y = t * 1.4 + i;
        out.scale.y = on ? 1.6 : 1;
        out.scale.z = on ? 1.6 : 1;
      });
    },
  },
};
