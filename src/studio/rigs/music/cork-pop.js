import * as THREE from "three";
import { addPath, beatLevel, clamp01, makeConfetti, roundRect } from "../party-kit.js";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

// A bottle shaken open: the cork flies and the fizz follows.

function buildCorkPop(rig) {
  rig.corkPopGroup.visible = false;
  rig.corkPop = twoShapes(rig.corkPopGroup, (g, wide) => {
    const bottles = (wide ? [[-2.3, -0.55, -0.62], [2.3, -0.55, 0.62]] : [[-0.35, -0.6, -0.4]]).map(([x, y, tilt], k) => {
      const bottle = new THREE.Group();
      addPath(rig, bottle, [[-0.14, 0.95], [-0.14, 0.45], [-0.42, 0.05], [-0.42, -0.95], [-0.34, -1.05], [0.34, -1.05], [0.42, -0.95], [0.42, 0.05], [0.14, 0.45], [0.14, 0.95], [-0.14, 0.95]], 8);
      addPath(rig, bottle, roundRect(0, -0.45, 0.6, 0.46, 0.06), 5);
      addPath(rig, bottle, [[0, -0.32], [0.1, -0.45], [0, -0.58], [-0.1, -0.45], [0, -0.32]], 5);
      g.add(bottle);
      const cork = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.24), rig.tintMat(LIT_GLOW));
      g.add(cork);
      const fizz = Array.from({ length: 26 }, (_, i) => {
        const drop = new THREE.Mesh(new THREE.CircleGeometry(i % 3 ? 0.045 : 0.075, 12), rig.tintMat(i % 4 === 0 ? 1.6 : 0.9));
        g.add(drop);
        return drop;
      });
      return { bottle, cork, fizz, x, y, tilt, k };
    });
    return { bottles, confetti: makeConfetti(rig, g, wide ? 60 : 24, wide ? 3.8 : 1.45) };
  });
}

export const parts = [{ name: "CorkPop", group: "corkPopGroup", build: buildCorkPop }];

export const entries = {
  CORK_POP: {
    category: "music",
    summary: "A bottle shakes, the cork shoots out and fizz sprays after it. Wide video has a bottle from each side. For celebrations and the countdown moment.",
    params: [],
    update(rig, ctx) {
      rig.corkPopGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.corkPop);
      const { u, t, local } = ctx;
      s.bottles.forEach(({ bottle, cork, fizz, x, y, tilt, k }) => {
        const open = clamp01((u - 0.2 - k * 0.06) / 0.3);
        const out = u > 0.2 + k * 0.06;
        const shake = out ? 0 : 0.07 * Math.sin(local * 40);
        bottle.position.set(x, y, 0);
        bottle.rotation.z = tilt + shake;
        const dir = [-Math.sin(tilt), Math.cos(tilt)];
        const neck = [x + dir[0] * 1.02, y + dir[1] * 1.02];
        const far = out ? Math.min(1.7, open * 2.2) : 0;
        cork.position.set(neck[0] + dir[0] * far, neck[1] + dir[1] * far - 0.3 * far * far * 0.4, 0.1);
        cork.rotation.z = tilt + (out ? local * 9 : shake);
        cork.visible = !out || open < 0.85;
        fizz.forEach((drop, i) => {
          const p = (t * 0.9 + i / fizz.length) % 1;
          const spread = ((i * 0.618) % 1 - 0.5) * 0.9;
          const a = tilt + spread;
          const speed = 1.5 + ((i * 0.37) % 1) * 0.9 + 0.5 * level;
          drop.visible = out;
          drop.position.set(neck[0] - Math.sin(a) * p * speed, neck[1] + Math.cos(a) * p * speed - p * p * 1.1, 0.05);
          drop.scale.setScalar(Math.max(0.001, 1 - p * 0.7));
        });
      });
      s.confetti(t, clamp01((u - 0.25) / 0.15));
    },
  },
};
