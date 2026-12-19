import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP5: a profile keeps a list of every token and NFT it owns, in its own storage. A profile block on the left is
// linked to a list frame on the right, and address chips fill the list one after another. A chip has a ring mark
// for a token or a diamond mark for an NFT.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const PROFILE_X = -0.95;
const LIST_X = 0.7;
const ROW_Y = [1.9, 1.55, 1.2, 0.85];
const MID_Y = (ROW_Y[0] + ROW_Y[3]) / 2;
const KINDS = ["token", "nft", "token", "nft"];
const FIRST = 0.3;
const STEP = 0.12;

function buildOwnedList(rig) {
  rig.ownedListGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.62, 0.66, 0.16);
  rig.oltProfile = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.oltProfile.add(rig.bodyEdges(blockGeo));
  const core = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow);
  core.position.z = 0.12;
  rig.oltProfile.add(core);
  rig.oltProfile.position.set(PROFILE_X, MID_Y, 0);

  // The list frame: an outlined slab behind the chips.
  const frameGeo = new THREE.BoxGeometry(0.86, ROW_Y[0] - ROW_Y[3] + 0.4, 0.05);
  rig.oltFrame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  rig.oltFrame.add(rig.bodyEdges(frameGeo));
  rig.oltFrame.position.set(LIST_X, MID_Y, -0.05);

  const x0 = PROFILE_X + 0.36;
  const x1 = LIST_X - 0.46;
  rig.oltRail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
  rig.oltRail.scale.x = x1 - x0;
  rig.oltRail.position.set((x0 + x1) / 2, MID_Y, -0.02);

  const chipGeo = new THREE.BoxGeometry(0.66, 0.2, 0.05);
  rig.oltChips = ROW_Y.map((y, i) => {
    const chip = new THREE.Mesh(chipGeo, rig.obsidianMat);
    chip.add(rig.bodyEdges(chipGeo));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.03), lit);
    bar.position.set(0.1, 0, 0.04);
    chip.add(bar);
    const mark = KINDS[i] === "token"
      ? new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 14), lit)
      : new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lit);
    mark.position.set(-0.22, 0, 0.04);
    chip.add(mark);
    chip.position.set(LIST_X, y, 0.02);
    return chip;
  });

  rig.ownedListGroup.add(rig.oltProfile, rig.oltFrame, rig.oltRail, ...rig.oltChips);

  const mainBadge = rig._registerBadge("RECEIVED ASSETS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("LSP5 LIST", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.ownedListGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.ownedListBadges = [
    { badge: mainBadge, defaultText: "RECEIVED ASSETS" },
    { badge: subBadge, defaultText: "LSP5 LIST" },
  ];
}

export const parts = [
  { name: "OwnedList", group: "ownedListGroup", build: buildOwnedList },
];

export const entries = {
  OWNED_LIST: {
    category: "lukso",
    summary: "A profile block linked to a list frame. Address chips fill the list one after another, each with a ring mark for a token or a diamond mark for an NFT.",
    params: [
      `${BADGE_NOTE}. label: "RECEIVED ASSETS"; labels: "LSP5 LIST"`,
    ],
    update(rig, { u, params }) {
      rig.ownedListGroup.visible = true;
      rig._applyBadgeOverrides(rig.ownedListBadges, params);

      rig.oltProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.oltFrame.scale.setScalar(pop((u - 0.1) / 0.1));
      rig.oltRail.scale.y = pop((u - 0.18) / 0.08);
      rig.oltChips.forEach((chip, i) => {
        const k = (u - (FIRST + i * STEP)) / 0.1;
        chip.visible = k > 0;
        chip.scale.setScalar(pop(k));
      });
    },
  },
};
