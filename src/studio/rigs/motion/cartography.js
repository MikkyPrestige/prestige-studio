import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";

function buildCartography(rig) {
  rig.cartographyGroup.visible = false;
  const grid = new THREE.GridHelper(
    10,
    14,
    rig.accentColor.getHex(),
    0x1d202e,
  );
  grid.position.y = -1.5;
  rig.cartographyGroup.add(grid);

  const points = [
    new THREE.Vector3(-2.2, -1.45, 1.8),
    new THREE.Vector3(-0.9, -1.45, 0.3),
    new THREE.Vector3(0.5, -1.45, -0.7),
    new THREE.Vector3(1.9, -1.45, -1.9),
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  rig.routeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 64, 0.035, 8, false),
    rig.glowMat,
  );
  rig.cartographyGroup.add(rig.routeMesh);
}

export const parts = [
  { name: "Cartography", group: "cartographyGroup", build: buildCartography },
];

export const entries = {
  CARTOGRAPHY_TRACE: {
    category: "motion",
    summary: "Grid floor with a glowing route that traces forward while the camera drifts.",
    params: [],
    camera({ u }) {
      const eased = easeInOutCubic(u);
      return {
        pos: [
          THREE.MathUtils.lerp(-1.4, 1.4, eased),
          1.9,
          THREE.MathUtils.lerp(9.0, 7.2, eased),
        ],
        look: [0, -0.7, -0.4],
      };
    },
    update(rig, { u }) {
      rig.cartographyGroup.visible = true;
      const eased = easeInOutCubic(u);
      rig.routeMesh.scale.set(1, 1, 0.2 + eased * 0.8);
    },
  },
};
