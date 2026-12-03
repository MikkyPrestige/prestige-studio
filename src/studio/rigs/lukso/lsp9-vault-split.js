import * as THREE from "three";
import { easeOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

function buildLsp9VaultSplit(rig) {
  rig.lsp9Group.visible = false;

  const mainGeo = new THREE.IcosahedronGeometry(0.58, 0);
  rig.lsp9Main = new THREE.Mesh(mainGeo, rig.obsidianMat);
  rig.lsp9Main.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(mainGeo), rig.wireMat),
  );
  rig.lsp9Main.position.set(-1.15, 0.35, 0);
  rig.lsp9Group.add(rig.lsp9Main);

  const mainBadge = rig._registerBadge("MAIN IDENTITY", "primary");
  mainBadge.sprite.position.set(-1.15, -0.55, 0.3);
  rig.lsp9Group.add(mainBadge.sprite);

  rig.lsp9Divider = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 2.5, 0.4),
    rig.glowMat,
  );
  rig.lsp9Group.add(rig.lsp9Divider);

  const vaultCageGeo = new THREE.BoxGeometry(1.35, 1.35, 1.1);
  rig.lsp9VaultCage = new THREE.LineSegments(
    new THREE.EdgesGeometry(vaultCageGeo),
    rig.wireMat,
  );
  rig.lsp9VaultCage.position.set(1.15, 0.35, 0);

  const vaultCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    rig.obsidianMat,
  );
  vaultCore.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(vaultCore.geometry),
      rig.wireMat,
    ),
  );
  rig.lsp9VaultCage.add(vaultCore);
  rig.lsp9Group.add(rig.lsp9VaultCage);

  const vaultBadge = rig._registerBadge("LSP9 VAULT", "primary");
  vaultBadge.sprite.position.set(1.15, -0.55, 0.3);
  rig.lsp9Group.add(vaultBadge.sprite);

  rig.lsp9Badges = [
    { badge: mainBadge, defaultText: "MAIN IDENTITY" },
    { badge: vaultBadge, defaultText: "LSP9 VAULT" },
  ];
}

export const parts = [
  { name: "Lsp9VaultSplit", group: "lsp9Group", build: buildLsp9VaultSplit },
];

export const entries = {
  LSP9_VAULT_SPLIT: {
    category: "lukso",
    summary: "Main identity and an LSP9 vault cage slide apart.",
    params: [
      `${BADGE_NOTE}. label: "MAIN IDENTITY"; labels: "LSP9 VAULT"`,
    ],
    // Side-by-side labels need more width than the default shot gives them.
    camera() { return { pos: [0, 1.0, 11.4], look: [0, 0, 0] }; },
    update(rig, { u, t, params }) {
      rig.lsp9Group.visible = true;
      rig._applyBadgeOverrides(rig.lsp9Badges, params);
      const split = easeOutCubic(u);
      rig.lsp9Main.position.x = THREE.MathUtils.lerp(-0.4, -1.15, split);
      rig.lsp9Main.rotation.y = t * 0.8;
      rig.lsp9VaultCage.position.x = THREE.MathUtils.lerp(0.4, 1.15, split);
      rig.lsp9VaultCage.rotation.y = -t * 0.5;
    },
  },
};
