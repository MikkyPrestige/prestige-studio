import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

// A price tag drops away and two arms reach in and shake hands.

function buildHandShake(rig) {
  rig.handShakeGroup.visible = false;
  rig.handShake = twoShapes(rig.handShakeGroup, (g, wide) => {
    const reach = wide ? 3.0 : 1.18;
    const size = wide ? 1.3 : 1.25;
    const arms = [-1, 1].map((side) => {
      const arm = new THREE.Group();
      const pts = (list) => list.map(([x, y]) => [side * x, y]);
      const hand = (list, tint, z) => {
        const fill = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(list.map(([x, y]) => new THREE.Vector2(x, y)))), rig.tintMat(tint));
        fill.position.z = z;
        arm.add(fill);
        addPath(rig, arm, [...list, list[0]], 6, false, z + 0.01);
      };
      addPath(rig, arm, pts([[reach, 0.44], [0.98, 0.34], [0.98, -0.36], [reach, -0.46]]), 8);
      addPath(rig, arm, pts([[0.98, 0.36], [0.98, -0.38]]), 13);
      if (side < 0) {
        hand([[-0.95, 0.27], [-0.5, 0.42], [-0.12, 0.3], [0.34, 0.26], [0.5, 0.1], [0.4, -0.04], [0.02, 0.04], [-0.1, -0.1], [-0.3, -0.34], [-0.95, -0.3]], 0.75, 0.04);
      } else {
        hand([[0.95, 0.27], [0.5, 0.42], [0.2, 0.34], [-0.14, 0.02], [-0.42, -0.08], [-0.42, -0.24], [-0.1, -0.44], [0.4, -0.44], [0.95, -0.3]], 0.45, 0);
        for (let i = 0; i < 4; i++) {
          const knuckle = new THREE.Mesh(new THREE.CircleGeometry(0.095, 20), rig.tintMat(0.45));
          knuckle.position.set(-0.3 + i * 0.2, -0.3 - i * 0.045, 0.07);
          arm.add(knuckle);
          addPath(rig, arm, ellipse(-0.3 + i * 0.2, -0.3 - i * 0.045, 0.1), 5, false, 0.08);
        }
      }
      arm.scale.setScalar(size);
      g.add(arm);
      return { arm, side };
    });
    const tag = new THREE.Group();
    addPath(rig, tag, [[-0.55, 0], [-0.25, 0.34], [0.55, 0.34], [0.55, -0.34], [-0.25, -0.34], [-0.55, 0]], 6);
    addPath(rig, tag, ellipse(-0.28, 0, 0.07), 6);
    for (const y of [0.1, -0.1]) addPath(rig, tag, [[-0.02, y], [0.4, y]], 7);
    g.add(tag);
    const HEART = [[0, -0.14], [-0.15, 0.02], [-0.13, 0.12], [-0.05, 0.13], [0, 0.06], [0.05, 0.13], [0.13, 0.12], [0.15, 0.02], [0, -0.14]];
    const xs = wide ? [-3.0, -2.0, -0.8, 0.2, 1.1, 2.2, 3.1] : [-1.0, -0.4, 0.3, 0.95];
    const hearts = xs.map((x, i) => {
      const heart = new THREE.Group();
      addPath(rig, heart, HEART, 6);
      g.add(heart);
      return { heart, x, i };
    });
    const flash = new THREE.Mesh(new THREE.CircleGeometry(0.2, 4), rig.tintMat(LIT_GLOW));
    flash.position.set(0, 0.62, 0.1);
    g.add(flash);
    return { arms, tag, hearts, flash, slide: wide ? 0.7 : 0.05 };
  });
}

export const parts = [{ name: "HandShake", group: "handShakeGroup", build: buildHandShake }];

export const entries = {
  HAND_SHAKE: {
    category: "music",
    summary: "A price tag falls out of the way and two arms come in from the sides to shake hands, with hearts rising. For people over money and meeting your crowd.",
    params: [],
    update(rig, ctx) {
      rig.handShakeGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.handShake);
      const { u, t } = ctx;
      const join = clamp01((u - 0.2) / 0.22);
      const together = join >= 1;
      const pump = together ? 0.11 * Math.sin(t * 9) * (0.5 + level) : 0;
      s.arms.forEach(({ arm, side }) => arm.position.set(side * s.slide * (1 - join) * (1 - join), -0.15 + pump, 0));
      const fall = clamp01((u - 0.12) / 0.25);
      s.tag.position.set(-0.2 * fall, 1.15 - 2.6 * fall * fall, 0.1);
      s.tag.rotation.z = 0.12 * Math.sin(t * 3) - fall * 1.4;
      s.tag.visible = fall < 1;
      s.flash.visible = together;
      s.flash.rotation.z = t * 2;
      s.flash.scale.setScalar(0.6 + 0.9 * level);
      s.hearts.forEach(({ heart, x, i }) => {
        const p = (t * 0.45 + i * 0.29) % 1;
        heart.visible = together;
        heart.position.set(x + 0.1 * Math.sin(t * 3 + i), 0.45 + p * 1.3, 0);
        heart.scale.setScalar(0.3 + (0.8 + 0.5 * level) * Math.sin(p * Math.PI));
      });
    },
  },
};
