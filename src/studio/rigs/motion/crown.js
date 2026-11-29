import * as THREE from "three";
import { easeOutCubic } from "../easing.js";

function buildCrownHalo(rig) {
  rig.crownGroup.visible = false;
  const haloGeo = new THREE.TorusGeometry(1.45, 0.035, 14, 72);
  rig.crownHalo = new THREE.Mesh(haloGeo, rig.glowMat);
  rig.crownHalo.rotation.x = Math.PI / 2.3;
  rig.crownGroup.add(rig.crownHalo);

  rig.crownSpikes = [];
  const count = 8;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const spikeGeo = new THREE.ConeGeometry(0.22, 1.15, 4);
    const spike = new THREE.Mesh(spikeGeo, rig.obsidianMat);
    spike.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(spikeGeo), rig.wireMat),
    );
    spike.position.set(Math.cos(angle) * 1.15, 0.3, Math.sin(angle) * 1.15);
    spike.lookAt(0, 1.4, 0);
    rig.crownGroup.add(spike);
    rig.crownSpikes.push(spike);
  }
}

export const parts = [
  { name: "CrownHalo", group: "crownGroup", build: buildCrownHalo },
];

export const entries = {
  CROWN_HALO: {
    category: "motion",
    summary: "Spiked crown and halo lift into frame while rotating.",
    params: [],
    update(rig, { u, t }) {
      rig.crownGroup.visible = true;
      const lift = easeOutCubic(u);
      rig.crownGroup.position.y = THREE.MathUtils.lerp(-1.2, 0.25, lift);
      rig.crownGroup.rotation.y = t * 0.6;
      rig.crownHalo.scale.setScalar(0.6 + lift * 0.45);
    },
  },
};
