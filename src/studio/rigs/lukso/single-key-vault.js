import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// One key guards a vault. The key snaps and everything on top of the vault falls away:
// "lose the key and you lose everything", as a picture.
const CLAMP01 = (x) => Math.max(0, Math.min(1, x));
const lerp = THREE.MathUtils.lerp;

function buildSingleKeyVault(rig) {
  rig.singleKeyGroup.visible = false;

  const vaultGeo = new THREE.BoxGeometry(1.5, 1.1, 0.7);
  rig.skVault = new THREE.Mesh(vaultGeo, rig.obsidianMat);
  rig.skVault.add(rig.bodyEdges(vaultGeo));
  rig.skVault.position.set(0, -0.1, 0);
  rig.singleKeyGroup.add(rig.skVault);

  // What the key protects: three lit blocks resting on the vault.
  const lootGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  rig.skLoot = [-1, 0, 1].map((slot) => {
    const cube = new THREE.Mesh(lootGeo, rig.tintMat(SURFACE_GLOW));
    cube.position.set(slot * 0.5, 0.78, 0.2);
    rig.singleKeyGroup.add(cube);
    return { cube, slot };
  });

  // The key: a diamond bow and a shaft with two teeth, in two halves so it can snap.
  const lit = rig.tintMat(SOLID_LIT);
  const part = (w, h, d, x, y, rotZ = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lit);
    m.position.set(x, y, 0);
    m.rotation.z = rotZ;
    return m;
  };
  rig.skKey = new THREE.Group();
  rig.skHalfA = new THREE.Group();
  rig.skHalfA.add(part(0.26, 0.26, 0.08, -0.45, 0, Math.PI / 4), part(0.42, 0.07, 0.07, -0.11, 0));
  rig.skHalfB = new THREE.Group();
  rig.skHalfB.add(part(0.45, 0.07, 0.07, 0.325, 0), part(0.07, 0.16, 0.07, 0.4, -0.1), part(0.07, 0.12, 0.07, 0.52, -0.08));
  rig.skKey.add(rig.skHalfA, rig.skHalfB);
  rig.skKey.position.set(-1.3, 0.95, 0.55);
  rig.singleKeyGroup.add(rig.skKey);

  const mainBadge = rig._registerBadge("ONE KEY", "primary");
  mainBadge.sprite.position.set(0, 1.75, 0.3);
  const noteBadge = rig._registerBadge("LOSE IT, LOSE ALL", "secondary");
  noteBadge.sprite.position.set(0, -1.05, 0.5);
  rig.singleKeyGroup.add(mainBadge.sprite, noteBadge.sprite);
  rig.singleKeyBadges = [
    { badge: mainBadge, defaultText: "ONE KEY" },
    { badge: noteBadge, defaultText: "LOSE IT, LOSE ALL" },
  ];
}

export const parts = [
  { name: "SingleKeyVault", group: "singleKeyGroup", build: buildSingleKeyVault },
];

export const entries = {
  SINGLE_KEY_VAULT: {
    category: "lukso",
    summary: "One key slides into a vault, then snaps, and what the vault held falls away.",
    params: [
      `${BADGE_NOTE}. label: "ONE KEY"; labels: "LOSE IT, LOSE ALL"`,
    ],
    update(rig, { u, t, params }) {
      rig.singleKeyGroup.visible = true;
      rig._applyBadgeOverrides(rig.singleKeyBadges, params);

      const approach = easeInOutCubic(u / 0.4);
      const snap = easeInOutCubic((u - 0.6) / 0.3);
      const drop = easeInOutCubic((u - 0.72) / 0.28);

      const bob = Math.sin(t * 3) * 0.02 * approach * (1 - snap);
      rig.skKey.position.set(lerp(-1.3, -0.15, approach), lerp(0.95, -0.05, approach) + bob, 0.55);
      rig.skKey.rotation.z = (1 - approach) * 0.5;
      // the two halves drift apart and tumble
      rig.skHalfA.position.set(-0.5 * snap, -0.6 * snap, 0);
      rig.skHalfA.rotation.z = -1.3 * snap;
      rig.skHalfB.position.set(0.4 * snap, -0.8 * snap, 0);
      rig.skHalfB.rotation.z = 1.1 * snap;

      // a short shake of the vault at the moment of the snap
      const shaking = u > 0.6 && u < 0.72;
      rig.skVault.rotation.z = shaking ? Math.sin(u * 220) * 0.025 : 0;

      for (const { cube, slot } of rig.skLoot) {
        cube.position.set(slot * (0.5 + 0.5 * drop), 0.78 - drop * (0.85 + 0.15 * (slot + 1)), 0.2);
        cube.rotation.set(drop * 1.6 * (slot || 1), 0, drop * 2.2 * (slot || -1));
        cube.scale.setScalar(1 - 0.7 * CLAMP01(drop));
      }
    },
  },
};
