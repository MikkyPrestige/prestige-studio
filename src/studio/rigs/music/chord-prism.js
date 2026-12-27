import { fatPath } from "../fat-path.js";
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

// wide video: the prism moves left and the three notes sit on a wheel of twelve
const WHEEL = { x: 2.0, y: 0, r: 1.5 };
const CHOSEN = [11, 3, 7]; // the wheel places of the top, middle and bottom note
const PRISM_X = -2.3;

const onWheel = (i) => [WHEEL.x + Math.sin((i / 12) * Math.PI * 2) * WHEEL.r, WHEEL.y + Math.cos((i / 12) * Math.PI * 2) * WHEEL.r];

/** Puts a beam between two points. */
function aim(m, from, to) {
  m.position.set(from.x, from.y, 0);
  m.scale.x = Math.hypot(to.x - from.x, to.y - from.y);
  m.rotation.z = Math.atan2(to.y - from.y, to.x - from.x);
}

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
  const wheel = new THREE.Group();
  wheel.visible = false;
  wheel.add(fatPath(rig, Array.from({ length: 73 }, (_, i) => onWheel(i / 6)), 1, true));
  for (let i = 0; i < 12; i++) {
    if (CHOSEN.includes(i)) continue;
    const geo = new THREE.OctahedronGeometry(0.14, 0);
    const m = new THREE.Mesh(geo, rig.obsidianMat);
    m.add(rig.bodyEdges(geo));
    m.position.set(...onWheel(i), 0);
    wheel.add(m);
  }
  const shape = [...CHOSEN, CHOSEN[0]].map(onWheel);
  const chordLit = fatPath(rig, shape, 4);
  const chordDim = fatPath(rig, shape, 2, true);
  wheel.add(chordLit, chordDim);
  rig.chordGroup.add(wheel);
  rig.chord = { spin, gems, incoming, wheel, chordLit, chordDim };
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
      const { wheel, chordLit, chordDim, incoming, spin } = rig.chord;
      wheel.visible = rig.wide;
      chordLit.visible = step === 3; // the triangle lights when all three ring together
      chordDim.visible = step !== 3;
      spin.position.x = rig.wide ? PRISM_X : 0;
      incoming.position.x = rig.wide ? -3.9 : -1.75;
      rig.chord.gems.forEach(({ m, out }, i) => {
        const p = GEMS[i];
        if (rig.wide) {
          const [x, y] = onWheel(CHOSEN[i]);
          const from = { x: PRISM_X + 0.45, y: [0.25, 0, -0.25][i] };
          m.position.set(x, y, 0);
          aim(out, from, { x: x - 0.3 * Math.cos(Math.atan2(y - from.y, x - from.x)), y: y - 0.3 * Math.sin(Math.atan2(y - from.y, x - from.x)) });
        } else {
          m.position.set(p.x, p.y, 0);
          aim(out, { x: 0.35, y: p.y * 0.12 }, { x: p.x - 0.3, y: p.y });
        }
      });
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
