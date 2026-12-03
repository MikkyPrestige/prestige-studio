import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { OUTPUT_WIDTH, OUTPUT_HEIGHT } from "../../stage-constants.js";
import { easeInOutCubic } from "../easing.js";

function buildCartography(rig) {
  rig.cartographyGroup.visible = false;
  // A 10 x 10 floor with 14 divisions, drawn with thick lines so it still
  // reads when the frame is shown small. The two centre lines use the accent.
  const size = 10;
  const divisions = 14;
  const half = size / 2;
  const step = size / divisions;
  const plain = [];
  for (let i = 0; i <= divisions; i++) {
    if (i === divisions / 2) continue;
    const k = -half + i * step;
    plain.push(k, 0, -half, k, 0, half, -half, 0, k, half, 0, k);
  }
  rig.cartographyGridMat = new LineMaterial({ color: 0x3a4160, linewidth: 2, transparent: true, opacity: 0.8 });
  rig.cartographyGridMat.resolution.set(OUTPUT_WIDTH, OUTPUT_HEIGHT);
  const grid = new LineSegments2(new LineSegmentsGeometry().setPositions(plain), rig.cartographyGridMat);
  const axes = new LineSegments2(
    new LineSegmentsGeometry().setPositions([0, 0, -half, 0, 0, half, -half, 0, 0, half, 0, 0]),
    rig.fatWireMat,
  );
  for (const g of [grid, axes]) {
    g.frustumCulled = false;
    g.position.y = -1.5;
    rig.cartographyGroup.add(g);
  }

  const points = [
    new THREE.Vector3(-2.2, -1.45, 1.8),
    new THREE.Vector3(-0.9, -1.45, 0.3),
    new THREE.Vector3(0.5, -1.45, -0.7),
    new THREE.Vector3(1.9, -1.45, -1.9),
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  rig.routeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 64, 0.06, 8, false),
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
