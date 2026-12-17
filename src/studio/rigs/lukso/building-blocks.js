import * as THREE from "three";
import { easeInOutCubic, easeOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LYX is the coin; LSP standards are the building blocks. A coin on the left, a brick wall assembling on the right.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const COIN_POS = [-1.15, 1.05];
// [x, y, width] of each block: three on the bottom row, two in the middle, one on top.
const BLOCKS = [
  [0.1, 0.5, 0.5], [0.7, 0.5, 0.5], [1.3, 0.5, 0.5],
  [0.4, 0.95, 0.72], [1.0, 0.95, 0.5],
  [0.75, 1.4, 1.3],
];

function buildBuildingBlocks(rig) {
  rig.blocksGroup.visible = false;

  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 22);
  rig.bbCoin = new THREE.Mesh(coinGeo, rig.obsidianMat);
  rig.bbCoin.add(rig.bodyEdges(coinGeo));
  rig.bbCoin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 22), rig.tintMat(SURFACE_GLOW)));
  rig.bbCoin.position.set(COIN_POS[0], COIN_POS[1], 0);

  rig.bbBlocks = BLOCKS.map(([x, y, w], i) => {
    const geo = new THREE.BoxGeometry(w - 0.06, 0.4, 0.2);
    const block = new THREE.Mesh(geo, rig.obsidianMat);
    block.add(rig.bodyEdges(geo));
    // A stud on top so the blocks read as bricks that snap together.
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), rig.tintMat(i % 2 ? SURFACE_GLOW : SOLID_LIT));
    stud.position.set(0, 0.0, 0.14);
    stud.rotation.x = Math.PI / 2;
    block.add(stud);
    block.userData.home = new THREE.Vector3(x, y, 0);
    block.userData.i = i;
    return block;
  });

  rig.blocksGroup.add(rig.bbCoin, ...rig.bbBlocks);

  const coinBadge = rig._registerBadge("LYX COIN", "primary");
  coinBadge.sprite.position.set(0, -0.35, 0.4);
  const lspBadge = rig._registerBadge("LSP STANDARDS", "secondary");
  lspBadge.sprite.position.set(0, -0.95, 0.3);
  rig.blocksGroup.add(coinBadge.sprite, lspBadge.sprite);
  rig.blocksBadges = [
    { badge: coinBadge, defaultText: "LYX COIN" },
    { badge: lspBadge, defaultText: "LSP STANDARDS" },
  ];
}

export const parts = [
  { name: "BuildingBlocks", group: "blocksGroup", build: buildBuildingBlocks },
];

export const entries = {
  BUILDING_BLOCKS: {
    category: "lukso",
    summary: "One coin turns on the left while six studded blocks drop in and snap together into a wall on the right.",
    params: [
      `${BADGE_NOTE}. label: "LYX COIN"; labels: "LSP STANDARDS"`,
    ],
    update(rig, { u, t, params }) {
      rig.blocksGroup.visible = true;
      rig._applyBadgeOverrides(rig.blocksBadges, params);

      rig.bbCoin.scale.setScalar(Math.max(0.001, easeInOutCubic(u / 0.15)));
      // The coin wobbles face-on and never turns edge-on to the viewer
      rig.bbCoin.rotation.set(Math.PI / 2 + 0.25 * Math.sin(t * 1.3), 0.45 * Math.sin(t * 0.9), 0);

      // Blocks fall in one after another from above and settle in place.
      rig.bbBlocks.forEach((b) => {
        const k = clamp01((u - 0.18 - b.userData.i * 0.1) / 0.22);
        const drop = 1 - easeOutCubic(k);
        b.position.set(b.userData.home.x, b.userData.home.y + 0.9 * drop, 0);
        b.scale.setScalar(Math.max(0.001, clamp01(k * 4)));
      });
    },
  },
};
