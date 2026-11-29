import * as THREE from "three";
import { easeOutCubic } from "../easing.js";

function buildPrismSplit(rig) {
  rig.prismGroup.visible = false;
  rig.prismPieces = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const geo = new THREE.BoxGeometry(0.55, 0.85, 0.35);
    const mesh = new THREE.Mesh(geo, rig.obsidianMat);
    mesh.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(geo), rig.wireMat),
    );
    rig.prismGroup.add(mesh);
    rig.prismPieces.push({ mesh, angle });
  }
}

export const parts = [
  { name: "PrismSplit", group: "prismGroup", build: buildPrismSplit },
];

export const entries = {
  PRISM_SPLIT: {
    category: "motion",
    summary: "Six prism blocks fan out from the center into a rotating ring.",
    params: [],
    update(rig, { u, t }) {
      rig.prismGroup.visible = true;
      const splitU = easeOutCubic(u);
      const radius = THREE.MathUtils.lerp(0.15, 1.45, splitU);
      rig.prismPieces.forEach((p, idx) => {
        const a = p.angle + t * 0.55;
        p.mesh.position.set(
          Math.cos(a) * radius,
          Math.sin(a) * radius,
          Math.sin(t + idx) * 0.25,
        );
        p.mesh.rotation.z = a + Math.PI / 2;
        p.mesh.rotation.y = t * 0.8 + idx;
      });
    },
  },
};
