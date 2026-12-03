import * as THREE from "three";
import { easeOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

function buildSeedVsUpCompare(rig) {
  rig.seedCompareGroup.visible = false;

  rig.eoaBoxes = [];
  for (let i = 0; i < 3; i++) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.34, 0.34),
      rig.obsidianMat,
    );
    box.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(box.geometry),
        rig.mutedWireMat,
      ),
    );
    box.position.set(-1.15, 0.9 - i * 0.7, 0);
    rig.seedCompareGroup.add(box);
    rig.eoaBoxes.push(box);
  }
  const leftBadge = rig._registerBadge("FRAGMENTED EOAS", "muted");
  leftBadge.sprite.position.set(-1.15, -1.25, 0.3);
  rig.seedCompareGroup.add(leftBadge.sprite);

  const smartGeo = new THREE.IcosahedronGeometry(0.68, 0);
  rig.smartCore = new THREE.Mesh(smartGeo, rig.obsidianMat);
  rig.smartCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(smartGeo), rig.wireMat),
  );
  rig.smartCore.position.set(1.15, 0.25, 0);
  rig.seedCompareGroup.add(rig.smartCore);

  const rightBadge = rig._registerBadge("SMART ACCOUNT", "primary");
  rightBadge.sprite.position.set(1.15, -1.25, 0.3);
  rig.seedCompareGroup.add(rightBadge.sprite);

  rig.seedCompareBadges = [
    { badge: rightBadge, defaultText: "SMART ACCOUNT" },
    { badge: leftBadge, defaultText: "FRAGMENTED EOAS" },
  ];
}

export const parts = [
  { name: "SeedVsUpCompare", group: "seedCompareGroup", build: buildSeedVsUpCompare },
];

export const entries = {
  SEED_VS_UP_COMPARE: {
    category: "lukso",
    summary: "Fragmented EOA boxes next to a single smart-account core.",
    params: [
      `${BADGE_NOTE}. label: "SMART ACCOUNT"; labels: "FRAGMENTED EOAS"`,
    ],
    // Side-by-side labels need more width than the default shot gives them.
    camera() { return { pos: [0, 1.0, 11.4], look: [0, 0, 0] }; },
    update(rig, { u, t, params }) {
      rig.seedCompareGroup.visible = true;
      rig._applyBadgeOverrides(rig.seedCompareBadges, params);
      rig.eoaBoxes.forEach((box, idx) => {
        box.rotation.x = t * 0.7 + idx;
        box.rotation.y = t * 0.5 + idx;
      });
      rig.smartCore.rotation.y = t * 1.1;
      rig.smartCore.scale.setScalar(0.85 + easeOutCubic(u) * 0.25);
    },
  },
};
