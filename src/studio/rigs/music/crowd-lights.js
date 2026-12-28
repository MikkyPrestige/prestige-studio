import * as THREE from "three";
import { addLine, addMesh, bpmOf, ellipse, mod, shapeFor, twoShapes } from "../stage-kit.js";
import { pathPositions } from "../fat-path.js";

// Three rows of people in front of a stage, jumping on the beat with their phones up.
function buildCrowdLights(rig) {
  rig.crowdGroup.visible = false;
  rig.crowd = twoShapes(rig.crowdGroup, (g, wide) => {
    const half = wide ? 3.9 : 1.85;
    const rows = [[wide ? 0.7 : 1.0, 0.15, 7], [wide ? -0.05 : -0.1, 0.2, 6], [wide ? -0.9 : -1.3, 0.26, 5]];
    const people = [];
    rows.forEach(([y, r, n], row) => {
      const count = wide ? n * 2 : n;
      const z = row * 0.1;
      const width = row === 2 ? 5 : row === 1 ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const x = -half + (i + 0.5 + (row % 2 ? 0.18 : -0.1)) * ((2 * half) / count);
        const person = new THREE.Group();
        person.position.set(x, y, z);
        addMesh(person, new THREE.CircleGeometry(r, 32), rig.obsidianMat);
        addLine(rig, person, ellipse(0, 0, r), width, row === 0, 0.02);
        addLine(rig, person, [[-r * 1.5, -r * 2.2], [-r * 0.9, -r * 1.15], [0, -r], [r * 0.9, -r * 1.15], [r * 1.5, -r * 2.2]], row === 2 ? 5 : 3, row === 0);
        let arm = null;
        if ((i + row) % 3 === 0) {
          // swings from the shoulder, holding a lit phone
          arm = new THREE.Group();
          arm.position.set(r * 0.8, -r * 1.2, 0);
          const reach = r * (3.6 + 0.5 * Math.sin(i));
          addLine(rig, arm, [[0, 0], [r * 0.8, reach - r * 0.4]], row === 2 ? 5 : 3);
          addMesh(arm, new THREE.BoxGeometry(r * 0.55, r * 0.9, 0.08), rig.tintMat(1.6), r * 0.8, reach, 0.03);
          person.add(arm);
        }
        g.add(person);
        people.push({ person, arm, y, i, row });
      }
    });
    const stageY = wide ? 1.2 : 1.55;
    addLine(rig, g, [[-half, stageY], [half, stageY]], 6);
    const spots = Array.from({ length: wide ? 5 : 3 }, (_, k) => {
      const x = (k - (wide ? 2 : 1)) * (wide ? 1.6 : 1.1);
      const from = [x * 0.3, wide ? 2.3 : 2.9];
      const to = [x * 1.25, stageY + 0.1];
      return { line: addLine(rig, g, [from, to], 2, true), from, to };
    });
    if (!wide) g.scale.setScalar(0.78); // the front row stays inside the tall frame
    return { people, spots };
  });
}

export const parts = [{ name: "CrowdLights", group: "crowdGroup", build: buildCrowdLights }];

export const entries = {
  CROWD_LIGHTS: {
    category: "music",
    summary: "Rows of a crowd in front of a stage, jumping on the beat and waving lit phones while spotlights swing above. With audio loaded, louder passages make them jump higher.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.crowdGroup.visible = true;
      const beatNo = t * (bpmOf(params) / 60);
      const { people, spots } = shapeFor(rig, rig.crowd);
      const jump = 0.2 * (energyAt ? 0.3 + 1.2 * energyAt(time) : 1);
      for (const { person, arm, y, i, row } of people) {
        person.position.y = y + jump * Math.abs(Math.sin(Math.PI * (beatNo + (i % 3) * 0.12 + row * 0.07)));
        if (arm) arm.rotation.z = 0.22 * Math.sin(Math.PI * beatNo * 0.5 + i);
      }
      spots.forEach(({ line, from, to }, k) => {
        line.geometry.setPositions(pathPositions([from, [to[0] + 0.45 * Math.sin(t * 1.3 + k * 1.7), to[1]]]));
      });
    },
  },
};
