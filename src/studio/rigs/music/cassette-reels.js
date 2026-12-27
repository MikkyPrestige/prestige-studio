import * as THREE from "three";
import { SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.92;
// wide video: [vertical, wide] widths of the shell, label and tape, and how far out the reels sit
const SHELL = [3.4, 5.4];
const LABEL = [2.9, 4.9];
const TAPE = [2.3, 4.0];
const REEL_X = [0.8, 1.55];

// A cassette with both reels turning. The tape moves from the left reel to the right over the cue.
function face(geo) {
  geo.rotateX(Math.PI / 2);
  return geo;
}

function buildCassetteReels(rig) {
  rig.cassetteGroup.visible = false;
  rig.cassetteGroup.scale.setScalar(FIT);
  const bodyGeo = new THREE.BoxGeometry(SHELL[0], 2.2, 0.3);
  const body = new THREE.Mesh(bodyGeo, rig.obsidianMat);
  body.add(rig.bodyEdges(bodyGeo));

  const labelGeo = new THREE.BoxGeometry(LABEL[0], 0.5, 0.06);
  const label = new THREE.Mesh(labelGeo, rig.tintMat(SURFACE_GLOW));
  label.position.set(0, 0.7, 0.17);

  const reels = [-REEL_X[0], REEL_X[0]].map((x) => {
    const g = new THREE.Group();
    g.position.set(x, -0.15, 0.2);
    const spoolGeo = face(new THREE.CylinderGeometry(1, 1, 0.08, 40));
    const spool = new THREE.Mesh(spoolGeo, rig.obsidianMat);
    spool.add(rig.bodyEdges(spoolGeo));
    const hub = new THREE.Group(); // spokes turn; the spool does not need to
    const hubRing = rig.fatEdges(new THREE.RingGeometry(0.2, 0.22, 32), { width: 2 });
    hubRing.position.z = 0.06;
    hub.add(hubRing);
    for (let i = 0; i < 6; i++) {
      const spokeGeo = new THREE.BoxGeometry(0.07, 0.16, 0.06);
      const spoke = new THREE.Mesh(spokeGeo, rig.glowMat);
      const a = (i / 6) * Math.PI * 2;
      spoke.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.06);
      spoke.rotation.z = a - Math.PI / 2;
      hub.add(spoke);
    }
    g.add(spool, hub);
    return { g, spool, hub };
  });

  const tapeGeo = new THREE.BoxGeometry(TAPE[0], 0.04, 0.05);
  const tape = new THREE.Mesh(tapeGeo, rig.glowMat);
  tape.position.set(0, -0.98, 0.2);

  rig.cassetteGroup.add(body, label, tape, ...reels.map((r) => r.g));
  rig.cassette = { reels, body, label, tape };
}

export const parts = [{ name: "CassetteReels", group: "cassetteGroup", build: buildCassetteReels }];

export const entries = {
  CASSETTE_REELS: {
    category: "music",
    summary: "A cassette with turning reels. The tape winds from the left reel to the right over the length of the cue, so the left spool shrinks and the right one grows.",
    params: [],
    update(rig, { u, t, time, energyAt }) {
      rig.cassetteGroup.visible = true;
      const wind = Math.min(1, Math.max(0, u));
      const { reels, body, label, tape } = rig.cassette;
      const [left, right] = reels;
      const w = rig.wide ? 1 : 0;
      body.scale.x = SHELL[w] / SHELL[0];
      label.scale.x = LABEL[w] / LABEL[0];
      tape.scale.x = TAPE[w] / TAPE[0];
      left.g.position.x = -REEL_X[w];
      right.g.position.x = REEL_X[w];
      left.spool.scale.set(0.82 - wind * 0.4, 0.82 - wind * 0.4, 1);
      right.spool.scale.set(0.42 + wind * 0.4, 0.42 + wind * 0.4, 1);
      // the hubs turn faster as their spool gets smaller, like real tape
      const kick = energyAt ? energyAt(time) * 0.3 : 0;
      left.hub.rotation.z = -(t * 3.2 * (1.4 - wind * 0.5)) - kick;
      right.hub.rotation.z = -(t * 3.2 * (0.9 + wind * 0.5)) - kick;
    },
  },
};
