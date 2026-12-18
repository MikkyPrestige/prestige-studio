import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { buildCrown, buildCrownGhost } from "../crown.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP14, step 1: the owner starts the transfer. The crown stays on the owner. A packet runs to the new address, and the
// new address gets only a ghost crown, an outline, and a ring marking it as pending. It is not the owner.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const OWNER_X = -0.85;
const NEW_X = 0.85;
const CROWN_Y = 2.0;
const SEND = [0.3, 0.5];

function buildPendingOwner(rig) {
  rig.pendingOwnerGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  const block = (x, core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.pndOwner = block(OWNER_X, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow));
  rig.pndNew = block(NEW_X, new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), glow));

  const x0 = OWNER_X + 0.45;
  const x1 = NEW_X - 0.45;
  rig.pndRail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), lit);
  rig.pndRail.position.set((x0 + x1) / 2, Y, -0.02);
  rig.pndRailX = [x0, x1];

  rig.pndCrown = buildCrown(lit);
  rig.pndCrown.position.set(OWNER_X, CROWN_Y, 0.1);
  rig.pndGhost = buildCrownGhost(rig);
  rig.pndGhost.position.set(NEW_X, CROWN_Y, 0.1);

  // The "transfer started" packet, and the pending ring around the new address.
  rig.pndPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);
  rig.pndRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 8, 40), lit);
  rig.pndRing.position.set(NEW_X, Y, 0.02);

  rig.pendingOwnerGroup.add(rig.pndOwner, rig.pndNew, rig.pndRail, rig.pndCrown, rig.pndGhost, rig.pndPacket, rig.pndRing);

  const mainBadge = rig._registerBadge("STEP 1: TRANSFEROWNERSHIP", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("PENDING OWNER, NOT OWNER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.pendingOwnerGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.pendingOwnerBadges = [
    { badge: mainBadge, defaultText: "STEP 1: TRANSFEROWNERSHIP" },
    { badge: subBadge, defaultText: "PENDING OWNER, NOT OWNER" },
  ];
}

export const parts = [
  { name: "PendingOwner", group: "pendingOwnerGroup", build: buildPendingOwner },
];

export const entries = {
  PENDING_OWNER: {
    category: "lukso",
    summary: "The owner's crown stays on the owner. A packet runs to the new address, which gets only a ghost crown outline and a ring marking it as pending.",
    params: [
      `${BADGE_NOTE}. label: "STEP 1: TRANSFEROWNERSHIP"; labels: "PENDING OWNER, NOT OWNER"`,
    ],
    update(rig, { u, t, params }) {
      rig.pendingOwnerGroup.visible = true;
      rig._applyBadgeOverrides(rig.pendingOwnerBadges, params);

      rig.pndOwner.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.pndNew.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.pndRail.scale.x = pop((u - 0.14) / 0.08);
      // The owner holds the crown from the start, and keeps it.
      rig.pndCrown.scale.setScalar(pop((u - 0.2) / 0.08));

      const k = (u - SEND[0]) / (SEND[1] - SEND[0]);
      rig.pndPacket.visible = k > 0 && k < 1;
      if (rig.pndPacket.visible) {
        rig.pndPacket.position.set(lerp(rig.pndRailX[0], rig.pndRailX[1], easeInOutCubic(k)), Y, 0.1);
        rig.pndPacket.rotation.y = t * 4;
      }

      // Only once the packet has arrived does the new address get anything, and it is only an outline.
      rig.pndGhost.scale.setScalar(pop((u - SEND[1]) / 0.08));
      rig.pndRing.scale.setScalar(pop((u - 0.66) / 0.1));
    },
  },
};
