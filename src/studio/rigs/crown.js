import * as THREE from "three";

// The crown that stands for ownership in the LSP14 rigs: a base bar with three points. The solid crown is for whoever
// is the owner; the ghost is the same shape as an outline, for an address that is only pending.
const PARTS = [
  { geo: () => new THREE.BoxGeometry(0.3, 0.06, 0.04), at: [0, -0.06, 0] },
  { geo: () => new THREE.ConeGeometry(0.05, 0.14, 3), at: [-0.11, 0.04, 0] },
  { geo: () => new THREE.ConeGeometry(0.05, 0.14, 3), at: [0, 0.04, 0] },
  { geo: () => new THREE.ConeGeometry(0.05, 0.14, 3), at: [0.11, 0.04, 0] },
];

export function buildCrown(material) {
  const g = new THREE.Group();
  for (const p of PARTS) {
    const m = new THREE.Mesh(p.geo(), material);
    m.position.set(...p.at);
    g.add(m);
  }
  return g;
}

export function buildCrownGhost(rig) {
  const g = new THREE.Group();
  for (const p of PARTS) {
    const e = rig.bodyEdges(p.geo());
    e.position.set(...p.at);
    g.add(e);
  }
  return g;
}
