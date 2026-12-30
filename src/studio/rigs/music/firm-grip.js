import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

// A clamp holds a coin while everything round it falls.

function buildFirmGrip(rig) {
  rig.firmGripGroup.visible = false;
  rig.firmGrip = twoShapes(rig.firmGripGroup, (g, wide) => {
    const coin = new THREE.Group();
    coin.add(new THREE.Mesh(new THREE.CircleGeometry(0.68, 48), rig.tintMat(0.55)));
    addPath(rig, coin, ellipse(0, 0, 0.7), 7);
    addPath(rig, coin, ellipse(0, 0, 0.48), 3);
    addPath(rig, coin, [[0, 0.3], [0.24, 0], [0, -0.3], [-0.24, 0], [0, 0.3]], 7);
    g.add(coin);
    const reach = wide ? 3.7 : 1.45;
    const jaws = [-1, 1].map((side) => {
      const jaw = new THREE.Group();
      addPath(rig, jaw, [[side * 0.22, 1.02], [0, 0.95], [-side * 0.04, 0.6], [side * 0.02, 0], [-side * 0.04, -0.6], [0, -0.95], [side * 0.22, -1.02]], 11);
      for (const y of [0.16, -0.16]) addPath(rig, jaw, [[0, y], [side * (reach - 0.75), y]], 6);
      for (let x = 0.3; x < reach - 0.9; x += 0.3) addPath(rig, jaw, [[side * x, -0.16], [side * (x + 0.16), 0.16]], 3, true);
      g.add(jaw);
      return { jaw, side };
    });
    const columns = wide ? [-3.1, -2.2, -1.35, 1.35, 2.2, 3.1] : [-1.0, -0.35, 0.35, 1.0];
    const arrows = columns.flatMap((x, i) => [0, 1].map((j) => {
      const arrow = new THREE.Group();
      addPath(rig, arrow, [[0, 0.22], [0, -0.22]], 5, true);
      addPath(rig, arrow, [[-0.13, -0.07], [0, -0.22], [0.13, -0.07]], 5, true);
      g.add(arrow);
      return { arrow, x, phase: (i * 0.37 + j * 0.5) % 1 };
    }));
    return { coin, jaws, arrows };
  });
}

export const parts = [{ name: "FirmGrip", group: "firmGripGroup", build: buildFirmGrip }];

export const entries = {
  FIRM_GRIP: {
    category: "music",
    summary: "Two jaws close on a coin and hold it still while arrows fall past. For holding on, not selling and keeping your nerve.",
    params: [],
    update(rig, ctx) {
      rig.firmGripGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.firmGrip);
      const { u, t } = ctx;
      const closed = clamp01(u / 0.3);
      const shake = u > 0.35 ? 0.025 * level * Math.sin(t * 31) : 0;
      s.jaws.forEach(({ jaw, side }) => jaw.position.set(side * (0.74 + 0.5 * (1 - closed) * (1 - closed)) + shake, 0.15, 0));
      s.coin.position.set(shake, 0.15, 0);
      s.coin.scale.setScalar(0.96 + 0.1 * level);
      s.arrows.forEach(({ arrow, x, phase }) => {
        const y = 1.85 - ((phase + t * 0.55) % 1) * 3.3;
        arrow.position.set(x, y, -0.4);
        arrow.visible = Math.abs(y - 0.15) > 0.5;
      });
    },
  },
};
