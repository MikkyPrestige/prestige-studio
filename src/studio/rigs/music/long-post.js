import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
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
  rig.post = twoShapes(rig.postGroup, (g, wide) => {
  // wide: a landscape page with longer lines and fewer of them on show
  const L = wide ? { w: 5.8, h: 2.9, y: 0.2, x: -2.45, head: 1.33, rule: 1.02, span: 5.1, top: 0.78, shown: 7 }
    : { w: 2.7, h: 3.6, y: 0.15, x: -0.95, head: 1.55, rule: 1.2, span: 2.3, top: TOP, shown: SHOWN };
  const card = new THREE.Mesh(new THREE.PlaneGeometry(L.w - 0.06, L.h - 0.06), rig.obsidianMat);
  card.position.set(0, L.y, -0.05);
  g.add(card);
  addPath(rig, g, roundRect(0, L.y, L.w, L.h, 0.22), 6);
  addPath(rig, g, ellipse(L.x, L.head, 0.2), 5);
  addPath(rig, g, [[L.x + 0.33, L.head + 0.08], [L.x + 1.3, L.head + 0.08]], 7);
  addPath(rig, g, [[L.x + 0.33, L.head - 0.1], [L.x + 0.85, L.head - 0.1]], 4, true);
  addPath(rig, g, [[-L.w / 2 + 0.15, L.rule], [L.w / 2 - 0.15, L.rule]], 3, true);
  const rows = Array.from({ length: ROWS }, () => {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.11), rig.tintMat(SURFACE_GLOW));
    g.add(bar);
    return bar;
  });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.22), rig.tintMat(LIT_GLOW));
  g.add(cursor);
  return { rows, cursor, L };
  });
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
      const { rows, cursor, L } = shapeFor(rig, rig.post);
      const typed = 1 + clamp01(u / 0.9) * (ROWS - 2);
      const scroll = Math.max(0, typed - L.shown);
      rows.forEach((bar, i) => {
        const grown = clamp01(typed - i);
        const y = L.top - (i - scroll) * GAP;
        const len = L.span * LENGTHS[i % LENGTHS.length] * grown;
        bar.visible = grown > 0 && y <= L.top + 0.01;
        bar.scale.set(Math.max(0.001, len), 0.8 + 0.4 * level, 1);
        bar.position.set(-L.span / 2 + len / 2, y, 0.02);
      });
      const row = Math.min(ROWS - 1, Math.floor(typed));
      const at = clamp01(typed - row);
      cursor.position.set(-L.span / 2 + 0.05 + L.span * LENGTHS[row % LENGTHS.length] * at, L.top - (row - scroll) * GAP, 0.03);
      cursor.visible = local * 3 % 1 < 0.65;
    },
  },
};
