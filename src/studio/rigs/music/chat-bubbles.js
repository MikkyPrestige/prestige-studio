import * as THREE from "three";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { SURFACE_GLOW } from "../../stage-constants.js";

// A group chat: short messages pop in from both sides, then one very long one.
const BUBBLES = [
  // [side, centre y, width, height, lines of text]
  [-1, 1.75, 1.5, 0.42, 1],
  [1, 1.18, 1.2, 0.42, 1],
  [-1, -0.2, 2.3, 1.75, 6],
];

// wide: the short ones stack on the left and the long one fills the right
const WIDE_BUBBLES = [
  [-1, 1.45, 2.6, 0.55, 1],
  [-1, 0.6, 2.0, 0.55, 1],
  [1, 0.3, 3.7, 2.2, 6],
];

function buildChatBubbles(rig) {
  rig.chatGroup.visible = false;
  rig.chat = twoShapes(rig.chatGroup, (root, wide) => {
  const bubbles = (wide ? WIDE_BUBBLES : BUBBLES).map(([side, y, w, h, count]) => {
    const g = new THREE.Group();
    g.position.set(side * ((wide ? 3.6 : 1.4) - w / 2), y, 0);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), rig.obsidianMat);
    back.position.z = -0.03;
    g.add(back);
    addPath(rig, g, roundRect(0, 0, w, h, 0.18), count > 1 ? 6 : 4);
    addPath(rig, g, [[side * (w / 2 - 0.3), -h / 2], [side * (w / 2 - 0.05), -h / 2 - 0.18], [side * (w / 2 - 0.08), -h / 2 + 0.06]], 4);
    const lines = Array.from({ length: count }, (_, i) => {
      const len = (w - 0.4) * (count === 1 ? 0.75 : [1, 0.86, 0.95, 0.7, 0.9, 0.5][i]);
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.085), rig.tintMat(count > 1 ? SURFACE_GLOW : 0.9));
      const y0 = count === 1 ? 0 : h / 2 - 0.28 - i * 0.24;
      bar.position.set(-w / 2 + 0.2, y0, 0.02);
      g.add(bar);
      return { bar, len };
    });
    root.add(g);
    return { g, lines, at: g.position.clone() };
  });
  const dots = Array.from({ length: 3 }, (_, i) => {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), rig.tintMat(1.6));
    dot.position.set((wide ? -2.9 : 0.5) + i * 0.25, wide ? -0.55 : -1.55, 0);
    root.add(dot);
    return dot;
  });
  return { bubbles, dots, dotY: wide ? -0.55 : -1.55 };
  });
}

export const parts = [{ name: "ChatBubbles", group: "chatGroup", build: buildChatBubbles }];

export const entries = {
  CHAT_BUBBLES: {
    category: "music",
    summary: "A group chat: two short messages pop in, then one very long message whose lines write themselves, while someone else starts typing. For lines about a chat, a post or word getting round.",
    params: [],
    update(rig, ctx) {
      const { u, local } = ctx;
      rig.chatGroup.visible = true;
      const level = beatLevel(ctx);
      const { bubbles, dots, dotY } = shapeFor(rig, rig.chat);
      const starts = [0, 0.12, 0.26];
      bubbles.forEach(({ g, lines, at }, i) => {
        const p = clamp01((u - starts[i]) / 0.14);
        g.visible = p > 0;
        g.scale.setScalar(p * (1 + 0.25 * Math.sin(p * Math.PI)) * (1 + 0.025 * level));
        g.position.y = at.y + 0.04 * Math.sin(local * 2 + i * 2);
        lines.forEach(({ bar, len }, k) => {
          const grown = lines.length === 1 ? p : clamp01((u - 0.34 - k * 0.075) / 0.11);
          bar.scale.x = Math.max(0.001, len * grown);
          bar.position.x = -g.children[0].geometry.parameters.width / 2 + 0.17 + (len * grown) / 2;
          bar.visible = grown > 0;
        });
      });
      dots.forEach((dot, i) => {
        dot.visible = u > 0.45;
        dot.position.y = dotY + 0.12 * Math.max(0, Math.sin(local * 6 - i * 0.9));
      });
    },
  },
};
