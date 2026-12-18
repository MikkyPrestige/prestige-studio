import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP20: the call runs only if the owner returns the magic value. The profile (left) holds the call as an outline above
// it. A lit token travels from the Key Manager (right) to the profile. Only when it arrives does the held call turn
// solid and the profile light up a ring to show the call running.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const PROFILE_X = -0.8;
const MANAGER_X = 0.8;
const HOLD = [-0.8, 2.05];
const TOKEN_X0 = 0.45;
const TOKEN_X1 = -0.45;
const TOKEN_START = 0.4;
const TOKEN_END = 0.64;

function buildMagicValueGo(rig) {
  rig.magicValueGoGroup.visible = false;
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
  rig.mvProfile = block(PROFILE_X, new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow));
  rig.mvManager = block(MANAGER_X, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow));

  const len = TOKEN_X0 - TOKEN_X1;
  rig.mvRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.03), lit);
  rig.mvRail.position.set((TOKEN_X0 + TOKEN_X1) / 2, Y, -0.02);
  // A short tether from the profile up to the held call.
  rig.mvTether = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03), lit);
  rig.mvTether.position.set(HOLD[0], (Y + 0.35 + HOLD[1] - 0.12) / 2, 0);

  // The held call: an outline until the token arrives, then solid.
  rig.mvHeld = rig.bodyEdges(new THREE.OctahedronGeometry(0.12, 0));
  rig.mvHeld.position.set(HOLD[0], HOLD[1], 0.1);
  rig.mvSolid = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), lit);
  rig.mvSolid.position.set(HOLD[0], HOLD[1], 0.1);

  // The magic value: a lit ring with a bar through it.
  rig.mvToken = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 20), lit);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.03), lit);
  rig.mvToken.add(bar);

  // The call running: a ring around the profile.
  rig.mvRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.025, 8, 36), lit);
  rig.mvRing.position.set(PROFILE_X, Y, 0.02);

  rig.magicValueGoGroup.add(rig.mvProfile, rig.mvManager, rig.mvRail, rig.mvTether, rig.mvHeld, rig.mvSolid, rig.mvToken, rig.mvRing);

  const mainBadge = rig._registerBadge("LSP20 MAGIC VALUE", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("RETURNED TO RUN THE CALL", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.magicValueGoGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.magicValueGoBadges = [
    { badge: mainBadge, defaultText: "LSP20 MAGIC VALUE" },
    { badge: subBadge, defaultText: "RETURNED TO RUN THE CALL" },
  ];
}

export const parts = [
  { name: "MagicValueGo", group: "magicValueGoGroup", build: buildMagicValueGo },
];

export const entries = {
  MAGIC_VALUE_GO: {
    category: "lukso",
    summary: "A profile holds a call as an outline above it. A lit token travels from the Key Manager block to the profile; only when it arrives does the held call turn solid and a ring light around the profile.",
    params: [
      `${BADGE_NOTE}. label: "LSP20 MAGIC VALUE"; labels: "RETURNED TO RUN THE CALL"`,
    ],
    update(rig, { u, t, params }) {
      rig.magicValueGoGroup.visible = true;
      rig._applyBadgeOverrides(rig.magicValueGoBadges, params);

      rig.mvProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.mvManager.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.mvRail.scale.x = pop((u - 0.16) / 0.08);
      rig.mvTether.scale.y = pop((u - 0.2) / 0.06);

      // Held as an outline until the token arrives.
      const held = u >= 0.24 && u < TOKEN_END;
      rig.mvHeld.visible = held;
      rig.mvHeld.scale.setScalar(pop((u - 0.24) / 0.08));

      const k = (u - TOKEN_START) / (TOKEN_END - TOKEN_START);
      rig.mvToken.visible = k > 0 && k < 1;
      if (rig.mvToken.visible) {
        rig.mvToken.position.set(lerp(TOKEN_X0, TOKEN_X1, easeInOutCubic(k)), Y, 0.12);
        rig.mvToken.rotation.y = t * 3;
      }

      // The token has arrived: the call is released and runs.
      const go = u >= TOKEN_END;
      rig.mvSolid.visible = go;
      rig.mvSolid.scale.setScalar(pop((u - TOKEN_END) / 0.06));
      rig.mvSolid.rotation.y = t * 3;
      rig.mvRing.scale.setScalar(pop((u - 0.76) / 0.1));
    },
  },
};
