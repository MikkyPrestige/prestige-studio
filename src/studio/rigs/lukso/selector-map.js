import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP17 storage: the profile keeps one entry per extended function in its own storage. A table of three rows: each row
// holds a function id (a small chip with its own bar pattern) that points across to its extension. The three
// extensions are different shapes so they read as different modules. Once all three are in, a packet runs along row two.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const TABLE_X = -0.9;
const ROW_Y = [2.0, 1.55, 1.1];
const EXT_X = 1.0;
const PATTERNS = [[0.3], [0.3, 0.2], [0.3, 0.3, 0.1]]; // bar widths per chip

function buildSelectorMap(rig) {
  rig.selectorMapGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const tableGeo = new THREE.BoxGeometry(0.85, 1.35, 0.08);
  rig.smTable = new THREE.Mesh(tableGeo, rig.obsidianMat);
  rig.smTable.add(rig.bodyEdges(tableGeo));
  rig.smTable.position.set(TABLE_X, 1.55, -0.04);

  const chipGeo = new THREE.BoxGeometry(0.6, 0.26, 0.05);
  rig.smChips = ROW_Y.map((y, i) => {
    const c = new THREE.Mesh(chipGeo, rig.obsidianMat);
    c.add(rig.bodyEdges(chipGeo));
    PATTERNS[i].forEach((w, j) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.04), glow);
      b.position.set(-0.2 + w / 2, 0.065 - j * 0.07, 0.04);
      c.add(b);
    });
    c.position.set(TABLE_X, y, 0.03);
    return c;
  });

  // Connectors start at the table's right edge and grow out to each extension.
  const x0 = TABLE_X + 0.425;
  const len = EXT_X - 0.3 - x0;
  rig.smLinks = ROW_Y.map((y) => {
    const g = new THREE.Group();
    g.position.set(x0, y, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.03), glow);
    bar.position.x = len / 2;
    g.add(bar);
    g.userData.len = len;
    return g;
  });

  const shapes = [
    new THREE.BoxGeometry(0.4, 0.4, 0.2),
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.DodecahedronGeometry(0.24, 0),
  ];
  rig.smExts = shapes.map((geo, i) => {
    const m = new THREE.Mesh(geo, rig.obsidianMat);
    m.add(rig.bodyEdges(geo));
    m.position.set(EXT_X, ROW_Y[i], 0);
    return m;
  });

  rig.smPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), lit);

  rig.selectorMapGroup.add(rig.smTable, ...rig.smChips, ...rig.smLinks, ...rig.smExts, rig.smPacket);

  const mainBadge = rig._registerBadge("ONE ENTRY PER FUNCTION", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("POINTS TO AN EXTENSION", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.selectorMapGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.selectorMapBadges = [
    { badge: mainBadge, defaultText: "ONE ENTRY PER FUNCTION" },
    { badge: subBadge, defaultText: "POINTS TO AN EXTENSION" },
  ];
}

export const parts = [
  { name: "SelectorMap", group: "selectorMapGroup", build: buildSelectorMap },
];

export const entries = {
  SELECTOR_MAP: {
    category: "lukso",
    summary: "A storage table of three rows, each a function id chip with its own bar pattern; one after another each row links across to its own extension (a box, an octahedron, a dodecahedron). A packet then runs along the second row.",
    params: [
      `${BADGE_NOTE}. label: "ONE ENTRY PER FUNCTION"; labels: "POINTS TO AN EXTENSION"`,
    ],
    update(rig, { u, t, params }) {
      rig.selectorMapGroup.visible = true;
      rig._applyBadgeOverrides(rig.selectorMapBadges, params);

      rig.smTable.scale.setScalar(pop((u - 0.04) / 0.1));
      ROW_Y.forEach((_, i) => {
        const a = 0.16 + i * 0.2;
        rig.smChips[i].scale.setScalar(pop((u - a) / 0.07));
        rig.smLinks[i].scale.x = pop((u - a - 0.06) / 0.08);
        rig.smExts[i].scale.setScalar(pop((u - a - 0.12) / 0.07));
        rig.smExts[i].rotation.y = i === 0 ? 0 : t * 0.4;
      });

      const go = u > 0.8;
      rig.smPacket.visible = go;
      if (go) {
        const phase = (t * 0.8) % 1;
        const x0 = TABLE_X + 0.425;
        rig.smPacket.position.set(x0 + easeInOutCubic(phase) * (EXT_X - 0.3 - x0), ROW_Y[1], 0.06);
        rig.smPacket.rotation.y = t * 4;
      }
    },
  },
};
