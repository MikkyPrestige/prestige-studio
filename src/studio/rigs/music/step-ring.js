import * as THREE from "three";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.95;

// A 16-step sequencer laid out as a ring. A hand sweeps round once per bar
// (four beats). Armed steps keep a dim fill; the one under the hand lights up.
const STEPS = 16;
const RADIUS = 1.15;
const ARMED = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0];
const ARMED_FILL = 0.7;
// wide video: a smaller ring each side with its own part, a kick and an off-beat hat
const SIDE_PATTERNS = [
  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
  [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0],
];
const SIDE_X = 2.65;
const SIDE_SCALE = 0.62;

function buildRing(rig, g) {
  const steps = [];
  for (let i = 0; i < STEPS; i++) {
    const a = (i / STEPS) * Math.PI * 2;
    const geo = new THREE.BoxGeometry(0.3, 0.3, 0.14);
    const m = new THREE.Mesh(geo, rig.obsidianMat);
    m.add(rig.barEdges(geo));
    m.position.set(Math.sin(a) * RADIUS, Math.cos(a) * RADIUS, 0);
    m.rotation.z = -a;
    g.add(m);
    steps.push(m);
  }
  const outer = rig.fatEdges(new THREE.RingGeometry(1.5, 1.52, 80), { width: 2, muted: true });
  const inner = rig.fatEdges(new THREE.RingGeometry(0.42, 0.45, 48), { width: 3 });
  g.add(outer, inner);
  const handGeo = new THREE.BoxGeometry(0.06, RADIUS - 0.5, 0.05);
  handGeo.translate(0, 0.5 + (RADIUS - 0.5) / 2, 0);
  const hand = new THREE.Mesh(handGeo, rig.tintMat(SURFACE_GLOW));
  hand.position.z = 0.1;
  g.add(hand);
  const hubGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 24);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rig.tintMat(SURFACE_GLOW));
  g.add(hub);
  return { steps, hand, hub };
}

function buildStepRing(rig) {
  rig.stepRingGroup.visible = false;
  rig.stepRingGroup.scale.setScalar(FIT);
  const main = buildRing(rig, rig.stepRingGroup);
  const sides = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.position.x = side * SIDE_X;
    g.scale.setScalar(SIDE_SCALE);
    g.visible = false;
    const ring = buildRing(rig, g);
    rig.stepRingGroup.add(g);
    return { g, ...ring };
  });
  rig.stepRing = { ...main, sides };
}

export const parts = [{ name: "StepRing", group: "stepRingGroup", build: buildStepRing }];

export const entries = {
  STEP_RING: {
    category: "music",
    summary: "A 16-step sequencer laid out as a ring. A hand sweeps round once per bar; armed steps keep a dim fill and light up when the hand reaches them. The hub swells with the loudness.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.stepRingGroup.visible = true;
      const bpm = Math.min(200, Math.max(40, Number(params.bpm) || 96));
      const bar = (t * (bpm / 60)) / 4; // bars elapsed
      const turn = bar % 1;
      const now = Math.floor(turn * STEPS);
      const since = (turn * STEPS) % 1;
      const gain = energyAt ? energyAt(time) : 0.5 + 0.3 * Math.sin(t * 2.1);
      const rings = [{ ...rig.stepRing, pattern: ARMED }, ...rig.stepRing.sides.map((r, i) => ({ ...r, pattern: SIDE_PATTERNS[i] }))];
      for (const side of rig.stepRing.sides) side.g.visible = rig.wide;
      for (const { steps, hand, hub, pattern } of rings) {
        hand.rotation.z = -turn * Math.PI * 2;
        hub.scale.setScalar(1 + 0.4 * gain);
        steps.forEach((m, i) => {
          const armed = pattern[i] === 1;
          const here = i === now;
          m.material = armed ? (here ? rig.tintMat(SOLID_LIT) : rig.tintMat(ARMED_FILL)) : rig.obsidianMat;
          m.scale.setScalar(here ? 1.35 - 0.35 * since : 1);
        });
      }
    },
  },
};
