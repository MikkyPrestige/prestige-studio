import * as THREE from "three";
import { SOLID_LIT, tintScale } from "../../stage-constants.js";

function buildOrbitalAtom(rig) {
  rig.atomGroup.visible = false;
  rig.atomCoreMat = new THREE.MeshBasicMaterial({
    color: rig.accentColor.clone().multiplyScalar(SOLID_LIT * tintScale(rig.accentColor)),
  });
  rig.atomCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 20, 20),
    rig.atomCoreMat,
  );
  rig.atomGroup.add(rig.atomCore);

  rig.atomOrbits = [];
  const tilts = [
    new THREE.Euler(0.6, 0.2, 0),
    new THREE.Euler(-0.6, 0.5, 0.4),
    new THREE.Euler(0.1, -0.7, -0.5),
  ];

  tilts.forEach((euler, idx) => {
    const orbitPivot = new THREE.Group();
    orbitPivot.rotation.copy(euler);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.02, 10, 64),
      rig.wireMat,
    );
    orbitPivot.add(ring);

    const electron = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 12),
      rig.glowMat,
    );
    electron.position.set(1.35, 0, 0);
    orbitPivot.add(electron);

    rig.atomGroup.add(orbitPivot);
    rig.atomOrbits.push({
      orbitPivot,
      speed: 1.8 + idx * 0.5,
      phase: idx * 1.4,
    });
  });
}

export const parts = [
  { name: "OrbitalAtom", group: "atomGroup", build: buildOrbitalAtom },
];

export const entries = {
  ORBITAL_ATOM: {
    category: "motion",
    summary: "Pulsing core with three tilted electron orbits.",
    params: [],
    update(rig, { t }) {
      rig.atomGroup.visible = true;
      rig.atomCore.scale.setScalar(0.85 + Math.sin(t * 4) * 0.15);
      rig.atomOrbits.forEach(({ orbitPivot, speed, phase }) => {
        orbitPivot.rotation.z = t * speed + phase;
      });
    },
  },
};
