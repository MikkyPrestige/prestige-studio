import * as THREE from "three";

function buildGridRipple(rig) {
  rig.rippleGroup.visible = false;
  rig.rippleColumns = [];
  const gridSize = 7;
  const spacing = 0.48;
  const offset = ((gridSize - 1) * spacing) / 2;

  for (let gx = 0; gx < gridSize; gx++) {
    for (let gz = 0; gz < gridSize; gz++) {
      const x = gx * spacing - offset;
      const z = gz * spacing - offset;
      const dist = Math.hypot(x, z);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.6, 0.22),
        rig.obsidianMat,
      );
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
    update(rig, { t }) {
      rig.rippleGroup.visible = true;
      rig.rippleGroup.rotation.y = Math.sin(t * 0.4) * 0.25;
      rig.rippleColumns.forEach(({ mesh, dist }) => {
        const wave = Math.sin(t * 4.2 - dist * 2.1);
        mesh.position.y = -0.5 + wave * 0.65;
        mesh.scale.y = 0.6 + Math.abs(wave) * 1.1;
      });
    },
  },
};
