import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import {  } from "../../stage-constants.js";

// Friends asking why: a head, and speech bubbles with question marks closing in.

function buildHeadQuestions(rig) {
  rig.headQuestionsGroup.visible = false;
  rig.headQuestions = twoShapes(rig.headQuestionsGroup, (g, wide) => {
    const head = new THREE.Group();
    head.add(new THREE.Mesh(new THREE.CircleGeometry(0.55, 40), rig.obsidianMat));
    addPath(rig, head, ellipse(0, 0, 0.56), 8);
    addPath(rig, head, [[-1.0, -1.55], [-0.82, -0.95], [-0.45, -0.7], [0, -0.64], [0.45, -0.7], [0.82, -0.95], [1.0, -1.55]], 8);
    for (const x of [-0.19, 0.19]) addPath(rig, head, ellipse(x, 0.08, 0.05), 7);
    addPath(rig, head, [[-0.18, -0.24], [0.18, -0.24]], 6);
    g.add(head);
    const spots = wide ? [[-1.5, 0.95], [1.5, 1.1], [-2.55, 0.05], [2.6, 0.15], [-1.5, -0.75], [1.55, -0.7], [-3.3, 1.05], [3.3, -0.75]]
      : [[-0.95, 0.95], [0.95, 1.25], [-1.1, -0.1], [1.12, 0.15], [0, 1.65]];
    const bubbles = spots.map(([x, y]) => {
      const bubble = new THREE.Group();
      bubble.add(new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), rig.tintMat(0.35)));
      addPath(rig, bubble, ellipse(0, 0, 0.36), 4);
      addPath(rig, bubble, [[-0.1, 0.09], [-0.06, 0.18], [0.05, 0.19], [0.11, 0.11], [0.09, 0.03], [0, -0.03], [0, -0.09]], 6, false, 0.02);
      addPath(rig, bubble, ellipse(0, -0.19, 0.022), 6, false, 0.02);
      bubble.position.set(x, y, 0.05);
      g.add(bubble);
      return { bubble, x, y };
    });
    return { head, bubbles };
  });
}

export const parts = [{ name: "HeadQuestions", group: "headQuestionsGroup", build: buildHeadQuestions }];

export const entries = {
  HEAD_QUESTIONS: {
    category: "music",
    summary: "A head in the middle while question marks pop up in bubbles all round it and it shakes off the noise. For doubters, questions and overthinking.",
    params: [],
    update(rig, ctx) {
      rig.headQuestionsGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.headQuestions);
      const { u, t, local } = ctx;
      s.head.position.set(0, -0.05, 0);
      s.head.rotation.z = 0.07 * Math.sin(local * 5) * (1 - clamp01((u - 0.6) / 0.2));
      s.head.scale.setScalar(0.96 + 0.07 * level);
      s.bubbles.forEach(({ bubble, x, y }, i) => {
        const p = clamp01((u - i * 0.07) / 0.1 + 0.3);
        bubble.visible = p > 0;
        bubble.scale.setScalar(Math.max(0.001, p * (1 + 0.3 * Math.sin(p * Math.PI)) * (1 + 0.1 * level)));
        bubble.position.set(x, y + 0.07 * Math.sin(t * 2.6 + i * 1.7), 0.05);
        bubble.rotation.z = 0.15 * Math.sin(t * 3 + i);
      });
    },
  },
};
