import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP26 reads: two counters (followers, following) tick up cell by cell on the right; on the left a long list of
// nine rows is read out one page of three rows at a time by a window that steps down the list.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const ROWS = 9;
const PAGE = 3;
const LIST_X = -0.6;
const ROW_Y = (i) => 2.1 - i * 0.17;
const FOLLOWER_CELLS = 6;
const FOLLOWING_CELLS = 4;
const CELL_BASE = 0.8;
const CELL_PITCH = 0.15;
const COUNTER_X = [0.55, 1.0];

// Which page the window is on, as a number: 0 until 0.5, 1 from 0.58 to 0.72, 2 from 0.8, easing between.
const pagePos = (u) => easeInOutCubic(clamp01((u - 0.5) / 0.08)) + easeInOutCubic(clamp01((u - 0.72) / 0.08));

function buildFollowCounts(rig) {
  rig.followCountsGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const rowGeo = new THREE.BoxGeometry(0.7, 0.12, 0.05);
  rig.cnRows = Array.from({ length: ROWS }, (_, i) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(rowGeo, rig.obsidianMat);
    body.add(rig.bodyEdges(rowGeo));
    const fill = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.04), lit);
    fill.position.z = 0.05;
    fill.visible = false;
    g.add(body, fill);
    g.userData.fill = fill;
    g.position.set(LIST_X, ROW_Y(i), 0);
    return g;
  });

  // The page window: an outline round three rows.
  const winGeo = new THREE.BoxGeometry(0.86, PAGE * 0.17 + 0.04, 0.03);
  rig.cnWindow = new THREE.Mesh(winGeo, rig.obsidianMat);
  rig.cnWindow.add(rig.bodyEdges(winGeo));
  rig.cnWindow.position.set(LIST_X, (ROW_Y(0) + ROW_Y(PAGE - 1)) / 2, 0.04);

  // Two counters, each a stack of cells; followers is taller than following so they read as two numbers.
  const cellGeo = new THREE.BoxGeometry(0.3, 0.1, 0.05);
  const stack = (x, n, mat) => Array.from({ length: n }, (_, i) => {
    const c = new THREE.Mesh(cellGeo, mat);
    c.position.set(x, CELL_BASE + i * CELL_PITCH, 0);
    return c;
  });
  rig.cnFollowerCells = stack(COUNTER_X[0], FOLLOWER_CELLS, lit);
  rig.cnFollowingCells = stack(COUNTER_X[1], FOLLOWING_CELLS, glow);
  const base = new THREE.BoxGeometry(0.9, 0.03, 0.04);
  rig.cnBase = new THREE.Mesh(base, rig.obsidianMat);
  rig.cnBase.add(rig.bodyEdges(base));
  rig.cnBase.position.set((COUNTER_X[0] + COUNTER_X[1]) / 2, CELL_BASE - 0.1, 0);

  rig.followCountsGroup.add(...rig.cnRows, rig.cnWindow, ...rig.cnFollowerCells, ...rig.cnFollowingCells, rig.cnBase);

  const mainBadge = rig._registerBadge("COUNTS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("PAGED LIST", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.followCountsGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.followCountsBadges = [
    { badge: mainBadge, defaultText: "COUNTS" },
    { badge: subBadge, defaultText: "PAGED LIST" },
  ];
}

export const parts = [
  { name: "FollowCounts", group: "followCountsGroup", build: buildFollowCounts },
];

export const entries = {
  FOLLOW_COUNTS: {
    category: "lukso",
    summary: "Two counters tick up cell by cell (followers taller than following) while a window steps down a nine-row list one page of three rows at a time, lighting the rows it is on.",
    params: [
      `${BADGE_NOTE}. label: "COUNTS"; labels: "PAGED LIST"`,
    ],
    update(rig, { u, t, params }) {
      rig.followCountsGroup.visible = true;
      rig._applyBadgeOverrides(rig.followCountsBadges, params);

      rig.cnBase.scale.setScalar(pop((u - 0.04) / 0.08));
      rig.cnRows.forEach((r, i) => r.scale.setScalar(pop((u - 0.06 - i * 0.025) / 0.06)));
      rig.cnFollowerCells.forEach((c, i) => c.scale.setScalar(pop((u - 0.12 - i * 0.05) / 0.05)));
      rig.cnFollowingCells.forEach((c, i) => c.scale.setScalar(pop((u - 0.18 - i * 0.05) / 0.05)));

      // The window arrives once the list is in, then steps down a page at a time.
      const shown = u > 0.36;
      rig.cnWindow.visible = shown;
      rig.cnWindow.scale.setScalar(pop((u - 0.36) / 0.06));
      const pos = pagePos(u);
      rig.cnWindow.position.y = (ROW_Y(0) + ROW_Y(PAGE - 1)) / 2 - pos * PAGE * 0.17;
      const page = Math.round(pos);
      rig.cnRows.forEach((r, i) => {
        r.userData.fill.visible = shown && Math.floor(i / PAGE) === page;
      });
    },
  },
};
