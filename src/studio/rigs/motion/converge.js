import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";

function buildGravityConverge(rig) {
  rig.convergeGroup.visible = false;
  rig.shards = [];
  const shardCount = 14;
  for (let i = 0; i < shardCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / shardCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    ).normalize();

    const mesh = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.28, 0),
      i % 3 === 0 ? rig.glowMat : rig.obsidianMat,
    );
    rig.convergeGroup.add(mesh);
    rig.shards.push({ mesh, dir, phase: i * 0.4 });
  }
}

export const parts = [
  { name: "GravityConverge", group: "convergeGroup", build: buildGravityConverge },
];

export const entries = {
  GRAVITY_CONVERGE: {
    category: "motion",
    summary: "Fourteen tetrahedron shards are pulled inward to a tight core.",
    params: [],
    update(rig, { u, t }) {
      rig.convergeGroup.visible = true;
      const convU = easeInOutCubic(u);
      const dist = THREE.MathUtils.lerp(4.2, 0.65, convU);
      rig.shards.forEach((s) => {
        s.mesh.position.copy(s.dir).multiplyScalar(dist);
        s.mesh.rotation.x = t * 1.4 + s.phase;
        s.mesh.rotation.y = t * 1.1 + s.phase;
      });
    },
  },
};
