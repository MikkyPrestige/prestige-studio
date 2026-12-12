import * as THREE from "three";
import { SURFACE_GLOW } from "../../stage-constants.js";
import { easeInOutCubic } from "../easing.js";

// A record on a turntable. params.style "vinyl" (default) shows grooves and a
// tonearm; "disc" shows a CD: a clear hub ring, a mirror band and a shine.
const RADIUS = 1.5;

function flat(geo) {
  geo.rotateX(Math.PI / 2); // axis toward the camera
  return geo;
}

function ring(rig, group, inner, outer, z, muted = false) {
  const geo = new THREE.RingGeometry(inner, outer, 64);
  const line = rig.fatEdges(geo, { width: 2, muted });
  line.position.z = z;
  group.add(line);
  return line;
}

function buildVinylRecord(rig) {
  rig.vinylGroup.visible = false;
  const spin = new THREE.Group();

  const bodyGeo = flat(new THREE.CylinderGeometry(RADIUS, RADIUS, 0.1, 72));
  const body = new THREE.Mesh(bodyGeo, rig.obsidianMat);
  body.add(rig.bodyEdges(bodyGeo));
  spin.add(body);

  // vinyl: grooves, solid label, a notch so the spin reads
  const vinyl = new THREE.Group();
  [1.36, 1.2, 1.04, 0.88].forEach((r, i) => ring(rig, vinyl, r - 0.02, r, 0.06, i % 2 === 1));
  const labelGeo = flat(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 48));
  const label = new THREE.Mesh(labelGeo, rig.tintMat(SURFACE_GLOW));
  vinyl.add(label);
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.16), rig.obsidianMat);
  notch.position.set(0, 0.3, 0.05);
  vinyl.add(notch);

  // disc: hub rings, mirror band and shine wedges
  const disc = new THREE.Group();
  ring(rig, disc, 0.28, 0.5, 0.06);
  ring(rig, disc, 0.62, 0.64, 0.06);
  ring(rig, disc, 1.12, 1.36, 0.06);
  [0.6, 3.2].forEach((a) => {
    const wedgeGeo = new THREE.RingGeometry(0.7, 1.08, 24, 1, a, 0.55);
    const wedge = new THREE.Mesh(wedgeGeo, rig.glowMat);
    wedge.position.z = 0.056;
    disc.add(wedge);
  });
  const spindleGeo = flat(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 16));
  const spindle = new THREE.Mesh(spindleGeo, rig.glowMat);

  spin.add(vinyl, disc, spindle);

  // tonearm (vinyl only)
  const arm = new THREE.Group();
  arm.position.set(1.1, 1.75, 0.2);
  const rodGeo = new THREE.BoxGeometry(0.09, 2.3, 0.09);
  const rod = new THREE.Mesh(rodGeo, rig.obsidianMat);
  rod.position.y = -1.15;
  rod.add(rig.barEdges(rodGeo));
  const headGeo = new THREE.BoxGeometry(0.26, 0.34, 0.12);
  const head = new THREE.Mesh(headGeo, rig.glowMat);
  head.position.y = -2.3;
  const pivotGeo = flat(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 20));
  const pivot = new THREE.Mesh(pivotGeo, rig.obsidianMat);
  pivot.add(rig.bodyEdges(pivotGeo));
  arm.add(rod, head, pivot);

  rig.vinylGroup.add(spin, arm);
  rig.vinyl = { spin, vinyl, disc, arm };
}

export const parts = [{ name: "VinylRecord", group: "vinylGroup", build: buildVinylRecord }];

export const entries = {
  VINYL_RECORD: {
    category: "music",
    summary: "A record spinning on a turntable. The vinyl look has grooves and a tonearm that settles on the record; the disc look is a CD with a mirror band. The spin kicks with the audio.",
    params: ['style: "vinyl" (default) or "disc"'],
    keys: ["style"],
    update(rig, { u, t, time, energyAt, params }) {
      rig.vinylGroup.visible = true;
      const { spin, vinyl, disc, arm } = rig.vinyl;
      const isDisc = params.style === "disc";
      vinyl.visible = !isDisc;
      disc.visible = isDisc;
      arm.visible = !isDisc;
      const kick = energyAt ? energyAt(time) : 0;
      spin.rotation.z = -(t * 1.9 + kick * 0.35);
      // the arm settles onto the record over the first 30% of the cue and rides the groove
      const drop = easeInOutCubic(Math.min(1, u / 0.3));
      arm.rotation.z = 0.12 - drop * 0.24 + Math.sin(t * 1.9) * 0.004;
    },
  },
};
