import * as THREE from "three";

// Shapes accepted by params.shape. The first entry is the default; anything
// else falls back to it, which is why the cue-sheet validator checks against
// these lists instead of letting a typo silently render the default.
export const NODE_SHAPES = ["octahedron", "cube", "sphere", "icosahedron", "pyramid"];
export const MONOLITH_SHAPES = ["slab", "pillar", "hexagon", "blade"];
export const MONOLITH_MAX_COUNT = 5;

export function createNodeGeometry(shape = "octahedron", radius = 0.48) {
  switch (shape) {
    case "cube":
      return new THREE.BoxGeometry(radius * 1.45, radius * 1.45, radius * 1.45);
    case "sphere":
      return new THREE.SphereGeometry(radius * 0.95, 24, 24);
    case "icosahedron":
      return new THREE.IcosahedronGeometry(radius * 1.05, 0);
    case "pyramid":
      return new THREE.ConeGeometry(radius * 1.15, radius * 1.5, 4);
    case "octahedron":
    default:
      return new THREE.OctahedronGeometry(radius, 0);
  }
}

export function createMonolithGeometry(shape = "slab", w = 0.8, h = 3.2, d = 0.5) {
  switch (shape) {
    case "pillar":
      return new THREE.CylinderGeometry(w * 0.52, w * 0.58, h, 8);
    case "hexagon":
      return new THREE.CylinderGeometry(w * 0.65, w * 0.65, h, 6);
    case "blade":
      return new THREE.BoxGeometry(w * 0.35, h * 1.15, d * 1.25);
    case "slab":
    default:
      return new THREE.BoxGeometry(w, h, d);
  }
}
