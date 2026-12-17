import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// After recovery nothing moves: the address tag, the assets and the history line are exactly what they were.
// The history line runs straight through the moment of the key swap, unbroken.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const LINE_X0 = -1.6;
const LINE_X1 = 1.6;
const LINE_Y = 0.5;
const EVENTS = [-1.3, -0.85, -0.4, 0.55, 1.0, 1.4]; // the history dots
const SWAP_X = 0.08; // the moment of the swap, between the older and newer events

function buildSameAddress(rig) {
  rig.sameAddressGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The address: a tag of eight blocks.
  const tagGeo = new THREE.BoxGeometry(2.5, 0.34, 0.08);
  rig.saTag = new THREE.Mesh(tagGeo, rig.obsidianMat);
  rig.saTag.add(rig.bodyEdges(tagGeo));
  [-0.98, -0.7, -0.42, -0.14, 0.14, 0.42, 0.7, 0.98].forEach((x, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.05), i % 3 ? glow : lit);
    b.position.set(x, 0, 0.06);
    rig.saTag.add(b);
  });
  rig.saTag.position.set(0, 1.95, 0);

  // The assets: a coin, a faceted item and a tile, resting in a row.
  const coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.07, 18);
  rig.saCoin = new THREE.Mesh(coinGeo, rig.obsidianMat);
  rig.saCoin.add(rig.bodyEdges(coinGeo));
  rig.saCoin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 18), glow));
  rig.saCoin.rotation.x = Math.PI / 2;
  rig.saCoin.position.set(-0.8, 1.3, 0);
  const itemGeo = new THREE.DodecahedronGeometry(0.22, 0);
  rig.saItem = new THREE.Mesh(itemGeo, rig.obsidianMat);
  rig.saItem.add(rig.bodyEdges(itemGeo));
  rig.saItem.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit));
  rig.saItem.position.set(0, 1.3, 0);
  const tileGeo = new THREE.BoxGeometry(0.42, 0.34, 0.06);
  rig.saTile = new THREE.Mesh(tileGeo, rig.obsidianMat);
  rig.saTile.add(rig.bodyEdges(tileGeo));
  rig.saTile.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), glow));
  rig.saTile.children[1].position.z = 0.06;
  rig.saTile.position.set(0.8, 1.3, 0);

  // The history: a line that is drawn left to right, dots for past events, and the swap marker.
  rig.saLine = new THREE.Mesh(new THREE.BoxGeometry(LINE_X1 - LINE_X0, 0.035, 0.035), lit);
  rig.saDots = EVENTS.map((x) => {
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), glow);
    d.position.set(x, LINE_Y, 0.05);
    d.userData.x = x;
    return d;
  });
  rig.saSwap = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.45, 0.035), lit);
  const up = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 3), lit);
  up.position.set(0.1, 0.12, 0);
  up.rotation.z = -Math.PI / 2;
  const down = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 3), lit);
  down.position.set(-0.1, -0.12, 0);
  down.rotation.z = Math.PI / 2;
  rig.saSwap.add(stem, up, down);
  rig.saSwap.position.set(SWAP_X, LINE_Y, 0.08);

  rig.sameAddressGroup.add(rig.saTag, rig.saCoin, rig.saItem, rig.saTile, rig.saLine, ...rig.saDots, rig.saSwap);

  const mainBadge = rig._registerBadge("SAME ADDRESS", "primary");
  mainBadge.sprite.position.set(0, -0.3, 0.4);
  const keepBadge = rig._registerBadge("SAME ASSETS, SAME HISTORY", "secondary");
  keepBadge.sprite.position.set(0, -0.9, 0.3);
  rig.sameAddressGroup.add(mainBadge.sprite, keepBadge.sprite);
  rig.sameAddressBadges = [
    { badge: mainBadge, defaultText: "SAME ADDRESS" },
    { badge: keepBadge, defaultText: "SAME ASSETS, SAME HISTORY" },
  ];
}

export const parts = [
  { name: "SameAddress", group: "sameAddressGroup", build: buildSameAddress },
];

export const entries = {
  SAME_ADDRESS: {
    category: "lukso",
    summary: "An address tag, three assets and a history line that runs unbroken through the key-swap marker: nothing changes.",
    params: [
      `${BADGE_NOTE}. label: "SAME ADDRESS"; labels: "SAME ASSETS, SAME HISTORY"`,
    ],
    update(rig, { u, t, params }) {
      rig.sameAddressGroup.visible = true;
      rig._applyBadgeOverrides(rig.sameAddressBadges, params);

      rig.saTag.scale.setScalar(pop(u / 0.15));
      [rig.saCoin, rig.saItem, rig.saTile].forEach((a, i) => a.scale.setScalar(pop((u - 0.15 - i * 0.06) / 0.1)));
      rig.saCoin.rotation.z = t * 0.6;
      rig.saItem.rotation.y = t * 0.7;

      // The line is drawn from left to right; each dot, and the swap marker, appear as the line reaches them.
      const draw = clamp01((u - 0.4) / 0.4);
      const reached = (x) => (x - LINE_X0) / (LINE_X1 - LINE_X0);
      rig.saLine.scale.x = Math.max(0.001, draw);
      rig.saLine.position.set(LINE_X0 + ((LINE_X1 - LINE_X0) * draw) / 2, LINE_Y, 0);
      rig.saDots.forEach((d) => d.scale.setScalar(pop((draw - reached(d.userData.x)) / 0.05 + 0.001)));
      rig.saSwap.scale.setScalar(pop((draw - reached(SWAP_X)) / 0.05 + 0.001));
    },
  },
};
