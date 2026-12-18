import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { buildCrown, buildCrownGhost } from "../crown.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP14, step 2: control changes only when the pending owner accepts. The crown sits on the old owner (left) and a ghost
// outline waits on the pending owner (right). A packet goes from the pending owner to a lever between them; only then
// does the lever flip, and only after that does the crown slide across.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const OLD_X = -0.9;
const PENDING_X = 0.9;
const CROWN_Y = 2.0;
const CALL = [0.34, 0.46];
const FLIP = [0.5, 0.6];
const SLIDE = [0.62, 0.82];
const LEVER_ANGLE = 0.55;

function buildAcceptSwitch(rig) {
  rig.acceptSwitchGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.66, 0.7, 0.16);
  const block = (x, core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.acsOld = block(OLD_X, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow));
  rig.acsPending = block(PENDING_X, new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), glow));

  // The lever between them: a pivot disc and an arm that tips from the old owner's side to the pending owner's side.
  rig.acsPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14), glow);
  rig.acsPivot.rotation.x = Math.PI / 2;
  rig.acsPivot.position.set(0, Y - 0.1, 0.04);
  rig.acsArm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.04), lit);
  rig.acsArm.position.set(0, Y - 0.1, 0.08);
  rig.acsArm.rotation.z = LEVER_ANGLE;

  rig.acsCrown = buildCrown(lit);
  rig.acsCrown.position.set(OLD_X, CROWN_Y, 0.1);
  rig.acsGhost = buildCrownGhost(rig);
  rig.acsGhost.position.set(PENDING_X, CROWN_Y, 0.1);

  // The accept call, from the pending owner to the lever.
  rig.acsCall = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);

  rig.acceptSwitchGroup.add(rig.acsOld, rig.acsPending, rig.acsPivot, rig.acsArm, rig.acsCrown, rig.acsGhost, rig.acsCall);

  const mainBadge = rig._registerBadge("STEP 2: ACCEPTOWNERSHIP", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("CONTROL CHANGES HERE", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.acceptSwitchGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.acceptSwitchBadges = [
    { badge: mainBadge, defaultText: "STEP 2: ACCEPTOWNERSHIP" },
    { badge: subBadge, defaultText: "CONTROL CHANGES HERE" },
  ];
}

export const parts = [
  { name: "AcceptSwitch", group: "acceptSwitchGroup", build: buildAcceptSwitch },
];

export const entries = {
  ACCEPT_SWITCH: {
    category: "lukso",
    summary: "A crown sits on the old owner, with a ghost outline on the pending owner. A packet goes from the pending owner to a lever between them; the lever flips, and only then does the crown slide across to the new owner.",
    params: [
      `${BADGE_NOTE}. label: "STEP 2: ACCEPTOWNERSHIP"; labels: "CONTROL CHANGES HERE"`,
    ],
    update(rig, { u, t, params }) {
      rig.acceptSwitchGroup.visible = true;
      rig._applyBadgeOverrides(rig.acceptSwitchBadges, params);

      rig.acsOld.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.acsPending.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.acsPivot.scale.setScalar(pop((u - 0.14) / 0.08));
      rig.acsArm.scale.x = pop((u - 0.14) / 0.08);
      rig.acsCrown.scale.setScalar(pop((u - 0.18) / 0.08));
      // The ghost on the pending owner goes away when the crown arrives and replaces it.
      const slide = easeInOutCubic(clamp01((u - SLIDE[0]) / (SLIDE[1] - SLIDE[0])));
      rig.acsGhost.scale.setScalar(Math.min(pop((u - 0.22) / 0.08), u < SLIDE[1] ? 1 : 0.001));

      // 1. The pending owner calls accept: a packet runs to the lever.
      const kc = (u - CALL[0]) / (CALL[1] - CALL[0]);
      rig.acsCall.visible = kc > 0 && kc < 1;
      if (rig.acsCall.visible) {
        rig.acsCall.position.set(lerp(PENDING_X - 0.4, 0.22, easeInOutCubic(kc)), Y - 0.1, 0.12);
        rig.acsCall.rotation.y = t * 4;
      }
      // 2. The lever flips from the old owner's side to the pending owner's side.
      const flip = easeInOutCubic(clamp01((u - FLIP[0]) / (FLIP[1] - FLIP[0])));
      rig.acsArm.rotation.z = lerp(LEVER_ANGLE, -LEVER_ANGLE, flip);
      // 3. The crown slides across.
      rig.acsCrown.position.x = lerp(OLD_X, PENDING_X, slide);
    },
  },
};
