import * as THREE from "three";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.93;

// Two turntable platters side by side with a crossfader under them. The
// platters spin at slightly different speeds; the crossfader slides and the
// level lights above each deck follow the loudness.
const DECK_X = 0.85;
const WIDE_DECK_X = 2.25; // wide video: room for a mixer between the decks
const PLATTER_R = 0.72;
const LEDS = 4;

function buildDeck(rig, side) {
  const g = new THREE.Group();
  g.position.set(side * DECK_X, -0.2, 0);
  const platterGeo = new THREE.CylinderGeometry(PLATTER_R, PLATTER_R, 0.14, 40);
  platterGeo.rotateX(Math.PI / 2);
  const platter = new THREE.Mesh(platterGeo, rig.obsidianMat);
  platter.add(rig.bodyEdges(platterGeo));
  g.add(platter);
  const spin = new THREE.Group();
  spin.position.z = 0.1;
  const grooveGeo = new THREE.RingGeometry(0.5, 0.52, 48);
  spin.add(rig.fatEdges(grooveGeo, { width: 2, muted: true }));
  const markGeo = new THREE.BoxGeometry(0.08, 0.42, 0.04);
  const mark = new THREE.Mesh(markGeo, rig.tintMat(SURFACE_GLOW));
  mark.position.y = 0.3;
  spin.add(mark);
  const spindleGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.08, 14);
  spindleGeo.rotateX(Math.PI / 2);
  spin.add(new THREE.Mesh(spindleGeo, rig.tintMat(SOLID_LIT)));
  g.add(spin);
  const leds = [];
  for (let i = 0; i < LEDS; i++) {
    const geo = new THREE.BoxGeometry(0.28, 0.1, 0.05);
    const led = new THREE.Mesh(geo, rig.obsidianMat);
    led.add(rig.barEdges(geo));
    led.position.set((i - (LEDS - 1) / 2) * 0.34, 1.12, 0);
    g.add(led);
    leds.push(led);
  }
  return { g, spin, leds };
}

function buildDjDecks(rig) {
  rig.decksGroup.visible = false;
  rig.decksGroup.scale.setScalar(FIT);
  const left = buildDeck(rig, -1);
  const right = buildDeck(rig, 1);
  rig.decksGroup.add(left.g, right.g);
  const slotGeo = new THREE.BoxGeometry(1.7, 0.12, 0.06);
  const slot = new THREE.Mesh(slotGeo, rig.obsidianMat);
  slot.add(rig.bodyEdges(slotGeo));
  slot.position.set(0, -1.55, 0);
  rig.decksGroup.add(slot);
  const faderGeo = new THREE.BoxGeometry(0.26, 0.4, 0.12);
  const fader = new THREE.Mesh(faderGeo, rig.tintMat(SOLID_LIT));
  fader.position.set(0, -1.55, 0.08);
  rig.decksGroup.add(fader);
  const desk = new THREE.Group();
  desk.visible = false;
  const deskGeo = new THREE.BoxGeometry(1.9, 2.3, 0.1);
  const plate = new THREE.Mesh(deskGeo, rig.obsidianMat);
  plate.add(rig.bodyEdges(deskGeo));
  plate.position.set(0, 0.05, -0.1);
  desk.add(plate);
  const channels = [-0.55, 0, 0.55].map((x) => {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 0.04), rig.tintMat(0.6));
    track.position.set(x, -0.25, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.12), rig.tintMat(1.2));
    cap.position.set(x, -0.25, 0.08);
    const knob = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.18, 24), rig.tintMat(1));
    knob.position.set(x, 0.8, 0.02);
    desk.add(track, cap, knob);
    return cap;
  });
  rig.decksGroup.add(desk);
  rig.decks = { left, right, fader, desk, channels };
}

export const parts = [{ name: "DjDecks", group: "decksGroup", build: buildDjDecks }];

export const entries = {
  DJ_DECKS: {
    category: "music",
    summary: "Two turntable platters with a crossfader under them. The platters spin at slightly different speeds, the crossfader slides from side to side, and the level lights above each deck follow the loudness.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.decksGroup.visible = true;
      const level = (lag) => (energyAt ? Math.min(1, energyAt(time - lag) * 1.2) : 0.5 + 0.35 * Math.sin(t * 2 + lag * 9));
      const x = rig.wide ? WIDE_DECK_X : DECK_X;
      rig.decks.left.g.position.x = -x;
      rig.decks.right.g.position.x = x;
      rig.decks.desk.visible = rig.wide;
      rig.decks.channels.forEach((cap, i) => {
        cap.position.y = -0.85 + 1.2 * level(i * 0.09);
      });
      rig.decks.left.spin.rotation.z = -t * 2.1;
      rig.decks.right.spin.rotation.z = -t * 2.5;
      rig.decks.fader.position.x = 0.7 * Math.sin(t * 0.8);
      [[rig.decks.left, 0], [rig.decks.right, 0.1]].forEach(([deck, lag]) => {
        const v = level(lag);
        deck.leds.forEach((led, i) => {
          led.material = (i + 0.5) / LEDS <= v ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        });
      });
    },
  },
};
