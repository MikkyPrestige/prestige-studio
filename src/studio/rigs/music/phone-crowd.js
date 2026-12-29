import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// A phone whose screen fills with faces, with hearts floating up off it.
const FACES = 12;
const HEART = [[0, -0.14], [-0.15, 0.02], [-0.13, 0.12], [-0.05, 0.13], [0, 0.06], [0.05, 0.13], [0.13, 0.12], [0.15, 0.02], [0, -0.14]];

function buildPhoneCrowd(rig) {
  rig.phoneGroup.visible = false;
  const g = rig.phoneGroup;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 3.34), rig.obsidianMat);
  back.position.set(0, 0.1, -0.06);
  g.add(back);
  addPath(rig, g, roundRect(0, 0.1, 2.05, 3.5, 0.3), 8);
  addPath(rig, g, [[-0.25, 1.67], [0.25, 1.67]], 9);
  const faces = Array.from({ length: FACES }, (_, i) => {
    const face = new THREE.Group();
    face.position.set(-0.6 + (i % 3) * 0.6, 1.15 - Math.floor(i / 3) * 0.72, 0);
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), rig.tintMat(SURFACE_GLOW));
    head.position.y = 0.06;
    const body = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24, 0, Math.PI), rig.tintMat(SURFACE_GLOW));
    body.position.y = -0.2;
    face.add(head, body);
    addPath(rig, face, ellipse(0, -0.02, 0.26), 4);
    g.add(face);
    return face;
  });
  const hearts = Array.from({ length: 6 }, () => {
    const heart = new THREE.Group();
    addPath(rig, heart, HEART, 6);
    g.add(heart);
    return heart;
  });
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), rig.tintMat(LIT_GLOW));
  dot.position.set(0.95, 1.8, 0.05);
  g.add(dot);
  rig.phone = { faces, hearts, dot };
}

export const parts = [{ name: "PhoneCrowd", group: "phoneGroup", build: buildPhoneCrowd }];

export const entries = {
  PHONE_CROWD: {
    category: "music",
    summary: "A phone whose screen fills with faces one by one while hearts float up off it. For community, followers, comments or a group online.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.phoneGroup.visible = true;
      const level = beatLevel(ctx);
      const { faces, hearts, dot } = rig.phone;
      faces.forEach((face, i) => {
        const p = clamp01((u * 1.9 - i * 0.075));
        const s = clamp01(p / 0.18);
        face.visible = s > 0;
        face.scale.setScalar(Math.max(0.001, s * (1 + 0.25 * Math.sin(s * Math.PI)) * (1 + (i % 3 === Math.floor(t * 3.5) % 3 ? 0.14 * level : 0))));
      });
      hearts.forEach((heart, i) => {
        const p = (t * 0.45 + i / hearts.length) % 1;
        const side = i % 2 ? 1 : -1;
        heart.position.set(side * (1.22 + 0.12 * Math.sin(t * 3 + i)), -1.3 + p * 2.9, 0.1);
        heart.scale.setScalar((0.6 + 0.6 * level) * Math.sin(p * Math.PI) + 0.25);
      });
      dot.scale.setScalar(0.7 + level);
    },
  },
};
