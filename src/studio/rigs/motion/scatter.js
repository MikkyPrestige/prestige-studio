import * as THREE from "three";
import { easeOutCubic } from "../easing.js";
import { SOLID_LIT } from "../../stage-constants.js";

const SQUASH_Y = 0.6;
const CENTRE_Y = 0.5;

function buildShatterScatter(rig) {
  rig.scatterGroup.visible = false;
  rig.scatterShards = [];
  const count = 30;
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    ).normalize();

    const geo = new THREE.OctahedronGeometry(0.25, 0);
    const mesh = new THREE.Mesh(geo, i % 4 === 0 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat);
    mesh.add(rig.fatEdges(geo));
    rig.scatterGroup.add(mesh);
    // reach: shards fly different distances, so the burst has depth
    rig.scatterShards.push({ mesh, dir, rotSpeed: 0.8 + (i % 5) * 0.3, reach: 0.55 + (i % 4) * 0.15 });
  }
}

export const parts = [
  { name: "ShatterScatter", group: "scatterGroup", build: buildShatterScatter },
];

export const entries = {
  SHATTER_SCATTER: {
    category: "motion",
    summary: "Thirty shards burst outward from the center and tumble.",
    params: [],
    update(rig, { u, local }) {
      rig.scatterGroup.visible = true;
      const burst = easeOutCubic(u);
      const dist = THREE.MathUtils.lerp(0.2, 3.4, burst);
      rig.scatterShards.forEach(({ mesh, dir, rotSpeed, reach }) => {
        mesh.position.copy(dir).multiplyScalar(dist * reach);
        // squashed and lifted so the burst never reaches the caption area at the bottom
        mesh.position.y = mesh.position.y * SQUASH_Y + CENTRE_Y;
        // 30fps-equivalent of the old per-frame increment, now time-based.
        mesh.rotation.x = local * 1.2 * rotSpeed;
        mesh.rotation.y = local * 1.2 * rotSpeed;
      });
    },
  },
};
