import * as THREE from "three";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.94;

// Two analogue VU meters (left and right). The needle is a smoothed loudness,
// like a real meter: it climbs fast and falls slowly.
const SWEEP = 0.95; // the needle moves +- this many radians from straight up
const TICKS = 11;

function buildMeter(rig, y) {
  const g = new THREE.Group();
  g.position.y = y;
  const bodyGeo = new THREE.BoxGeometry(3.3, 1.95, 0.16);
  const body = new THREE.Mesh(bodyGeo, rig.obsidianMat);
  body.add(rig.bodyEdges(bodyGeo));
  body.position.z = -0.1;
  g.add(body);
  const pivot = new THREE.Vector3(0, -0.8, 0);
  for (let i = 0; i < TICKS; i++) {
    const a = -SWEEP + (i / (TICKS - 1)) * SWEEP * 2;
    const hot = i >= TICKS - 3;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(hot ? 0.07 : 0.04, i % 5 === 0 ? 0.3 : 0.18, 0.04), hot ? rig.glowMat : rig.obsidianMat);
    tick.position.set(pivot.x + Math.sin(a) * 1.45, pivot.y + Math.cos(a) * 1.45, 0.02);
    tick.rotation.z = -a;
    if (!hot) tick.add(rig.barEdges(tick.geometry));
    g.add(tick);
  }
  const arc = rig.fatEdges(new THREE.RingGeometry(1.2, 1.215, 64, 1, Math.PI / 2 - SWEEP, SWEEP * 2), { width: 2, muted: true });
  arc.position.copy(pivot);
  g.add(arc);
  const needle = new THREE.Group();
  needle.position.copy(pivot);
  const bladeGeo = new THREE.BoxGeometry(0.05, 1.7, 0.05);
  bladeGeo.translate(0, 0.85, 0);
  needle.add(new THREE.Mesh(bladeGeo, rig.glowMat));
  const capGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.12, 20);
  capGeo.rotateX(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, rig.obsidianMat);
  cap.add(rig.bodyEdges(capGeo));
  cap.position.z = 0.05;
  needle.add(cap);
  needle.position.z = 0.06;
  g.add(needle);
  return { g, needle };
}

function buildVuNeedle(rig) {
  rig.vuGroup.visible = false;
  rig.vuGroup.scale.setScalar(FIT);
  const left = buildMeter(rig, 1.1);
  const right = buildMeter(rig, -1.1);
  rig.vuGroup.add(left.g, right.g);
  rig.vu = { left: left.needle, right: right.needle, meters: [left.g, right.g] };
}

// A meter's reading: rises with the newest loudness and falls slowly.
export function vuReading(energyAt, time, lag = 0) {
  let v = 0;
  for (let k = 0; k <= 10; k++) v = Math.max(v, energyAt(time - lag - k * 0.04) - k * 0.075);
  return Math.max(0, Math.min(1, v));
}

export const parts = [{ name: "VuNeedle", group: "vuGroup", build: buildVuNeedle }];

export const entries = {
  VU_NEEDLE: {
    category: "music",
    summary: "Two analogue VU meters, left and right. The needle jumps up with the loudness and falls back slowly, like a real meter; the last three ticks are the hot zone. Without audio the needles swing on their own.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.vuGroup.visible = true;
      // stacked in a tall frame, side by side in a wide one
      const [a, b] = rig.vu.meters;
      a.position.set(rig.wide ? -1.8 : 0, rig.wide ? 0.3 : 1.1, 0);
      b.position.set(rig.wide ? 1.8 : 0, rig.wide ? 0.3 : -1.1, 0);
      const read = (lag, ph) => (energyAt ? vuReading(energyAt, time, lag) * 1.15 : 0.5 + 0.4 * Math.sin(t * 1.7 + ph));
      const angle = (v) => SWEEP - Math.min(1, v) * SWEEP * 2; // rotation.z: positive turns left
      rig.vu.left.rotation.z = angle(read(0, 0));
      rig.vu.right.rotation.z = angle(read(0.03, 1.3));
    },
  },
};
