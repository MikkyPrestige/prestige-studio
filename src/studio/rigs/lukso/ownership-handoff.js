import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP23: a post-deployment module owns the new profile first, does the setup, then hands ownership to the Key Manager.
// Module (left), profile (middle), Key Manager (right). One link joins the module to the profile while the setup
// marks appear above the profile; then that link goes out and a new one joins the profile to the Key Manager.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const Y = 1.5;
const MOD_X = -1.0;
const MGR_X = 1.0;

function buildOwnershipHandoff(rig) {
  rig.ownershipHandoffGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const side = (x, core) => {
    const geo = new THREE.BoxGeometry(0.55, 0.55, 0.14);
    const m = new THREE.Mesh(geo, rig.obsidianMat);
    m.add(rig.bodyEdges(geo));
    core.position.z = 0.1;
    m.add(core);
    m.position.set(x, Y, 0);
    return m;
  };
  rig.ohModule = side(MOD_X, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow));
  rig.ohManager = side(MGR_X, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow));

  const pGeo = new THREE.BoxGeometry(0.6, 0.7, 0.16);
  rig.ohProfile = new THREE.Mesh(pGeo, rig.obsidianMat);
  rig.ohProfile.add(rig.bodyEdges(pGeo));
  const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow);
  core.position.z = 0.12;
  rig.ohProfile.add(core);
  rig.ohProfile.position.set(0, Y, 0);

  // Link 1: module to profile. Link 2: profile to Key Manager. Both span the gap between the blocks.
  const gap = MGR_X - MOD_X;
  const len = (gap - 0.275 - 0.275 - 0.6) / 2;
  const mid = 0.3 + len / 2;
  rig.ohLinkA = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.04), lit);
  rig.ohLinkA.position.set(-mid, Y, 0.02);
  rig.ohLinkB = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.04), lit);
  rig.ohLinkB.position.set(mid, Y, 0.02);

  // Setup marks above the profile, one after another.
  rig.ohMarks = [-0.18, 0, 0.18].map((x) => {
    const mk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), glow);
    mk.position.set(x, Y + 0.56, 0.06);
    return mk;
  });
  rig.ohSeal = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lit);
  rig.ohSeal.position.set(MGR_X, Y + 0.45, 0.08);

  rig.ownershipHandoffGroup.add(rig.ohModule, rig.ohProfile, rig.ohManager, rig.ohLinkA, rig.ohLinkB, ...rig.ohMarks, rig.ohSeal);

  const mainBadge = rig._registerBadge("POST-DEPLOYMENT MODULE", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("OWNERSHIP PASSES TO KEY MANAGER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.ownershipHandoffGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.ownershipHandoffBadges = [
    { badge: mainBadge, defaultText: "POST-DEPLOYMENT MODULE" },
    { badge: subBadge, defaultText: "OWNERSHIP PASSES TO KEY MANAGER" },
  ];
}

export const parts = [
  { name: "OwnershipHandoff", group: "ownershipHandoffGroup", build: buildOwnershipHandoff },
];

export const entries = {
  OWNERSHIP_HANDOFF: {
    category: "lukso",
    summary: "A module block owns the new profile first, over a lit link, while setup marks appear on the profile; then that link goes out and a new one joins the profile to the Key Manager, which gets a seal.",
    params: [
      `${BADGE_NOTE}. label: "POST-DEPLOYMENT MODULE"; labels: "OWNERSHIP PASSES TO KEY MANAGER"`,
    ],
    update(rig, { u, t, params }) {
      rig.ownershipHandoffGroup.visible = true;
      rig._applyBadgeOverrides(rig.ownershipHandoffBadges, params);

      rig.ohModule.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.ohProfile.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.ohManager.scale.setScalar(pop((u - 0.12) / 0.1));

      // The module owns the profile first.
      const a = pop((u - 0.2) / 0.1);
      const aOut = 1 - easeInOutCubic(clamp01((u - 0.62) / 0.08));
      rig.ohLinkA.scale.x = Math.max(0.001, Math.min(a, aOut));

      // Setup happens while the module still owns it.
      rig.ohMarks.forEach((m, i) => m.scale.setScalar(pop((u - 0.3 - i * 0.08) / 0.07)));

      // Then the module lets go and the Key Manager takes over.
      rig.ohLinkB.scale.x = pop((u - 0.72) / 0.1);
      rig.ohSeal.scale.setScalar(pop((u - 0.84) / 0.08));
      rig.ohSeal.rotation.y = t * 2;
    },
  },
};
