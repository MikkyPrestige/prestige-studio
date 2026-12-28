import * as THREE from "three";
import { addLine, addMesh, bpmOf, ellipse, mod, shapeFor, twoShapes } from "../stage-kit.js";
import { pathPositions } from "../fat-path.js";

// A truss of lamps whose beams sweep the floor.
function buildStageLights(rig) {
  rig.lightsGroup.visible = false;
  // see-through beams need their own materials; their colour follows the accent in update()
  const glow = [0.24, 0.12].map((opacity) => new THREE.MeshBasicMaterial({ transparent: true, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  const shapes = twoShapes(rig.lightsGroup, (g, wide) => {
    const count = wide ? 6 : 3;
    const half = wide ? 3.2 : 1.05;
    const y = wide ? 1.3 : 1.55;
    const floor = wide ? -1.45 : -1.7;
    const w = wide ? 0.42 : 0.3;
    addLine(rig, g, Array.from({ length: 25 }, (_, i) => [-half - 0.4 + (i * (2 * half + 0.8)) / 24, y + 0.25 + (i % 2 ? 0.2 : 0)]), 2, true);
    for (const rail of [0.25, 0.45]) addLine(rig, g, [[-half - 0.4, y + rail], [half + 0.4, y + rail]], 4);
    const lamps = Array.from({ length: count }, (_, i) => {
      const x = -half + i * ((2 * half) / (count - 1));
      const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array([x, y, 0, x - w, floor, 0, x + w, floor, 0]), 3));
      const beam = addMesh(g, geo, glow[i % 2], 0, 0, -0.05);
      beam.frustumCulled = false;
      const edges = [-w, w].map((side) => addLine(rig, g, [[x, y], [x + side, floor]], 2, true));
      const pool = new THREE.Group();
      pool.position.set(x, floor, 0);
      addLine(rig, pool, ellipse(0, 0, w, 0.12), 4);
      g.add(pool);
      const bulb = addMesh(g, new THREE.CircleGeometry(0.17, 30), rig.tintMat(1.6), x, y, 0.05);
      addLine(rig, g, ellipse(x, y, 0.26), 4);
      return { x, beam, edges, pool, bulb };
    });
    return { lamps, y, floor, w, reach: wide ? 1 : 0.35 };
  });
  rig.lights = { ...shapes, glow };
}

export const parts = [{ name: "StageLights", group: "lightsGroup", build: buildStageLights }];

export const entries = {
  STAGE_LIGHTS: {
    category: "music",
    summary: "Stage lamps on a truss throw beams that sweep the floor, and the lamps hit on the beat, every other one in turn. With audio loaded, louder passages brighten the beams.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.lightsGroup.visible = true;
      const beatNo = t * (bpmOf(params) / 60);
      const { lamps, y, floor, w, reach } = shapeFor(rig, rig.lights);
      const beat = Math.floor(beatNo);
      const hit = Math.exp(-(beatNo - beat) * 5);
      const loud = energyAt ? 0.5 + energyAt(time) : 1;
      rig.lights.glow.forEach((material, i) => {
        material.color.copy(rig.accentColor);
        material.opacity = (mod(beat, 2) === i ? 0.26 : 0.1) * loud;
      });
      lamps.forEach(({ x, beam, edges, pool, bulb }, i) => {
        const to = x + reach * Math.sin(t * (0.9 + (i % 3) * 0.25) + i * 2.1);
        const pos = beam.geometry.attributes.position;
        pos.setXY(1, to - w, floor);
        pos.setXY(2, to + w, floor);
        pos.needsUpdate = true;
        [-w, w].forEach((side, n) => edges[n].geometry.setPositions(pathPositions([[x, y], [to + side, floor]])));
        pool.position.x = to;
        bulb.scale.setScalar(1 + (mod(beat + i, 2) === 0 ? 0.4 * hit : 0));
      });
    },
  },
};
