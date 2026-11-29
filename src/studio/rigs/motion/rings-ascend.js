import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";

function buildRingsAscend(rig) {
  rig.ringsAscendGroup.visible = false;
  rig.ascendRings = [];
  for (let i = 0; i < 6; i++) {
    const radius = 0.65 + i * 0.22;
    const geo = new THREE.TorusGeometry(radius, 0.024, 12, 64);
    const ring = new THREE.Mesh(
      geo,
      i % 2 === 0 ? rig.glowMat : rig.wireMat,
    );
    ring.rotation.x = Math.PI / 2.2;
    rig.ringsAscendGroup.add(ring);
    rig.ascendRings.push({ ring, index: i });
  }
}

export const parts = [
  { name: "RingsAscend", group: "ringsAscendGroup", build: buildRingsAscend },
];

export const entries = {
  RINGS_ASCEND: {
    category: "motion",
    summary: "Six concentric rings rise into a stacked formation.",
    params: [],
    update(rig, { u, t }) {
      rig.ringsAscendGroup.visible = true;
      const lift = easeInOutCubic(u);
      rig.ascendRings.forEach(({ ring, index }) => {
        ring.position.y = THREE.MathUtils.lerp(-2.0, -0.9 + index * 0.45, lift);
        ring.rotation.z = t * (0.4 + index * 0.1);
      });
    },
  },
};
