import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";

function buildChamberScan(rig) {
  rig.scanGroup.visible = false;
  const boxGeo = new THREE.BoxGeometry(2.3, 2.8, 1.4);
  rig.scanGroup.add(rig.fatEdges(boxGeo));

  const coreGeo = new THREE.OctahedronGeometry(0.85, 0);
  rig.scanCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.scanCore.add(rig.fatEdges(coreGeo));
  rig.scanGroup.add(rig.scanCore);

  rig.scanPlaneMat = new THREE.MeshBasicMaterial({
    color: rig.accentColor.clone().multiplyScalar(2.2),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.35,
  });
  rig.scanPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.5),
    rig.scanPlaneMat,
  );
  rig.scanPlane.rotation.x = Math.PI / 2;
  rig.scanGroup.add(rig.scanPlane);
}

export const parts = [
  { name: "ChamberScan", group: "scanGroup", build: buildChamberScan },
];

export const entries = {
  CHAMBER_SCAN: {
    category: "motion",
    summary: "Wireframe chamber around an octahedron with a scan plane sweeping up.",
    params: [],
    update(rig, { u, t }) {
      rig.scanGroup.visible = true;
      const scanU = easeInOutCubic(u);
      rig.scanPlane.position.y = THREE.MathUtils.lerp(-1.4, 1.4, scanU);
      rig.scanCore.rotation.y = t * 0.7;
      rig.scanCore.rotation.x = t * 0.4;
    },
  },
};
