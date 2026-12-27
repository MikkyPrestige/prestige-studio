import * as THREE from "three";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.95;

// A synth panel with four rotary knobs. Each knob has a ring of ticks that
// light up to its value. With audio every knob follows the loudness with its
// own delay, so they trail each other; without audio they sweep on their own.
const SWEEP = 2.3; // radians either side of straight up
const TICKS = 11;
const KNOBS = [
  { x: -0.75, y: 0.8, rate: 0.9, phase: 0, lag: 0 },
  { x: 0.75, y: 0.8, rate: 1.3, phase: 1.7, lag: 0.12 },
  { x: -0.75, y: -0.8, rate: 0.7, phase: 3.1, lag: 0.24 },
  { x: 0.75, y: -0.8, rate: 1.7, phase: 4.4, lag: 0.36 },
];

// wide video: each knob moves left and gets a twin on the right
const WIDE_SHIFT = 1.55;
const TWINS = KNOBS.map((k) => ({ ...k, x: k.x + WIDE_SHIFT, phase: k.phase + 2.2, lag: k.lag + 0.06 }));

function buildKnob(rig, spec) {
  const g = new THREE.Group();
  g.position.set(spec.x, spec.y, 0.08);
  const bodyGeo = new THREE.CylinderGeometry(0.4, 0.44, 0.22, 24);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, rig.obsidianMat);
  body.add(rig.bodyEdges(bodyGeo));
  g.add(body);
  const turn = new THREE.Group();
  turn.position.z = 0.13;
  const markGeo = new THREE.BoxGeometry(0.07, 0.3, 0.04);
  const mark = new THREE.Mesh(markGeo, rig.tintMat(SOLID_LIT));
  mark.position.y = 0.22;
  turn.add(mark);
  g.add(turn);
  const ticks = [];
  for (let i = 0; i < TICKS; i++) {
    const a = -SWEEP + (i / (TICKS - 1)) * SWEEP * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.06, i % 5 === 0 ? 0.2 : 0.13, 0.04), rig.obsidianMat);
    tick.position.set(Math.sin(a) * 0.66, Math.cos(a) * 0.66, 0.02);
    tick.rotation.z = -a;
    g.add(tick);
    ticks.push(tick);
  }
  return { g, turn, ticks };
}

function buildSynthKnobs(rig) {
  rig.knobsGroup.visible = false;
  rig.knobsGroup.scale.setScalar(FIT);
  const panelGeo = new THREE.BoxGeometry(3.1, 3.4, 0.14);
  const panel = new THREE.Mesh(panelGeo, rig.obsidianMat);
  panel.add(rig.bodyEdges(panelGeo));
  panel.position.z = -0.1;
  rig.knobsGroup.add(panel);
  const knobs = KNOBS.map((spec) => {
    const k = buildKnob(rig, spec);
    rig.knobsGroup.add(k.g);
    return k;
  });
  const twins = TWINS.map((spec) => {
    const k = buildKnob(rig, spec);
    k.g.visible = false;
    rig.knobsGroup.add(k.g);
    return k;
  });
  rig.knobs = { knobs, twins, panel };
}

// A knob's value: climbs fast to the newest loudness and falls slowly.
function follow(energyAt, time, lag) {
  let v = 0;
  for (let k = 0; k <= 8; k++) v = Math.max(v, energyAt(time - lag - k * 0.05) - k * 0.09);
  return Math.max(0, Math.min(1, v * 1.15));
}

export const parts = [{ name: "SynthKnobs", group: "knobsGroup", build: buildSynthKnobs }];

export const entries = {
  SYNTH_KNOBS: {
    category: "music",
    summary: "A synth panel with four rotary knobs. Each has a ring of ticks that light up to its value. With audio the knobs follow the loudness, each a little behind the one before; without audio they sweep slowly on their own.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.knobsGroup.visible = true;
      const { knobs, twins, panel } = rig.knobs;
      panel.scale.x = rig.wide ? 6.4 / 3.1 : 1;
      knobs.forEach(({ g }, n) => {
        g.position.x = KNOBS[n].x - (rig.wide ? WIDE_SHIFT : 0);
      });
      for (const { g } of twins) g.visible = rig.wide;
      [...knobs, ...twins].forEach(({ turn, ticks }, n) => {
        const spec = n < KNOBS.length ? KNOBS[n] : TWINS[n - KNOBS.length];
        const v = energyAt ? follow(energyAt, time, spec.lag) : 0.5 + 0.45 * Math.sin(t * spec.rate + spec.phase);
        turn.rotation.z = SWEEP - v * SWEEP * 2;
        ticks.forEach((tick, i) => {
          tick.material = i / (TICKS - 1) <= v ? rig.tintMat(SURFACE_GLOW) : rig.obsidianMat;
        });
      });
    },
  },
};
