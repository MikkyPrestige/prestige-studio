import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A profile does not hold the reaction logic itself: it passes the call to a delegate contract, and the delegate's
// address is stored, so it can be changed. A call packet reaches the profile (left), is passed on along a rail to a
// delegate module sitting in a slot (right) and the module pulses. Then the module is swapped for a different one
// (a box lifts out, a dodecahedron rises in), and a second packet is passed to the new module. The profile never changes.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.45;
const PROFILE_X = -0.9;
const SLOT_X = 0.9;
const IN_RUN = [0.2, 0.3];
const PASS1 = [0.34, 0.5];
const OUT = [0.6, 0.7];
const IN = [0.66, 0.76];
const PASS2 = [0.8, 0.94];

function buildDelegateSwap(rig) {
  rig.delegateSwapGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.66, 0.7, 0.16);
  rig.dswProfile = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.dswProfile.add(rig.bodyEdges(blockGeo));
  const core = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow);
  core.position.z = 0.12;
  rig.dswProfile.add(core);
  rig.dswProfile.position.set(PROFILE_X, Y, 0);
  rig.dswSocket = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 20), lit);
  rig.dswSocket.position.set(PROFILE_X + 0.33, Y, 0.1);

  // The slot: a square frame the module sits in.
  const slotGeo = new THREE.BoxGeometry(0.62, 0.62, 0.08);
  rig.dswSlot = new THREE.Mesh(slotGeo, rig.obsidianMat);
  rig.dswSlot.add(rig.bodyEdges(slotGeo));
  rig.dswSlot.position.set(SLOT_X, Y, 0);

  // Two different modules: a box (the old delegate) and a dodecahedron (the new one).
  rig.dswOld = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.12), glow);
  rig.dswNew = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), glow);

  const x0 = PROFILE_X + 0.48;
  const x1 = SLOT_X - 0.4;
  rig.dswRail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
  rig.dswRail.scale.x = x1 - x0;
  rig.dswRail.position.set((x0 + x1) / 2, Y, -0.02);
  rig.dswRailX = [x0, x1];

  rig.dswPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);

  rig.delegateSwapGroup.add(rig.dswProfile, rig.dswSocket, rig.dswSlot, rig.dswOld, rig.dswNew, rig.dswRail, rig.dswPacket);

  const mainBadge = rig._registerBadge("UNIVERSAL RECEIVER DELEGATE", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("ADDRESS CAN CHANGE", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.delegateSwapGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.delegateSwapBadges = [
    { badge: mainBadge, defaultText: "UNIVERSAL RECEIVER DELEGATE" },
    { badge: subBadge, defaultText: "ADDRESS CAN CHANGE" },
  ];
}

export const parts = [
  { name: "DelegateSwap", group: "delegateSwapGroup", build: buildDelegateSwap },
];

export const entries = {
  DELEGATE_SWAP: {
    category: "lukso",
    summary: "A call packet reaches a profile block and is passed along a rail to a delegate module in a slot, which pulses. Then the module is swapped for a different shape and a second packet is passed to the new module. The profile never changes.",
    params: [
      `${BADGE_NOTE}. label: "UNIVERSAL RECEIVER DELEGATE"; labels: "ADDRESS CAN CHANGE"`,
    ],
    update(rig, { u, t, params }) {
      rig.delegateSwapGroup.visible = true;
      rig._applyBadgeOverrides(rig.delegateSwapBadges, params);

      rig.dswProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.dswSocket.scale.setScalar(pop((u - 0.12) / 0.08));
      rig.dswSlot.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.dswRail.scale.y = pop((u - 0.14) / 0.08);

      // The old module sits in the slot, pulses when the first packet lands, and lifts out and away.
      const out = clamp01((u - OUT[0]) / (OUT[1] - OUT[0]));
      const oldPulse = Math.sin(Math.PI * clamp01((u - PASS1[1]) / 0.08));
      rig.dswOld.visible = u > 0.14 && out < 1;
      rig.dswOld.position.set(SLOT_X, Y + 0.7 * easeInOutCubic(out), 0.05);
      rig.dswOld.scale.setScalar(pop((u - 0.14) / 0.08) * (1 - easeInOutCubic(out)) * (1 + 0.35 * oldPulse) + 0.001);
      rig.dswOld.rotation.y = 0;

      // The new module rises into the slot from below, and pulses when the second packet lands.
      const inn = clamp01((u - IN[0]) / (IN[1] - IN[0]));
      const newPulse = Math.sin(Math.PI * clamp01((u - PASS2[1]) / 0.05));
      rig.dswNew.visible = u > IN[0];
      rig.dswNew.position.set(SLOT_X, Y - 0.7 * (1 - easeInOutCubic(inn)), 0.05);
      rig.dswNew.scale.setScalar(pop(inn) * (1 + 0.35 * newPulse));
      rig.dswNew.rotation.y = t * 1.2;

      // One call packet reaches the profile, then is passed on to the old module; a second is passed to the new one.
      const a = (u - IN_RUN[0]) / (IN_RUN[1] - IN_RUN[0]);
      const p1 = (u - PASS1[0]) / (PASS1[1] - PASS1[0]);
      const p2 = (u - PASS2[0]) / (PASS2[1] - PASS2[0]);
      const arriving = a > 0 && a < 1;
      const pass1 = p1 > 0 && p1 < 1;
      const pass2 = p2 > 0 && p2 < 1;
      rig.dswPacket.visible = arriving || pass1 || pass2;
      if (arriving) rig.dswPacket.position.set(lerp(PROFILE_X - 0.55, PROFILE_X - 0.1, easeInOutCubic(a)), Y, 0.1);
      else if (pass1) rig.dswPacket.position.set(lerp(rig.dswRailX[0], rig.dswRailX[1], easeInOutCubic(p1)), Y, 0.1);
      else if (pass2) rig.dswPacket.position.set(lerp(rig.dswRailX[0], rig.dswRailX[1], easeInOutCubic(p2)), Y, 0.1);
      rig.dswPacket.rotation.y = t * 4;
    },
  },
};
