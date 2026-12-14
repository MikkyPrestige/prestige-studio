import * as THREE from "three";
import { SOLID_LIT } from "../../stage-constants.js";

// How far each pendulum swings (radians). Small enough that the bobs stay inside the frame.
const SWING = 0.36;

function buildPendulumSwing(rig) {
  rig.pendulumGroup.visible = false;
  rig.pendulums = [];
  const offsets = [-0.55, 0, 0.55];
  offsets.forEach((x, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.8, 0);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 2.1, 8),
      rig.wireMat,
    );
    rod.position.y = -1.05;

    const bobGeo = new THREE.OctahedronGeometry(0.38, 0);
    const bob = new THREE.Mesh(
      bobGeo,
      idx === 1 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat,
    );
    bob.add(
      rig.bodyEdges(bobGeo),
    );
    bob.position.y = -2.1;

    pivot.add(rod, bob);
    rig.pendulumGroup.add(pivot);
    rig.pendulums.push({ pivot, phase: idx * 0.8 });
  });
}

export const parts = [
  { name: "PendulumSwing", group: "pendulumGroup", build: buildPendulumSwing },
];

export const entries = {
  PENDULUM_SWING: {
    category: "motion",
    summary: "Three pendulums swinging out of phase.",
    params: [],
    update(rig, { t }) {
      rig.pendulumGroup.visible = true;
      rig.pendulums.forEach(({ pivot, phase }) => {
        pivot.rotation.z = Math.sin(t * 2.6 + phase) * SWING;
      });
    },
  },
};
