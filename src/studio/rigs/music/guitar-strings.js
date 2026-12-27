import * as THREE from "three";
import { fatPath, pathPositions } from "../fat-path.js";

// Six strings over a fretboard: upright in a tall frame, lying flat in a wide one.
const FIT = 0.62;
const WIDE_FIT = 0.92;
const NUT_X = -3.1;
const BRIDGE_X = 3.45;
const HOLE_X = 2.3;
const STRINGS = 6;
const POINTS = 90;
const FRETS = 8;
const stringY = (s) => 0.7 - s * 0.28;

// Each chord lasts four beats: which strings are strummed, and where the three fingers sit.
const CHORDS = [
  { rings: [1, 3, 4], fingers: [[-2.05, 0.42], [-1.4, -0.14], [-0.8, -0.42]] },
  { rings: [0, 2, 3], fingers: [[-2.74, 0.7], [-1.4, 0.14], [-2.05, -0.14]] },
  { rings: [2, 4, 5], fingers: [[-0.8, 0.14], [-2.05, -0.42], [-1.4, -0.7]] },
  { rings: [0, 1, 5], fingers: [[-1.4, 0.7], [-0.8, 0.42], [-2.74, -0.7]] },
];

/** A string's shape: still at both ends, swinging by `amp` in between. */
function stringPoints(s, t, amp) {
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const f = i / POINTS;
    return [NUT_X + f * (BRIDGE_X - NUT_X), stringY(s) + amp * Math.sin(f * Math.PI) * Math.sin(f * 38 + s - t * 26)];
  });
}

function buildGuitarStrings(rig) {
  rig.guitarGroup.visible = false;
  const g = rig.guitarGroup;
  const boardGeo = new THREE.BoxGeometry(4.4, 1.7, 0.08);
  const board = new THREE.Mesh(boardGeo, rig.obsidianMat);
  board.add(rig.barEdges(boardGeo));
  board.position.set(-0.9, 0, -0.12);
  g.add(board);
  let x = NUT_X;
  for (let i = 0; i < FRETS; i++) {
    const fret = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 0.05), rig.tintMat(0.7));
    fret.position.set(x, 0, -0.05);
    g.add(fret);
    const width = 0.72 - i * 0.045;
    if (i % 2 === 1) {
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.04), rig.tintMat(0.7));
      inlay.position.set(x + width / 2, 0, -0.04);
      g.add(inlay);
    }
    x += width;
  }
  [0.55, 0.75, 0.95].forEach((r, i) => {
    const hole = rig.fatEdges(new THREE.RingGeometry(r - 0.02, r, 48), { width: 3, muted: i === 1 });
    hole.position.set(HOLE_X, 0, -0.08);
    g.add(hole);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.12), rig.tintMat(1));
  bridge.position.set(BRIDGE_X, 0, 0);
  g.add(bridge);
  const strings = Array.from({ length: STRINGS }, (_, s) => {
    const rest = fatPath(rig, stringPoints(s, 0, 0), 2, true);
    const ringing = fatPath(rig, stringPoints(s, 0, 0.085), 5);
    g.add(rest, ringing);
    return { rest, ringing };
  });
  const fingers = CHORDS[0].fingers.map(() => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), rig.tintMat(1.6));
    g.add(dot);
    return dot;
  });
  rig.guitar = { strings, fingers };
}

export const parts = [{ name: "GuitarStrings", group: "guitarGroup", build: buildGuitarStrings }];

export const entries = {
  GUITAR_STRINGS: {
    category: "music",
    summary: "Six guitar strings over a fretboard, strummed once a beat, with the chord shape changing every four beats. Upright in vertical video, lying flat in wide. With audio loaded, louder passages swing the strings further.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      const g = rig.guitarGroup;
      g.visible = true;
      g.rotation.z = rig.wide ? 0 : Math.PI / 2;
      g.scale.setScalar(rig.wide ? WIDE_FIT : FIT);
      const bpm = Math.min(200, Math.max(40, Number(params.bpm) || 96));
      const beatNo = t * (bpm / 60);
      const since = beatNo - Math.floor(beatNo);
      const gain = energyAt ? 0.6 + 0.8 * energyAt(time) : 1;
      // loud right after the strum, then dying away
      const amp = 0.11 * gain * (0.3 + 0.7 * Math.exp(-since * 3));
      const chord = CHORDS[(((Math.floor(beatNo / 4) % CHORDS.length) + CHORDS.length) % CHORDS.length)];
      rig.guitar.strings.forEach(({ rest, ringing }, s) => {
        const on = chord.rings.includes(s);
        rest.visible = !on;
        ringing.visible = on;
        if (on) ringing.geometry.setPositions(pathPositions(stringPoints(s, t, amp)));
      });
      rig.guitar.fingers.forEach((dot, i) => dot.position.set(chord.fingers[i][0], chord.fingers[i][1], 0.08));
    },
  },
};
