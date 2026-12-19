import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP5 also keeps one map entry per asset address. The entry stores the asset's interface ID (its type) and its place
// in the list, and the map key helps prevent adding the same address twice. A list of three chips on the left is linked
// to three map entries on the right; each entry has a type tag and an index mark. Then a candidate chip for an address
// that is already listed rises toward the list from below: its map entry pulses, and the candidate stops short and goes
// dim. The list stays at three.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const LIST_X = -0.5;
const MAP_X = 0.85;
const ROW_Y = [1.95, 1.58, 1.21];
const KINDS = ["token", "nft", "token"];
const DUP_ROW = 2;
const CAND = { fromY: 0.62, toY: 0.88, win: [0.5, 0.68] };

function buildAssetMap(rig) {
  rig.assetMapGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.4);

  const mark = (kind, mat) => (kind === "token"
    ? new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 14), mat)
    : new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), mat));

  const chipGeo = new THREE.BoxGeometry(0.6, 0.2, 0.05);
  const makeChip = (kind, mat, y) => {
    const chip = new THREE.Mesh(chipGeo, rig.obsidianMat);
    chip.add(rig.bodyEdges(chipGeo));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.03), mat);
    bar.position.set(0.09, 0, 0.04);
    const m = mark(kind, mat);
    m.position.set(-0.2, 0, 0.04);
    chip.add(bar, m);
    chip.position.set(LIST_X, y, 0.02);
    return chip;
  };
  rig.ampChips = ROW_Y.map((y, i) => makeChip(KINDS[i], lit, y));

  // The map entries: a type tag (the interface ID) on the left, an index mark (a short bar) on the right.
  const entryGeo = new THREE.BoxGeometry(0.7, 0.24, 0.05);
  rig.ampEntries = ROW_Y.map((y, i) => {
    const e = new THREE.Mesh(entryGeo, rig.obsidianMat);
    e.add(rig.bodyEdges(entryGeo));
    const tag = mark(KINDS[i], glow);
    tag.position.set(-0.22, 0, 0.04);
    const idx = new THREE.Mesh(new THREE.BoxGeometry(0.06 + 0.05 * i, 0.05, 0.03), lit);
    idx.position.set(0.18, 0, 0.04);
    e.add(tag, idx);
    e.position.set(MAP_X, y, 0.02);
    return e;
  });
  // One link per row, chip to entry.
  const linkX0 = LIST_X + 0.34;
  const linkX1 = MAP_X - 0.38;
  rig.ampLinks = ROW_Y.map((y) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(1, 0.025, 0.025), dim);
    l.scale.x = linkX1 - linkX0;
    l.position.set((linkX0 + linkX1) / 2, y, -0.02);
    return l;
  });

  // The candidate: a chip for an address already in the list (same kind as the bottom chip), lit while it moves and
  // replaced by a dim twin once it has stopped.
  rig.ampCand = makeChip(KINDS[DUP_ROW], lit, CAND.fromY);
  rig.ampCandDim = makeChip(KINDS[DUP_ROW], dim, CAND.toY);
  rig.ampCand.scale.setScalar(0.8);
  rig.ampCandDim.scale.setScalar(0.8);

  // The matching entry's pulse ring.
  rig.ampPing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 28), glow);
  rig.ampPing.position.set(MAP_X, ROW_Y[DUP_ROW], 0.12);

  rig.assetMapGroup.add(...rig.ampChips, ...rig.ampEntries, ...rig.ampLinks, rig.ampCand, rig.ampCandDim, rig.ampPing);

  const mainBadge = rig._registerBadge("MAP KEY PER ASSET", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("TYPE TAG, NO DUPLICATES", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.assetMapGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.assetMapBadges = [
    { badge: mainBadge, defaultText: "MAP KEY PER ASSET" },
    { badge: subBadge, defaultText: "TYPE TAG, NO DUPLICATES" },
  ];
}

export const parts = [
  { name: "AssetMap", group: "assetMapGroup", build: buildAssetMap },
];

export const entries = {
  ASSET_MAP: {
    category: "lukso",
    summary: "A list of three address chips linked to three map entries, each with a type tag and an index mark. A candidate chip for an address already listed rises toward the list; its map entry pulses and the candidate stops short and goes dim, so the list stays at three.",
    params: [
      `${BADGE_NOTE}. label: "MAP KEY PER ASSET"; labels: "TYPE TAG, NO DUPLICATES"`,
    ],
    update(rig, { u, params }) {
      rig.assetMapGroup.visible = true;
      rig._applyBadgeOverrides(rig.assetMapBadges, params);

      ROW_Y.forEach((_, i) => {
        const t0 = 0.08 + i * 0.1;
        rig.ampChips[i].scale.setScalar(pop((u - t0) / 0.1));
        rig.ampEntries[i].scale.setScalar(pop((u - t0 - 0.06) / 0.1));
        rig.ampLinks[i].scale.y = pop((u - t0 - 0.1) / 0.08);
      });

      // The candidate rises, stops short of the list, and is replaced by a dim twin.
      const k = (u - CAND.win[0]) / (CAND.win[1] - CAND.win[0]);
      rig.ampCand.visible = k > 0 && k < 1;
      if (rig.ampCand.visible) {
        rig.ampCand.position.set(LIST_X, lerp(CAND.fromY, CAND.toY, easeInOutCubic(k)), 0.1);
      }
      rig.ampCandDim.visible = k >= 1;
      // The matching entry pulses as the candidate arrives.
      const ping = clamp01((u - CAND.win[1] + 0.04) / 0.14);
      rig.ampPing.visible = ping > 0 && ping < 1;
      rig.ampPing.scale.setScalar(lerp(0.6, 1.4, easeInOutCubic(ping)));
    },
  },
};
