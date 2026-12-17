import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP26: every address gets two lists. A profile sits in the middle. On the left, the list of who it follows
// (arrows leave the profile); on the right, the list of who follows it (arrows point at the profile). The lists
// have different lengths on purpose, so they read as two separate lists.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const FOLLOWS = 3;
const FOLLOWERS = 4;
const COL_X = 0.92;
const ROW_Y = (i) => 1.95 - i * 0.25;
const CENTER = [0, 1.6];

function buildTwoLists(rig) {
  rig.twoListsGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const coreGeo = new THREE.DodecahedronGeometry(0.26, 0);
  rig.tlCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.tlCore.add(rig.bodyEdges(coreGeo));
  rig.tlCore.position.set(CENTER[0], CENTER[1], 0);

  const rowGeo = new THREE.BoxGeometry(0.56, 0.15, 0.06);
  const row = (x, y, mat) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(rowGeo, rig.obsidianMat);
    body.add(rig.bodyEdges(rowGeo));
    const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), mat);
    dot.position.set(-0.2, 0, 0.06);
    g.add(body, dot);
    g.position.set(x, y, 0);
    return g;
  };
  rig.tlFollows = Array.from({ length: FOLLOWS }, (_, i) => row(-COL_X, ROW_Y(i) - 0.1, glow));
  rig.tlFollowers = Array.from({ length: FOLLOWERS }, (_, i) => row(COL_X, ROW_Y(i), lit));

  // Arrows: both point along -x. On the left that is away from the profile; on the right it is toward it.
  const arrowGeo = new THREE.ConeGeometry(0.09, 0.22, 4);
  rig.tlArrowOut = new THREE.Mesh(arrowGeo, glow);
  rig.tlArrowOut.rotation.z = Math.PI / 2;
  rig.tlArrowOut.position.set(-0.48, CENTER[1], 0.05);
  rig.tlArrowIn = new THREE.Mesh(arrowGeo, lit);
  rig.tlArrowIn.rotation.z = Math.PI / 2;
  rig.tlArrowIn.position.set(0.48, CENTER[1], 0.05);

  rig.twoListsGroup.add(rig.tlCore, ...rig.tlFollows, ...rig.tlFollowers, rig.tlArrowOut, rig.tlArrowIn);

  const mainBadge = rig._registerBadge("FOLLOWS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("FOLLOWERS", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.twoListsGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.twoListsBadges = [
    { badge: mainBadge, defaultText: "FOLLOWS" },
    { badge: subBadge, defaultText: "FOLLOWERS" },
  ];
}

export const parts = [
  { name: "TwoLists", group: "twoListsGroup", build: buildTwoLists },
];

export const entries = {
  TWO_LISTS: {
    category: "lukso",
    summary: "A profile in the middle. The follows list (three rows, arrows leaving the profile) builds on the left first; then the followers list (four rows, arrows pointing at the profile) on the right.",
    params: [
      `${BADGE_NOTE}. label: "FOLLOWS"; labels: "FOLLOWERS"`,
    ],
    update(rig, { u, t, params }) {
      rig.twoListsGroup.visible = true;
      rig._applyBadgeOverrides(rig.twoListsBadges, params);

      rig.tlCore.scale.setScalar(pop((u - 0.04) / 0.12));
      rig.tlCore.rotation.y = t * 0.5;

      rig.tlArrowOut.scale.setScalar(pop((u - 0.2) / 0.08));
      rig.tlFollows.forEach((r, i) => r.scale.setScalar(pop((u - 0.26 - i * 0.07) / 0.08)));
      rig.tlArrowIn.scale.setScalar(pop((u - 0.52) / 0.08));
      rig.tlFollowers.forEach((r, i) => r.scale.setScalar(pop((u - 0.58 - i * 0.07) / 0.08)));

      // Once both are in, the arrows breathe so the direction reads.
      const settle = clamp01((u - 0.86) / 0.06);
      const sway = 0.04 * Math.sin(t * 3) * settle;
      rig.tlArrowOut.position.x = -0.48 - sway;
      rig.tlArrowIn.position.x = 0.48 - sway;
    },
  },
};
