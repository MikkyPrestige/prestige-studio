import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";

function buildDataMatrix(rig) {
  rig.matrixGroup.visible = false;
  rig.matrixCells = [];
  rig.matrixCellMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f2e,
    emissive: rig.accentColor.clone(),
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.22,
  });

  const cellGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  const cellEdgesGeo = new THREE.EdgesGeometry(cellGeo);
  const step = 0.68;
  let idx = 0;

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const cellGroup = new THREE.Group();
        const mesh = new THREE.Mesh(cellGeo, rig.matrixCellMat);
        const edges = new THREE.LineSegments(cellEdgesGeo, rig.wireMat);
        cellGroup.add(mesh, edges);
        cellGroup.position.set(x * step, y * step, z * step);
        rig.matrixGroup.add(cellGroup);
        rig.matrixCells.push({ cellGroup, idx: idx++ });
      }
    }
  }
}

export const parts = [
  { name: "DataMatrix", group: "matrixGroup", build: buildDataMatrix },
];

export const entries = {
  DATA_MATRIX: {
    category: "motion",
    summary: "3x3x3 cube of cells with a pulse wave running through it.",
    params: [],
    update(rig, { u, t }) {
      rig.matrixGroup.visible = true;
      rig.matrixGroup.rotation.y = t * 0.7 + easeInOutCubic(u) * 1.2;
      rig.matrixGroup.rotation.x = Math.sin(t * 0.5) * 0.35;
      let activePulse = 0.35;
      rig.matrixCells.forEach(({ cellGroup, idx }) => {
        const wave = Math.max(0, Math.sin(t * 4.2 - idx * 0.35));
        cellGroup.scale.setScalar(0.8 + wave * 0.4);
        if (wave > activePulse) activePulse = wave;
      });
      rig.matrixCellMat.emissiveIntensity = 0.25 + activePulse * 1.3;
    },
  },
};
