import * as THREE from "three";
import { easeOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

function buildOnchainRegistry(rig) {
  rig.registryGroup.visible = false;
  rig.regSlabs = [];
  const keys = [
    "LSP3: PROFILE DATA",
    "LSP4: TOKEN METADATA",
    "LSP12: ISSUED ASSETS",
    "ERC725Y: STORAGE",
  ];

  keys.forEach((keyLabel, idx) => {
    const y = 1.2 - idx * 0.78;
    const slabGeo = new THREE.BoxGeometry(2.35, 0.42, 0.35);
    const slab = new THREE.Mesh(slabGeo, rig.obsidianMat);
    slab.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo), rig.wireMat),
    );
    slab.position.set(0, y, 0);

    const badge = rig._registerBadge(
      keyLabel,
      idx === 0 ? "primary" : "secondary",
    );
    badge.sprite.position.set(0, y, 0.3);

    rig.registryGroup.add(slab, badge.sprite);
    rig.regSlabs.push({
      slab,
      badge: badge.sprite,
      badgeRef: badge,
      defaultText: keyLabel,
      targetY: y,
    });
  });

  rig.registryBadges = rig.regSlabs.map((r) => ({
    badge: r.badgeRef,
    defaultText: r.defaultText,
  }));
}

export const parts = [
  { name: "OnchainRegistry", group: "registryGroup", build: buildOnchainRegistry },
];

export const entries = {
  ONCHAIN_REGISTRY: {
    category: "lukso",
    summary: "Four registry key slabs slide up in sequence.",
    params: [
      `${BADGE_NOTE}. label: first slab "LSP3: PROFILE DATA"; labels: "LSP4: TOKEN METADATA", "LSP12: ISSUED ASSETS", "ERC725Y: STORAGE"`,
    ],
    update(rig, { u, params }) {
      rig.registryGroup.visible = true;
      rig._applyBadgeOverrides(rig.registryBadges, params);
      rig.regSlabs.forEach(({ slab, badge, targetY }, idx) => {
        const stagger = idx * 0.14;
        const localU = easeOutCubic(
          (u - stagger) / Math.max(0.25, 1 - stagger),
        );
        const currentY = THREE.MathUtils.lerp(-3.5, targetY, localU);
        slab.position.y = currentY;
        badge.position.y = currentY;
      });
    },
  },
};
