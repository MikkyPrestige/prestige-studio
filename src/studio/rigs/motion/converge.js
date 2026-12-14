import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { SOLID_LIT } from "../../stage-constants.js";

const SQUASH_Y = 0.6;
const CENTRE_Y = 0.5;

function buildGravityConverge(rig) {
  rig.convergeGroup.visible = false;
  rig.shards = [];
  const shardCount = 28;
  for (let i = 0; i < shardCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / shardCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    ).normalize();

    const geo = new THREE.TetrahedronGeometry(0.26, 0);
    const mesh = new THREE.Mesh(geo, i % 3 === 0 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat);
    mesh.add(rig.fatEdges(geo));
    rig.convergeGroup.add(mesh);
    rig.shards.push({ mesh, dir, phase: i * 0.4 });
  }

  // The core the shards fall into. It grows as they arrive, so the end of the
  // cue is a bright point and not an empty middle.
  rig.convergeCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), rig.tintMat(SOLID_LIT));
  rig.convergeGroup.add(rig.convergeCore);
}

export const parts = [
  { name: "GravityConverge", group: "convergeGroup", build: buildGravityConverge },
];

export const entries = {
  GRAVITY_CONVERGE: {
    category: "motion",
    summary: "Twenty-eight tetrahedron shards are pulled inward into a glowing core.",
    params: [],
    update(rig, { u, t }) {
      rig.convergeGroup.visible = true;
      const convU = easeInOutCubic(u);
      const dist = THREE.MathUtils.lerp(3.3, 0.65, convU);
      rig.convergeCore.scale.setScalar(0.05 + convU * 0.95);
      rig.convergeCore.rotation.y = t * 0.9;
      rig.convergeCore.position.y = CENTRE_Y;
      rig.shards.forEach((s) => {
        // squashed and lifted so the fall-in never reaches the caption area at the bottom
        s.mesh.position.copy(s.dir).multiplyScalar(dist);
        s.mesh.position.y = s.mesh.position.y * SQUASH_Y + CENTRE_Y;
        s.mesh.rotation.x = t * 1.4 + s.phase;
        s.mesh.rotation.y = t * 1.1 + s.phase;
      });
    },
  },
};
