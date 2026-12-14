import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { LIT_GLOW } from "../../stage-constants.js";

function buildVaultLock(rig) {
  rig.vaultGroup.visible = false;
  const coreGeo = new THREE.IcosahedronGeometry(0.75, 1);
  rig.vaultCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.vaultCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), rig.wireMat),
  );
  rig.vaultGroup.add(rig.vaultCore);

  rig.vaultRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.035, 12, 72),
    rig.tintMat(LIT_GLOW), // a thin ring: still blooms, but stays gold
  );
  rig.vaultGroup.add(rig.vaultRingOuter);

  const ring2Geo = new THREE.TorusGeometry(1.05, 0.025, 12, 64);
  rig.vaultRingInner = new THREE.Mesh(ring2Geo, rig.obsidianMat);
  rig.vaultRingInner.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(ring2Geo), rig.wireMat),
  );
  rig.vaultGroup.add(rig.vaultRingInner);
}

export const parts = [
  { name: "VaultLock", group: "vaultGroup", build: buildVaultLock },
];

export const entries = {
  VAULT_LOCK: {
    category: "motion",
    summary: "Icosahedron core while two rings rotate into a locked alignment.",
    params: [],
    update(rig, { u, t }) {
      rig.vaultGroup.visible = true;
      const lockU = easeInOutCubic(u);
      rig.vaultCore.rotation.y = t * 0.8;
      rig.vaultRingOuter.rotation.x = THREE.MathUtils.lerp(1.4, 0.35, lockU);
      rig.vaultRingOuter.rotation.y = t * (1.2 - lockU * 0.8);
      rig.vaultRingInner.rotation.y = THREE.MathUtils.lerp(-1.5, 0.4, lockU);
      rig.vaultRingInner.rotation.z = t * 0.6;
    },
  },

  HOLD_RESOLVE: {
    category: "motion",
    summary: "Vault settles to a near-still hold while the camera eases back.",
    params: [],
    camera({ u }) {
      const settle = easeInOutCubic(u);
      return { pos: [0, 1.0, THREE.MathUtils.lerp(7.5, 8.6, settle)] };
    },
    update(rig, { u, t, local }) {
      rig.vaultGroup.visible = true;
      const settle = easeInOutCubic(u);
      rig.vaultCore.rotation.y = local * 0.09 * (1 - settle * 0.35);
      rig.vaultRingOuter.rotation.x = THREE.MathUtils.lerp(0.6, 0.25, settle);
      rig.vaultRingOuter.rotation.y = t * (0.4 * (1 - settle * 0.6));
      // Same locked pose VAULT_LOCK ends on, set explicitly so this rig does
      // not depend on which cue was rendered before it.
      rig.vaultRingInner.rotation.y = 0.4;
      rig.vaultRingInner.rotation.z = local * 0.6 * (1 - settle * 0.6);
    },
  },
};
