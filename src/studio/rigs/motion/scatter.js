import * as THREE from "three";
import { easeOutCubic } from "../easing.js";

function buildShatterScatter(rig) {
  rig.scatterGroup.visible = false;
  rig.scatterShards = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    ).normalize();

    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.25, 0),
      i % 4 === 0 ? rig.glowMat : rig.obsidianMat,
    );
    rig.scatterGroup.add(mesh);
    rig.scatterShards.push({ mesh, dir, rotSpeed: 0.8 + (i % 5) * 0.3 });
  }
}

export const parts = [
  { name: "ShatterScatter", group: "scatterGroup", build: buildShatterScatter },
];

export const entries = {
  SHATTER_SCATTER: {
    category: "motion",
    summary: "Sixteen shards burst outward from the center and tumble.",
    params: [],
    update(rig, { u, local }) {
      rig.scatterGroup.visible = true;
      const burst = easeOutCubic(u);
      const dist = THREE.MathUtils.lerp(0.2, 3.4, burst);
      rig.scatterShards.forEach(({ mesh, dir, rotSpeed }) => {
        mesh.position.copy(dir).multiplyScalar(dist);
        // 30fps-equivalent of the old per-frame increment, now time-based.
        mesh.rotation.x = local * 1.2 * rotSpeed;
        mesh.rotation.y = local * 1.2 * rotSpeed;
      });
    },
  },
};
