import * as THREE from "three";
import { SURFACE_GLOW } from "../../stage-constants.js";

// A speaker seen from the front: the cone pushes toward the camera on each hit
// and rings spread out from it.
const WAVES = 3;

function disc(geo) {
  geo.rotateX(Math.PI / 2);
  return geo;
}

function buildSpeaker(rig) {
  const speaker = new THREE.Group();
  const frameGeo = disc(new THREE.CylinderGeometry(1.4, 1.4, 0.2, 64));
  const frame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  frame.add(rig.bodyEdges(frameGeo));
  frame.position.z = -0.1;

  // bolts around the frame
  const boltGeo = new THREE.BoxGeometry(0.14, 0.14, 0.12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bolt = new THREE.Mesh(boltGeo, rig.glowMat);
    bolt.position.set(Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0.02);
    speaker.add(bolt);
  }

  // surround and cone: stacked rings, each pushed further out than the one outside it
  const cone = new THREE.Group();
  const rings = [];
  [1.05, 0.8, 0.55].forEach((r, i) => {
    const geo = disc(new THREE.CylinderGeometry(r, r, 0.1, 56));
    const m = new THREE.Mesh(geo, rig.obsidianMat);
    m.add(rig.bodyEdges(geo));
    m.position.z = 0.1 + i * 0.1;
    cone.add(m);
    rings.push({ m, base: 0.1 + i * 0.1, depth: 0.12 + i * 0.1 });
  });
  const capGeo = new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  capGeo.rotateX(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, rig.tintMat(SURFACE_GLOW));
  cap.position.z = 0.3;
  cone.add(cap);

  const waves = [];
  for (let i = 0; i < WAVES; i++) {
    const w = rig.fatEdges(new THREE.RingGeometry(0.99, 1, 64), { width: 2 });
    waves.push(w);
    speaker.add(w);
  }
  speaker.add(frame, cone);
  return { speaker, rings, cap, waves };
}

const PAIR_X = 1.75; // wide video: two speakers this far either side of the middle

function buildSubwooferCone(rig) {
  rig.subGroup.visible = false;
  const first = buildSpeaker(rig);
  const second = buildSpeaker(rig);
  second.speaker.visible = false;
  rig.subGroup.add(first.speaker, second.speaker);
  rig.sub = { rings: first.rings, cap: first.cap, waves: first.waves, first, second };
}

export const parts = [{ name: "SubwooferCone", group: "subGroup", build: buildSubwooferCone }];

export const entries = {
  SUBWOOFER_CONE: {
    category: "music",
    summary: "A speaker cone that pushes toward the camera on every hit, with rings spreading out from it. Hits follow the loudness of the audio; without audio they land on a steady beat.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.subGroup.visible = true;
      const { first, second } = rig.sub;
      second.speaker.visible = rig.wide;
      first.speaker.position.x = rig.wide ? -PAIR_X : 0;
      second.speaker.position.x = PAIR_X;
      // a steady kick at about 100 bpm when there is no audio
      const kick = energyAt ? energyAt(time) : Math.pow(Math.max(0, Math.sin(t * 5.2)), 4);
      for (const { rings, cap, waves } of [first, second]) {
        rings.forEach(({ m, base, depth }) => {
          m.position.z = base + kick * depth;
        });
        cap.position.z = 0.3 + kick * 0.5;
        cap.scale.setScalar(1 + kick * 0.15);
        waves.forEach((w, i) => {
          const p = (t * 0.55 + i / WAVES) % 1;
          w.scale.setScalar(1.3 + p * 0.28); // stays inside the frame width
          w.position.z = 0.02;
        });
      }
    },
  },
};
