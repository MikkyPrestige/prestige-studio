import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP20: a call from someone who is not the owner is forwarded to the owner. Caller, profile, Key Manager in a row.
// The call packet reaches the profile and stops there, held as an outline; a lit copy runs from the profile on to the
// Key Manager, again and again.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.45;
const CALLER_X = -1.2;
const PROFILE_X = 0.0;
const MANAGER_X = 1.05;
const HOLD_X = -0.5; // where the held call waits, at the profile's left face
const COPY_X0 = 0.34;
const COPY_X1 = 0.74;

function buildForwardToOwner(rig) {
  rig.forwardToOwnerGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  rig.foCaller = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), glow);
  rig.foCaller.position.set(CALLER_X, Y, 0);

  const block = (x, w, core) => {
    const geo = new THREE.BoxGeometry(w, 0.7, 0.16);
    const b = new THREE.Mesh(geo, rig.obsidianMat);
    b.add(rig.bodyEdges(geo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.foProfile = block(PROFILE_X, 0.62, new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow));
  rig.foManager = block(MANAGER_X, 0.5, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow));

  const rail = (x0, x1) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), lit);
    r.position.set((x0 + x1) / 2, Y, -0.02);
    return r;
  };
  rig.foRails = [rail(CALLER_X + 0.2, HOLD_X - 0.1), rail(COPY_X0 - 0.04, COPY_X1 + 0.04)];

  // The incoming call, and the held outline it leaves at the profile.
  rig.foPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lit);
  rig.foHeld = rig.bodyEdges(new THREE.OctahedronGeometry(0.11, 0));
  rig.foHeld.position.set(HOLD_X, Y, 0.1);
  // The copy that goes on to the owner.
  rig.foCopy = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), lit);

  rig.forwardToOwnerGroup.add(rig.foCaller, rig.foProfile, rig.foManager, ...rig.foRails, rig.foPacket, rig.foHeld, rig.foCopy);

  const mainBadge = rig._registerBadge("NOT THE OWNER", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("FORWARDED TO OWNER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.forwardToOwnerGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.forwardToOwnerBadges = [
    { badge: mainBadge, defaultText: "NOT THE OWNER" },
    { badge: subBadge, defaultText: "FORWARDED TO OWNER" },
  ];
}

export const parts = [
  { name: "ForwardToOwner", group: "forwardToOwnerGroup", build: buildForwardToOwner },
];

export const entries = {
  FORWARD_TO_OWNER: {
    category: "lukso",
    summary: "A call packet runs from a caller to the profile and stops there, held as an outline. A lit copy then runs from the profile on to the Key Manager block, again and again.",
    params: [
      `${BADGE_NOTE}. label: "NOT THE OWNER"; labels: "FORWARDED TO OWNER"`,
    ],
    update(rig, { u, t, params }) {
      rig.forwardToOwnerGroup.visible = true;
      rig._applyBadgeOverrides(rig.forwardToOwnerBadges, params);

      rig.foCaller.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.foProfile.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.foManager.scale.setScalar(pop((u - 0.12) / 0.1));
      rig.foRails.forEach((r, i) => { r.scale.x = pop((u - 0.24 - i * 0.2) / 0.08); });

      // The call reaches the profile once, and is held there.
      const k = (u - 0.4) / 0.14;
      rig.foPacket.visible = k > 0 && k < 1;
      if (rig.foPacket.visible) {
        rig.foPacket.position.set(lerp(CALLER_X + 0.2, HOLD_X, easeInOutCubic(k)), Y, 0.1);
        rig.foPacket.rotation.y = t * 4;
      }
      rig.foHeld.visible = k >= 1;

      // Once held, a copy goes on to the owner, repeatedly.
      const forward = u > 0.62;
      rig.foCopy.visible = forward;
      if (forward) {
        const phase = (t * 0.6) % 1;
        rig.foCopy.position.set(lerp(COPY_X0, COPY_X1, easeInOutCubic(phase)), Y, 0.1);
        rig.foCopy.rotation.y = t * 4;
      }
    },
  },
};
