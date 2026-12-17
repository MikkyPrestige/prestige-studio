import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP28 tile types: a mini-app window, text, an image, a QR code and a social post, each with its own picture.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const SLOTS = [
  { x: -0.72, y: 1.55, w: 1.36, h: 0.75, from: [-3.2, 1.55] },
  { x: 0.72, y: 1.55, w: 1.36, h: 0.75, from: [3.2, 1.55] },
  { x: -0.72, y: 0.7, w: 1.36, h: 0.75, from: [-3.2, 0.7] },
  { x: 0.72, y: 0.7, w: 1.36, h: 0.75, from: [3.2, 0.7] },
  { x: 0, y: 0, w: 2.8, h: 0.3, from: [3.4, 0] },
];

function mark(rig, parent, geo, mat, x, y, z = 0.07) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function buildTileTypes(rig) {
  rig.tileTypesGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  rig.ttTiles = SLOTS.map((s) => {
    const tile = new THREE.Group();
    const frameGeo = new THREE.BoxGeometry(s.w, s.h, 0.08);
    const frame = new THREE.Mesh(frameGeo, rig.obsidianMat);
    frame.add(rig.bodyEdges(frameGeo));
    tile.add(frame);
    tile.userData.slot = s;
    return tile;
  });
  const [app, text, image, qr, social] = rig.ttTiles;

  // Mini-app: a small window with a title bar and a spinning core.
  const winGeo = new THREE.BoxGeometry(0.9, 0.48, 0.05);
  const win = mark(rig, app, winGeo, rig.obsidianMat, 0, -0.02);
  win.add(rig.bodyEdges(winGeo));
  mark(rig, app, new THREE.BoxGeometry(0.9, 0.08, 0.06), lit, 0, 0.2);
  rig.ttCore = mark(rig, app, new THREE.OctahedronGeometry(0.12, 0), glow, 0, -0.04, 0.1);

  // Text: three lines of different length.
  rig.ttLines = [[0.9, 0.2], [0.65, 0], [0.8, -0.2]].map(([w, y]) => mark(rig, text, new THREE.BoxGeometry(w, 0.08, 0.06), glow, 0, y));

  // Image: a frame with a sun and a mountain.
  const picGeo = new THREE.BoxGeometry(0.9, 0.5, 0.05);
  const pic = mark(rig, image, picGeo, rig.obsidianMat, 0, 0);
  pic.add(rig.bodyEdges(picGeo));
  rig.ttSun = mark(rig, image, new THREE.OctahedronGeometry(0.08, 0), lit, -0.25, 0.1, 0.1);
  const peak = mark(rig, image, new THREE.ConeGeometry(0.26, 0.28, 3), glow, 0.15, -0.06, 0.1);
  peak.rotation.z = 0;

  // QR code: a 3 x 3 pattern, one cell flickers.
  const cell = new THREE.BoxGeometry(0.15, 0.15, 0.06);
  rig.ttQr = [];
  [[1, 1, 0], [0, 1, 1], [1, 0, 1]].forEach((row, r) => row.forEach((on, c) => {
    if (!on) return;
    rig.ttQr.push(mark(rig, qr, cell, glow, (c - 1) * 0.2, (1 - r) * 0.2));
  }));

  // Social post: an avatar dot and two lines.
  mark(rig, social, new THREE.IcosahedronGeometry(0.09, 0), lit, -1.1, 0);
  mark(rig, social, new THREE.BoxGeometry(1.6, 0.07, 0.05), glow, 0.1, 0.05);
  mark(rig, social, new THREE.BoxGeometry(1.0, 0.07, 0.05), glow, -0.2, -0.07);

  rig.tileTypesGroup.add(...rig.ttTiles);

  const mainBadge = rig._registerBadge("TILE TYPES", "primary");
  mainBadge.sprite.position.set(0, -0.55, 0.4);
  const listBadge = rig._registerBadge("MINI-APPS, TEXT, IMAGES, QR", "secondary");
  listBadge.sprite.position.set(0, -1.1, 0.3);
  rig.tileTypesGroup.add(mainBadge.sprite, listBadge.sprite);
  rig.tileTypesBadges = [
    { badge: mainBadge, defaultText: "TILE TYPES" },
    { badge: listBadge, defaultText: "MINI-APPS, TEXT, IMAGES, QR" },
  ];
}

export const parts = [
  { name: "TileTypes", group: "tileTypesGroup", build: buildTileTypes },
];

export const entries = {
  TILE_TYPES: {
    category: "lukso",
    summary: "Five tiles slide in, each drawn as a different kind: mini-app window, text, image, QR code and social post.",
    params: [
      `${BADGE_NOTE}. label: "TILE TYPES"; labels: "MINI-APPS, TEXT, IMAGES, QR"`,
    ],
    update(rig, { u, t, params }) {
      rig.tileTypesGroup.visible = true;
      rig._applyBadgeOverrides(rig.tileTypesBadges, params);

      rig.ttTiles.forEach((tile, i) => {
        const s = tile.userData.slot;
        const k = easeInOutCubic((u - 0.04 - i * 0.12) / 0.25);
        tile.position.set(THREE.MathUtils.lerp(s.from[0], s.x, k), THREE.MathUtils.lerp(s.from[1], s.y, k), 0);
      });
      rig.ttCore.rotation.y = t * 1.6;
      rig.ttCore.rotation.x = t * 1.1;
      rig.ttLines.forEach((l, i) => { l.scale.x = 0.9 + 0.1 * Math.sin(t * 2 + i * 1.7); });
      rig.ttSun.position.y = 0.1 + 0.03 * Math.sin(t * 1.5);
      const on = Math.floor(t * 2) % 2 === 0;
      rig.ttQr.forEach((c, i) => { c.visible = i !== 2 || on; });
    },
  },
};
