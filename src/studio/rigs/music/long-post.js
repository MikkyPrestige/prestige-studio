import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// One long post being typed: the lines appear one by one and the page scrolls
// up to keep the newest in sight.
const ROWS = 16;
const SHOWN = 9;
const GAP = 0.27;
const TOP = 0.95;
const LENGTHS = [1, 0.82, 0.94, 0.6, 0.9, 1, 0.76, 0.45];

function buildLongPost(rig) {
  rig.postGroup.visible = false;
  const g = rig.postGroup;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2.64, 3.54), rig.obsidianMat);
  card.position.set(0, 0.15, -0.05);
  g.add(card);
  addPath(rig, g, roundRect(0, 0.15, 2.7, 3.6, 0.22), 6);
  addPath(rig, g, ellipse(-0.95, 1.55, 0.2), 5);
  addPath(rig, g, [[-0.62, 1.63], [0.35, 1.63]], 7);
  addPath(rig, g, [[-0.62, 1.45], [-0.1, 1.45]], 4, true);
  addPath(rig, g, [[-1.2, 1.2], [1.2, 1.2]], 3, true);
  const rows = Array.from({ length: ROWS }, () => {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.11), rig.tintMat(SURFACE_GLOW));
    g.add(bar);
    return bar;
  });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.22), rig.tintMat(LIT_GLOW));
  g.add(cursor);
  rig.post = { rows, cursor };
}

export const parts = [{ name: "LongPost", group: "postGroup", build: buildLongPost }];

export const entries = {
  LONG_POST: {
    category: "music",
    summary: "One long post being typed: line after line appears behind a blinking cursor and the page scrolls to keep up. For lines about writing, reading or a story that would not end.",
    params: [],
    update(rig, ctx) {
      const { u, local } = ctx;
      rig.postGroup.visible = true;
      const level = beatLevel(ctx);
      const { rows, cursor } = rig.post;
      const typed = 1 + clamp01(u / 0.9) * (ROWS - 2);
      const scroll = Math.max(0, typed - SHOWN);
      rows.forEach((bar, i) => {
        const grown = clamp01(typed - i);
        const y = TOP - (i - scroll) * GAP;
        const len = 2.3 * LENGTHS[i % LENGTHS.length] * grown;
        bar.visible = grown > 0 && y <= TOP + 0.01;
        bar.scale.set(Math.max(0.001, len), 0.8 + 0.4 * level, 1);
        bar.position.set(-1.15 + len / 2, y, 0.02);
      });
      const row = Math.min(ROWS - 1, Math.floor(typed));
      const at = clamp01(typed - row);
      cursor.position.set(-1.1 + 2.3 * LENGTHS[row % LENGTHS.length] * at, TOP - (row - scroll) * GAP, 0.03);
      cursor.visible = local * 3 % 1 < 0.65;
    },
  },
};
