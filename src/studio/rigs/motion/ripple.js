import * as THREE from "three";
import { SURFACE_GLOW } from "../../stage-constants.js";

const FIT = 0.86;

function buildGridRipple(rig) {
  rig.rippleGroup.visible = false;
  rig.rippleColumns = [];
  const gridSize = 7;
  const spacing = 0.48;
  const offset = ((gridSize - 1) * spacing) / 2;
  const columnGeo = new THREE.BoxGeometry(0.22, 0.6, 0.22);
  const capGeo = new THREE.BoxGeometry(0.24, 0.04, 0.24);

  for (let gx = 0; gx < gridSize; gx++) {
    for (let gz = 0; gz < gridSize; gz++) {
      const x = gx * spacing - offset;
      const z = gz * spacing - offset;
      const dist = Math.hypot(x, z);
      // Dark metal alone vanishes against the dark background, so each column
      // gets accent edge lines and a lit cap, like the monoliths. From above the 49 caps are
      // flat squares, so they use the calmer surface level, not the full 2.4x glow that
      // turns gold cream-white.
      const mesh = new THREE.Group();
      mesh.add(
        new THREE.Mesh(columnGeo, rig.obsidianMat),
        rig.barEdges(columnGeo),
      );
      const cap = new THREE.Mesh(capGeo, rig.tintMat(SURFACE_GLOW));
      cap.position.y = 0.3;
      mesh.add(cap);
      mesh.position.set(x, -0.5, z);
      rig.rippleGroup.add(mesh);
      rig.rippleColumns.push({ mesh, dist });
    }
  }
}

export const parts = [
  { name: "GridRipple", group: "rippleGroup", build: buildGridRipple },
];

export const entries = {
  GRID_RIPPLE: {
    category: "motion",
    summary: "7x7 column grid with a radial ripple.",
    params: [],
    // From low and side-on the 49 columns hide each other and spill out of the
    // frame. From above, the glowing caps read as a wave spreading from the middle.
    camera({ u }) {
      return { pos: [Math.sin(u * 1.2) * 1.1, 7.6, 8.2], look: [0, -0.4, 0] };
    },
    update(rig, { t }) {
      rig.rippleGroup.visible = true;
      rig.rippleGroup.rotation.y = Math.sin(t * 0.4) * 0.25;
      rig.rippleGroup.scale.setScalar(FIT); // the grid and its sway otherwise touch the frame edges
      rig.rippleColumns.forEach(({ mesh, dist }) => {
        const wave = Math.sin(t * 4.2 - dist * 2.1);
        mesh.position.y = -0.5 + wave * 0.65;
        mesh.scale.y = 0.6 + Math.abs(wave) * 1.1;
      });
    },
  },
};
