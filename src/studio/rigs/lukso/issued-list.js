import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP12 is the other side: a creator profile lists the assets it issued. A trunk with elbow branches leads from the
// creator profile to three issued token blocks of three different shapes. For each asset the order is: branch, then
// block, then an entry in the creator's list on the right, marked with the same shape as the block.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const PROFILE_X = -1.05;
const TRUNK_X = -0.5;
const BLOCK_X = 0.1;
const LIST_X = 1.0;
const ROW_Y = [1.95, 1.6, 1.25];
const MID_Y = ROW_Y[1];
const BRANCH_AT = [0.24, 0.44, 0.64];
const SHAPES = ["octahedron", "cylinder", "dodecahedron"];

function shapeGeo(kind, r) {
  if (kind === "octahedron") return new THREE.OctahedronGeometry(r, 0);
  if (kind === "cylinder") return new THREE.CylinderGeometry(r * 0.8, r * 0.8, r * 1.6, 12);
  return new THREE.DodecahedronGeometry(r, 0);
}

function buildIssuedList(rig) {
  rig.issuedListGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.62, 0.66, 0.16);
  rig.islProfile = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.islProfile.add(rig.bodyEdges(blockGeo));
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), glow);
  core.position.z = 0.12;
  rig.islProfile.add(core);
  rig.islProfile.position.set(PROFILE_X, MID_Y, 0);

  // The trunk: a short stub off the profile, then a vertical run with an elbow branch to each block.
  const stubA = PROFILE_X + 0.34;
  rig.islStub = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
  rig.islStub.scale.x = TRUNK_X - stubA;
  rig.islStub.position.set((stubA + TRUNK_X) / 2, MID_Y, -0.02);
  rig.islTrunk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.03), lit);
  rig.islTrunk.scale.y = ROW_Y[0] - ROW_Y[2];
  rig.islTrunk.position.set(TRUNK_X, MID_Y, -0.02);

  const bx0 = TRUNK_X;
  const bx1 = BLOCK_X - 0.2;
  rig.islBranches = ROW_Y.map((y) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
    b.position.set(bx0, y, -0.02);
    return b;
  });

  const frameGeo = new THREE.BoxGeometry(0.66, ROW_Y[0] - ROW_Y[2] + 0.4, 0.05);
  rig.islFrame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  rig.islFrame.add(rig.bodyEdges(frameGeo));
  rig.islFrame.position.set(LIST_X, MID_Y, -0.05);

  const holderGeo = new THREE.BoxGeometry(0.34, 0.3, 0.08);
  rig.islBlocks = ROW_Y.map((y, i) => {
    const holder = new THREE.Mesh(holderGeo, rig.obsidianMat);
    holder.add(rig.bodyEdges(holderGeo));
    const body = new THREE.Mesh(shapeGeo(SHAPES[i], 0.09), glow);
    body.position.z = 0.07;
    holder.add(body);
    holder.position.set(BLOCK_X, y, 0);
    return holder;
  });

  const chipGeo = new THREE.BoxGeometry(0.5, 0.2, 0.05);
  rig.islChips = ROW_Y.map((y, i) => {
    const chip = new THREE.Mesh(chipGeo, rig.obsidianMat);
    chip.add(rig.bodyEdges(chipGeo));
    const mark = new THREE.Mesh(shapeGeo(SHAPES[i], 0.05), lit);
    mark.position.set(-0.16, 0, 0.04);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.03), lit);
    bar.position.set(0.08, 0, 0.04);
    chip.add(mark, bar);
    chip.position.set(LIST_X, y, 0.02);
    return chip;
  });
  // A short rail from each block to its entry.
  const rx0 = BLOCK_X + 0.2;
  const rx1 = LIST_X - 0.28;
  rig.islLinks = ROW_Y.map((y) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
    r.scale.x = rx1 - rx0;
    r.position.set((rx0 + rx1) / 2, y, -0.02);
    return r;
  });

  rig.issuedListGroup.add(rig.islProfile, rig.islStub, rig.islTrunk, ...rig.islBranches, rig.islFrame, ...rig.islBlocks, ...rig.islLinks, ...rig.islChips);

  const mainBadge = rig._registerBadge("ISSUED ASSETS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("LSP12 LIST", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.issuedListGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.issuedListBadges = [
    { badge: mainBadge, defaultText: "ISSUED ASSETS" },
    { badge: subBadge, defaultText: "LSP12 LIST" },
  ];
  rig.islBranchSpan = [bx0, bx1];
}

export const parts = [
  { name: "IssuedList", group: "issuedListGroup", build: buildIssuedList },
];

export const entries = {
  ISSUED_LIST: {
    category: "lukso",
    summary: "A creator profile with a trunk and elbow branches to three issued token blocks of three different shapes. For each asset a branch grows, the block appears, then an entry with the same shape mark joins the creator's list on the right.",
    params: [
      `${BADGE_NOTE}. label: "ISSUED ASSETS"; labels: "LSP12 LIST"`,
    ],
    update(rig, { u, params }) {
      rig.issuedListGroup.visible = true;
      rig._applyBadgeOverrides(rig.issuedListBadges, params);

      rig.islProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.islFrame.scale.setScalar(pop((u - 0.1) / 0.1));
      rig.islStub.scale.y = pop((u - 0.12) / 0.06);
      rig.islTrunk.scale.x = pop((u - 0.16) / 0.06);

      const [bx0, bx1] = rig.islBranchSpan;
      ROW_Y.forEach((_, i) => {
        const a = BRANCH_AT[i];
        const grow = easeInOutCubic(clamp01((u - a) / 0.06));
        const len = (bx1 - bx0) * grow;
        rig.islBranches[i].visible = grow > 0;
        rig.islBranches[i].scale.x = Math.max(0.001, len);
        rig.islBranches[i].position.x = bx0 + len / 2;

        const kb = (u - (a + 0.06)) / 0.08;
        rig.islBlocks[i].visible = kb > 0;
        rig.islBlocks[i].scale.setScalar(pop(kb));
        rig.islBlocks[i].rotation.y = 0;

        const kc = (u - (a + 0.14)) / 0.08;
        rig.islChips[i].visible = kc > 0;
        rig.islChips[i].scale.setScalar(pop(kc));
        rig.islLinks[i].visible = kc > 0;
        rig.islLinks[i].scale.y = pop(kc);
      });
    },
  },
};
