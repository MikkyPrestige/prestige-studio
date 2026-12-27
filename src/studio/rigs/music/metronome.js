import * as THREE from "three";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.95;

// A pyramid metronome. The arm swings once per two beats (one tick per side)
// and the lamp flashes on every beat.
const SWING = 0.5; // radians either side of straight up
const ARM = 2.9;
const PIVOT_Y = -1.0;

function buildMetronome(rig) {
  rig.metroGroup.visible = false;
  rig.metroGroup.scale.setScalar(FIT);
  const g = rig.metroGroup;
  const bodyGeo = new THREE.CylinderGeometry(0.5, 1.55, 3.0, 4, 1);
  bodyGeo.rotateY(Math.PI / 4);
  const body = new THREE.Mesh(bodyGeo, rig.obsidianMat);
  body.add(rig.bodyEdges(bodyGeo));
  g.add(body);

  // tick marks up the middle of the front face
  for (let i = 0; i < 6; i++) {
    const w = 0.5 - i * 0.05;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, 0.03), rig.obsidianMat);
    tick.add(rig.barEdges(tick.geometry));
    const y = -0.85 + i * 0.26;
    tick.position.set(0, y, 0.95 - ((y + 1.5) / 3.0) * 0.74 + 0.05);
    g.add(tick);
  }

  const lampGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20);
  lampGeo.rotateX(Math.PI / 2);
  const lamp = new THREE.Mesh(lampGeo, rig.obsidianMat);
  lamp.add(rig.bodyEdges(lampGeo));
  lamp.position.set(0, 1.05, 0.55);
  g.add(lamp);

  const arm = new THREE.Group();
  arm.position.set(0, PIVOT_Y, 1.25);
  const armGeo = new THREE.BoxGeometry(0.07, ARM, 0.07);
  armGeo.translate(0, ARM / 2, 0);
  const rod = new THREE.Mesh(armGeo, rig.tintMat(SURFACE_GLOW));
  arm.add(rod);
  const weightGeo = new THREE.BoxGeometry(0.34, 0.4, 0.2);
  const weight = new THREE.Mesh(weightGeo, rig.obsidianMat);
  weight.add(rig.bodyEdges(weightGeo));
  weight.position.y = 2.0;
  arm.add(weight);
  const hubGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.14, 18);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rig.obsidianMat);
  hub.add(rig.bodyEdges(hubGeo));
  arm.add(hub);
  g.add(arm);
  const pads = new THREE.Group();
  pads.visible = false;
  const beats = [];
  const padGeo = new THREE.BoxGeometry(0.42, 0.42, 0.14);
  for (const side of [-1, 1]) {
    for (let col = 0; col < 3; col++) {
      for (let row = 0; row < 4; row++) {
        const m = new THREE.Mesh(padGeo, rig.obsidianMat);
        m.add(rig.barEdges(padGeo));
        m.position.set(side * (1.95 + col * 0.55), -0.95 + row * 0.62, 0);
        pads.add(m);
        beats.push({ m, step: col + row * 3 });
      }
    }
  }
  g.add(pads);
  rig.metro = { arm, lamp, pads, beats };
}

export const parts = [{ name: "Metronome", group: "metroGroup", build: buildMetronome }];

export const entries = {
  METRONOME: {
    category: "music",
    summary: "A pyramid metronome. The arm swings once per two beats, ticking on each side, and the lamp flashes on every beat. With audio loaded, louder passages swing the arm wider.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.metroGroup.visible = true;
      const bpm = Math.min(200, Math.max(40, Number(params.bpm) || 96));
      const beatNo = t * (bpm / 60);
      const gain = energyAt ? 0.8 + 0.4 * energyAt(time) : 1;
      rig.metro.arm.rotation.z = SWING * gain * Math.sin(Math.PI * beatNo);
      rig.metro.pads.visible = rig.wide;
      for (const { m, step } of rig.metro.beats) {
        m.material = (((step + Math.floor(beatNo)) % 5) + 5) % 5 < 2 ? rig.tintMat(1) : rig.obsidianMat;
      }
      rig.metro.lamp.material = beatNo % 1 < 0.3 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
    },
  },
};
