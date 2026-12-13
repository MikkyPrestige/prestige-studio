import * as THREE from "three";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.82;

// A ring of bars pointing outward, like an equaliser bent around a circle.
const BARS = 48;
const INNER = 0.85;

function buildRadialEqHalo(rig) {
  rig.haloEqGroup.visible = false;
  rig.haloEqGroup.scale.setScalar(FIT);
  const spin = new THREE.Group();
  const bars = [];
  const geo = new THREE.BoxGeometry(0.09, 1, 0.14);
  geo.translate(0, 0.5, 0); // base at the origin, so scale.y grows outward
  for (let i = 0; i < BARS; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / BARS) * Math.PI * 2;
    const bar = new THREE.Mesh(geo, i % 6 === 0 ? rig.tintMat(LIT_GLOW) : rig.obsidianMat);
    bar.add(rig.barEdges(geo));
    bar.position.y = INNER;
    arm.add(bar);
    spin.add(arm);
    bars.push(bar);
  }
  const coreGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 40);
  coreGeo.rotateX(Math.PI / 2);
  const core = new THREE.Mesh(coreGeo, rig.tintMat(SURFACE_GLOW));
  const inner = rig.fatEdges(new THREE.RingGeometry(INNER - 0.08, INNER - 0.06, 64), { width: 2 });
  rig.haloEqGroup.add(spin, core, inner);
  rig.haloEq = { spin, bars, core };
}

export const parts = [{ name: "RadialEqHalo", group: "haloEqGroup", build: buildRadialEqHalo }];

export const entries = {
  RADIAL_EQ_HALO: {
    category: "music",
    summary: "Forty-eight bars around a ring, mirrored left and right, that grow outward with the loudness while the whole halo turns slowly. Without audio they run a synthetic wave.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.haloEqGroup.visible = true;
      const { spin, bars, core } = rig.haloEq;
      spin.rotation.z = t * 0.18;
      const half = BARS / 2;
      bars.forEach((bar, i) => {
        const k = Math.min(i, BARS - i); // mirrored: 0..24
        const sway = 0.5 + 0.5 * Math.abs(Math.sin(time * 3.1 + k * 0.7));
        const v = energyAt
          ? Math.min(1, energyAt(time - (k / half) * 0.12) * 1.1 * (0.45 + 0.55 * sway))
          : Math.abs(Math.sin(t * 2.4 + k * 0.5)) * (0.5 + 0.5 * sway);
        bar.scale.y = 0.12 + v * 0.9;
      });
      core.scale.setScalar(0.8 + (energyAt ? energyAt(time) : Math.abs(Math.sin(t * 2.4))) * 0.45);
    },
  },
};
