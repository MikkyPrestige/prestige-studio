import * as THREE from "three";
import { addLine, addMesh, bpmOf, ellipse, mod, shapeFor, twoShapes } from "../stage-kit.js";

// A wall of sockets with cables hanging between them and signals running along.
// two sets of cables, each cable as [from column, from row, to column, to row]
const CABLES = {
  tall: [[[0, 0, 2, 3], [3, 1, 0, 3], [1, 2, 3, 4], [2, 4, 1, 5]], [[3, 0, 1, 3], [0, 1, 2, 2], [3, 3, 0, 5], [1, 1, 2, 5]]],
  wide: [[[0, 0, 3, 2], [1, 3, 5, 1], [2, 1, 6, 3], [4, 0, 8, 2], [6, 0, 7, 3]], [[8, 0, 5, 3], [0, 1, 2, 3], [1, 0, 4, 2], [3, 1, 7, 1], [5, 0, 8, 3]]],
};

const along = (p, q, mid, k) => [
  (1 - k) ** 2 * p[0] + 2 * (1 - k) * k * mid[0] + k * k * q[0],
  (1 - k) ** 2 * p[1] + 2 * (1 - k) * k * mid[1] + k * k * q[1],
];

function buildPatchBay(rig) {
  rig.patchGroup.visible = false;
  rig.patch = twoShapes(rig.patchGroup, (g, wide) => {
    const cols = wide ? 9 : 4;
    const rows = wide ? 4 : 6;
    const dx = 0.8;
    const dy = wide ? 0.72 : 0.62;
    const at = (c, r) => [-((cols - 1) * dx) / 2 + c * dx, ((rows - 1) * dy) / 2 + 0.2 - r * dy];
    const w = (cols * dx + 0.2) / 2;
    const h = (rows * dy + 0.2) / 2;
    addLine(rig, g, [[-w, 0.2 - h], [w, 0.2 - h], [w, 0.2 + h], [-w, 0.2 + h], [-w, 0.2 - h]], 3);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const [x, y] = at(c, r);
        addLine(rig, g, ellipse(x, y, 0.17, 0.17, 24), 2, true);
        addMesh(g, new THREE.CircleGeometry(0.06, 16), rig.tintMat(0.6), x, y, 0.02);
      }
    }
    const sets = CABLES[wide ? "wide" : "tall"].map((cables) => {
      const set = new THREE.Group();
      g.add(set);
      const runs = cables.map(([c1, r1, c2, r2], n) => {
        const p = at(c1, r1);
        const q = at(c2, r2);
        const mid = [(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 0.55];
        addLine(rig, set, Array.from({ length: 41 }, (_, i) => along(p, q, mid, i / 40)), n % 2 ? 4 : 6, false, 0.06);
        const plugs = [p, q].map(([x, y]) => {
          const plug = new THREE.Group();
          plug.position.set(x, y, 0.03);
          addLine(rig, plug, ellipse(0, 0, 0.17, 0.17, 24), 5);
          addMesh(plug, new THREE.CircleGeometry(0.07, 16), rig.tintMat(1.6));
          set.add(plug);
          return plug;
        });
        const bead = addMesh(set, new THREE.CircleGeometry(0.12, 24), rig.tintMat(1.7), p[0], p[1], 0.1);
        return { p, q, mid, plugs, bead };
      });
      return { set, runs };
    });
    return { sets };
  });
}

export const parts = [{ name: "PatchBay", group: "patchGroup", build: buildPatchBay }];

export const entries = {
  PATCH_BAY: {
    category: "music",
    summary: "A patch bay: cables hang between sockets, a signal runs down each one and kicks the socket it reaches, and the patch is rewired every eight beats. With audio loaded, louder passages swell the signals.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.patchGroup.visible = true;
      const beatNo = t * (bpmOf(params) / 60);
      const { sets } = shapeFor(rig, rig.patch);
      const live = mod(Math.floor(beatNo / 8), sets.length);
      const size = energyAt ? 0.7 + 0.8 * energyAt(time) : 1;
      sets.forEach(({ set, runs }, s) => {
        set.visible = s === live;
        runs.forEach(({ p, q, mid, plugs, bead }, n) => {
          const k = mod(beatNo * 0.5 + n * 0.23, 1);
          const [x, y] = along(p, q, mid, k);
          bead.position.set(x, y, 0.1);
          bead.scale.setScalar(size);
          plugs[0].scale.setScalar(1 + 0.35 * Math.max(0, 1 - k * 6));
          plugs[1].scale.setScalar(1 + 0.35 * Math.max(0, (k - 0.83) * 6));
        });
      });
    },
  },
};
