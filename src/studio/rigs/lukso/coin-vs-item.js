import * as THREE from "three";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP7 vs LSP8: identical coins that split and merge on one side, one faceted, serial-tagged item on the other.
const COINS = 4;
const COIN_X = -0.95;
const ITEM_X = 0.95;
const BASE_Y = 0.9;

function buildCoinVsItem(rig) {
  rig.coinVsItemGroup.visible = false;

  // Each coin is an outlined disc with a lit face, so a stack reads as separate coins, not one blob.
  const coinGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.1, 20);
  const faceGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 20);
  rig.cvCoins = Array.from({ length: COINS }, () => {
    const coin = new THREE.Mesh(coinGeo, rig.obsidianMat);
    coin.add(rig.bodyEdges(coinGeo));
    coin.add(new THREE.Mesh(faceGeo, rig.tintMat(SURFACE_GLOW)));
    rig.coinVsItemGroup.add(coin);
    return coin;
  });

  const itemGeo = new THREE.DodecahedronGeometry(0.62, 0);
  rig.cvItem = new THREE.Mesh(itemGeo, rig.obsidianMat);
  rig.cvItem.add(rig.bodyEdges(itemGeo));
  rig.cvItem.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), rig.tintMat(SOLID_LIT)));
  rig.cvItem.position.set(ITEM_X, BASE_Y + 0.25, 0);
  rig.coinVsItemGroup.add(rig.cvItem);

  // The serial tag: a small plate with a bar pattern no other item shares.
  const plateGeo = new THREE.BoxGeometry(0.9, 0.34, 0.05);
  const plate = new THREE.Mesh(plateGeo, rig.obsidianMat);
  plate.add(rig.bodyEdges(plateGeo));
  [-0.3, -0.12, 0.06, 0.3].forEach((x, i) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(i % 2 ? 0.05 : 0.1, 0.18, 0.06), rig.tintMat(SOLID_LIT));
    bar.position.set(x, 0, 0.03);
    plate.add(bar);
  });
  plate.position.set(ITEM_X, BASE_Y - 0.95, 0);
  rig.coinVsItemGroup.add(plate);

  const mainBadge = rig._registerBadge("LSP7 COINS", "primary");
  mainBadge.sprite.position.set(0, -0.55, 0.4);
  const itemBadge = rig._registerBadge("LSP8 UNIQUE ITEM", "secondary");
  itemBadge.sprite.position.set(0, -1.1, 0.3);
  rig.coinVsItemGroup.add(mainBadge.sprite, itemBadge.sprite);
  rig.coinVsItemBadges = [
    { badge: mainBadge, defaultText: "LSP7 COINS" },
    { badge: itemBadge, defaultText: "LSP8 UNIQUE ITEM" },
  ];
}

export const parts = [
  { name: "CoinVsItem", group: "coinVsItemGroup", build: buildCoinVsItem },
];

export const entries = {
  COIN_VS_ITEM: {
    category: "lukso",
    summary: "Identical coins split apart and merge back on one side; one faceted, serial-tagged item stays whole on the other.",
    params: [
      `${BADGE_NOTE}. label: "LSP7 COINS"; labels: "LSP8 UNIQUE ITEM"`,
    ],
    update(rig, { u, t, params }) {
      rig.coinVsItemGroup.visible = true;
      rig._applyBadgeOverrides(rig.coinVsItemBadges, params);

      // Two full split-and-merge breaths in a cue: 0 = one pile, 1 = two piles.
      const split = 0.5 - 0.5 * Math.cos(2 * Math.PI * Math.min(1, u) * 2);
      rig.cvCoins.forEach((coin, i) => {
        const pile = i % 2 ? 1 : -1;
        const row = Math.floor(i / 2);
        const stackY = BASE_Y + 0.2 + (i - (COINS - 1) / 2) * 0.22;
        const pileY = BASE_Y + 0.2 + (row - 0.5) * 0.22;
        coin.position.set(
          COIN_X + pile * 0.5 * split,
          THREE.MathUtils.lerp(stackY, pileY, split),
          0,
        );
        coin.rotation.x = 0.45;
        coin.rotation.y = t * 0.6;
      });

      rig.cvItem.rotation.y = t * 0.7;
      rig.cvItem.rotation.x = 0.35;
    },
  },
};
