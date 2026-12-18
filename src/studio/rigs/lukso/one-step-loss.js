import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { buildCrown } from "../crown.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP14, the problem: a one-step ownership transfer hands control over in a single move. The crown slides from the owner
// (left) to an address nobody controls (right): a block with a dim core that cracks when the crown lands. There is no
// in-between state, and the owner is left with nothing.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const OWNER_X = -0.85;
const LOST_X = 0.85;
const CROWN_Y = 2.0;

function buildOneStepLoss(rig) {
  rig.oneStepLossGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.4);

  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  const block = (x, core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.oslOwner = block(OWNER_X, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow));
  // The lost address: a live-looking core until the crown lands, then a dim one.
  rig.oslLost = block(LOST_X, new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), glow));
  rig.oslLostDim = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), dim);
  rig.oslLostDim.position.z = 0.12;
  rig.oslLost.add(rig.oslLostDim);

  // The one rail the crown takes.
  const x0 = OWNER_X + 0.45;
  const x1 = LOST_X - 0.45;
  rig.oslRail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), lit);
  rig.oslRail.position.set((x0 + x1) / 2, Y, -0.02);

  rig.oslCrown = buildCrown(lit);
  rig.oslCrown.position.set(OWNER_X, CROWN_Y, 0.1);

  // The crack: two bars crossing over the lost block.
  rig.oslCrack = new THREE.Group();
  [Math.PI / 4, -Math.PI / 4].forEach((a) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.045, 0.03), lit);
    bar.rotation.z = a;
    rig.oslCrack.add(bar);
  });
  rig.oslCrack.position.set(LOST_X, Y, 0.14);

  rig.oneStepLossGroup.add(rig.oslOwner, rig.oslLost, rig.oslRail, rig.oslCrown, rig.oslCrack);

  const mainBadge = rig._registerBadge("ONE STEP", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("WRONG ADDRESS, CONTROL GONE", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.oneStepLossGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.oneStepLossBadges = [
    { badge: mainBadge, defaultText: "ONE STEP" },
    { badge: subBadge, defaultText: "WRONG ADDRESS, CONTROL GONE" },
  ];
}

export const parts = [
  { name: "OneStepLoss", group: "oneStepLossGroup", build: buildOneStepLoss },
];

export const entries = {
  ONE_STEP_LOSS: {
    category: "lukso",
    summary: "A crown slides in one move from an owner block to an address block that nobody controls. When it lands the block's core goes dim and a crack crosses it, and the owner is left with nothing.",
    params: [
      `${BADGE_NOTE}. label: "ONE STEP"; labels: "WRONG ADDRESS, CONTROL GONE"`,
    ],
    update(rig, { u, params }) {
      rig.oneStepLossGroup.visible = true;
      rig._applyBadgeOverrides(rig.oneStepLossBadges, params);

      rig.oslOwner.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.oslLost.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.oslRail.scale.x = pop((u - 0.14) / 0.08);
      rig.oslCrown.scale.setScalar(pop((u - 0.22) / 0.08));

      // One move: from the owner to the lost address, with nothing in between.
      const k = easeInOutCubic(clamp01((u - 0.42) / 0.2));
      rig.oslCrown.position.x = lerp(OWNER_X, LOST_X, k);

      // Once it has landed the address is dead.
      const landed = u >= 0.62;
      rig.oslLost.children[1].visible = !landed;
      rig.oslLostDim.visible = landed;
      rig.oslCrack.scale.setScalar(pop((u - 0.66) / 0.08));
    },
  },
};
