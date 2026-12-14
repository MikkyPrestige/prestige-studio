import * as THREE from "three";
import { NODE_SHAPES, createNodeGeometry } from "../shapes.js";
import { easeInOutCubic, easeOutCubic } from "../easing.js";
import { tintScale } from "../../stage-constants.js";

function buildNodes(rig) {
  rig.nodesGroup.visible = false;
  rig.nodeItems = [];
  rig.currentNodeShape = "octahedron";

  const positions = [
    new THREE.Vector3(-1.25, 0.65, 0),
    new THREE.Vector3(0, 1.3, 0.35),
    new THREE.Vector3(1.25, 0.65, 0),
    new THREE.Vector3(-0.8, -0.75, 0.25),
    new THREE.Vector3(0.8, -0.75, 0.25),
  ];

  positions.forEach((pos) => {
    const geo = createNodeGeometry("octahedron", 0.48);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x161824,
      emissive: rig.accentColor.clone(),
      emissiveIntensity: 0.15,
      metalness: 0.85,
      roughness: 0.22,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    rig.nodesGroup.add(mesh);
    rig.nodeItems.push({ mesh, mat, basePos: pos.clone() });
  });
}

function buildSignalArcs(rig) {
  rig.signalGroup.visible = false;
  rig.signalPulseMat = new THREE.MeshBasicMaterial({
    color: rig.accentColor.clone().multiplyScalar(3.0),
  });

  const arcPairs = [
    [new THREE.Vector3(-1.25, 0.65, 0), new THREE.Vector3(0, 1.3, 0.35)],
    [new THREE.Vector3(0, 1.3, 0.35), new THREE.Vector3(1.25, 0.65, 0)],
    [new THREE.Vector3(-1.25, 0.65, 0), new THREE.Vector3(-0.8, -0.75, 0.25)],
    [new THREE.Vector3(1.25, 0.65, 0), new THREE.Vector3(0.8, -0.75, 0.25)],
  ];

  rig.arcs = arcPairs.map(([start, end]) => {
    const mid = start
      .clone()
      .lerp(end, 0.5)
      .add(new THREE.Vector3(0, 0.8, 0.3));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
      rig.wireMat,
    );
    rig.signalGroup.add(line);

    const pulse = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 12),
      rig.signalPulseMat,
    );
    rig.signalGroup.add(pulse);
    return { curve, pulse };
  });
}

function syncNodeShape(rig, shape) {
  if (rig.currentNodeShape === shape) return;
  rig.nodeItems.forEach((item) => {
    item.mesh.geometry.dispose();
    item.mesh.geometry = createNodeGeometry(shape, 0.48);
  });
  rig.currentNodeShape = shape;
}

export const parts = [
  { name: "Nodes", group: "nodesGroup", build: buildNodes },
  { name: "SignalArcs", group: "signalGroup", build: buildSignalArcs },
];

export const entries = {
  NODE_IGNITE: {
    category: "motion",
    summary: "Five nodes ignite one emissive burst at a time.",
    keys: ["shape"],
    params: [
      `shape: ${NODE_SHAPES.join(" | ")} (default ${NODE_SHAPES[0]})`,
      "intensity: also scales node emission (default 1)",
    ],
    update(rig, { u, t, params }) {
      syncNodeShape(rig, params.shape || "octahedron");
      rig.nodesGroup.visible = true;
      const intensityBoost = Number(params.intensity) || 1.0;
      const ign = easeOutCubic(u);
      rig.nodeItems.forEach((item, idx) => {
        item.mesh.rotation.y = t * 1.1 + idx;
        item.mesh.rotation.x = t * 0.6;
        item.mesh.scale.setScalar(0.4 + ign * 0.65);
        // 1.6, not 2.2: at full strength a light accent such as gold burns out to cream-white
        item.mat.emissiveIntensity = (0.2 + ign * 1.6) * tintScale(rig.accentColor) * intensityBoost;
      });
    },
  },

  SIGNAL_ARC: {
    category: "motion",
    summary: "Pulses travel along curved arcs between the five nodes.",
    keys: ["shape"],
    params: [`shape: ${NODE_SHAPES.join(" | ")} (default ${NODE_SHAPES[0]})`],
    update(rig, { u, t, params }) {
      syncNodeShape(rig, params.shape || "octahedron");
      rig.nodesGroup.visible = true;
      rig.signalGroup.visible = true;
      rig.nodeItems.forEach((item, idx) => {
        item.mesh.rotation.x = 0;
        item.mesh.rotation.y = t * 0.9 + idx;
        item.mesh.scale.setScalar(1);
        item.mat.emissiveIntensity = 1.4;
      });
      rig.arcs.forEach((arc, idx) => {
        const tArc = (u * 1.3 + idx * 0.22) % 1;
        arc.pulse.position.copy(arc.curve.getPointAt(tArc));
      });
    },
  },

  CAMERA_ORBIT_PUSH: {
    category: "motion",
    summary: "Node network seen through a camera that orbits and pushes in.",
    params: [],
    camera({ u }) {
      const pushU = easeInOutCubic(u);
      const angle = THREE.MathUtils.lerp(-0.65, 0.65, pushU);
      const radius = THREE.MathUtils.lerp(9.2, 6.4, pushU);
      return {
        pos: [
          Math.sin(angle) * radius,
          THREE.MathUtils.lerp(1.4, 0.6, pushU),
          Math.cos(angle) * radius,
        ],
        look: [0, 0.1, 0],
      };
    },
    update(rig, { u, t }) {
      rig.nodesGroup.visible = true;
      rig.signalGroup.visible = true;
      rig.nodeItems.forEach((item, idx) => {
        item.mesh.rotation.x = 0;
        item.mesh.rotation.y = t * 0.8 + idx;
        item.mesh.scale.setScalar(1);
        item.mat.emissiveIntensity = 1.5;
      });
      rig.arcs.forEach((arc, idx) => {
        const tArc = (u * 1.2 + idx * 0.25) % 1;
        arc.pulse.position.copy(arc.curve.getPointAt(tArc));
      });
    },
  },
};
