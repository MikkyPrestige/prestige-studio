import * as THREE from "three";
import { moodRig, times } from "../mood-kit.js";
import { addPath, roundRect } from "../party-kit.js";
import { addMesh, ellipse } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "PROFILE_ASSEMBLE",
  "A profile card putting itself together: picture, name, then its pieces. For saying this is yours.",
  (rig, g, wide) => {
    const card = new THREE.Group();
    card.position.y = 0.45;
    g.add(card);
    addPath(rig, card, roundRect(0, 0, 2.2, 2.7, 0.16), 7);
    const part = (dx, dy, draw) => {
      const one = new THREE.Group();
      card.add(one);
      draw(one);
      return { one, dx, dy };
    };
    const parts = [
      part(0, 2, (p) => { addPath(rig, p, ellipse(0, 0.62, 0.45), 8); addPath(rig, p, ellipse(0, 0.74, 0.14), 4); addPath(rig, p, times(9, (i) => [Math.cos(Math.PI * (1 - i / 8)) * 0.27, 0.36 + Math.sin((Math.PI * i) / 8) * 0.2]), 4); }),
      part(-0.3, 0, (p) => addPath(rig, p, [[-0.6, -0.15], [0.6, -0.15]], 11)),
      part(0.3, 0, (p) => addPath(rig, p, [[-0.42, -0.43], [0.42, -0.43]], 5, true)),
      ...times(3, (i) => part((i - 1) * 0.25, -1.2, (p) => addPath(rig, p, roundRect((i - 1) * 0.62, -0.92, 0.48, 0.42, 0.07, 3), 5))),
    ];
    const reach = wide ? 3.6 : 1.42;
    const links = [-1, 1].flatMap((side) => [0.9, -0.4].map((y) => {
      addPath(rig, card, [[side * 1.15, y * 0.6], [side * reach, y]], 3, true);
      return addMesh(card, new THREE.SphereGeometry(0.08, 12, 10), rig.tintMat(LIT_GLOW), side * reach, y, 0);
    }));
    return { parts, links, card };
  },
  ({ parts, links }, { t, local }, level) => {
    parts.forEach(({ one, dx, dy }, i) => {
      const k = Math.min(1, Math.max(0, (local - i * 0.22) / 0.7));
      one.visible = k > 0;
      one.position.set(dx * Math.pow(1 - k, 3), dy * Math.pow(1 - k, 3), 0);
    });
    links.forEach((dot, i) => dot.scale.setScalar(0.7 + 0.6 * level + 0.3 * Math.sin(t * 4 + i * 1.6)));
  },
);

export const { parts, entries } = rig;
