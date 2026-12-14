import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { SOLID_LIT } from "../../stage-constants.js";

function buildHelixSpiral(rig) {
  rig.helixGroup.visible = false;
  rig.helixNodes = [];
  const total = 40;
  for (let i = 0; i < total; i++) {
    const strand = i % 2 === 0 ? 1 : -1;
    const geo = new THREE.OctahedronGeometry(0.2, 0);
    const mesh = new THREE.Mesh(geo, i % 4 === 0 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat);
    mesh.add(rig.fatEdges(geo));
    rig.helixGroup.add(mesh);
    rig.helixNodes.push({ mesh, i, strand });
  }
}

export const parts = [
  { name: "HelixSpiral", group: "helixGroup", build: buildHelixSpiral },
];

export const entries = {
  HELIX_SPIRAL: {
    category: "motion",
    summary: "Double-helix of octahedra spiralling upward.",
    params: [],
    update(rig, { u, t }) {
      rig.helixGroup.visible = true;
      const rise = easeInOutCubic(u);
      rig.helixNodes.forEach(({ mesh, i, strand }) => {
        const angle = i * 0.3 + t * 1.4;
        const r = 0.95;
        mesh.position.set(
          Math.cos(angle) * r * strand,
          THREE.MathUtils.lerp(-1.55, 2.35, (i / rig.helixNodes.length + rise * 0.35) % 1),
          Math.sin(angle) * r * strand,
        );
        mesh.rotation.y = t * 1.5 + i;
      });
    },
  },
};
