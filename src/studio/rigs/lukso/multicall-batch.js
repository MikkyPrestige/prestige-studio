import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

function buildMulticallBatch(rig) {
  rig.multicallGroup.visible = false;

  const steps = ["1. APPROVE", "2. SWAP", "3. STAKE"];
  rig.mcInputs = steps.map((lbl, idx) => {
    const y = 1.4 - idx * 0.85;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.38, 0.38),
      rig.obsidianMat,
    );
    box.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(box.geometry),
        rig.wireMat,
      ),
    );
    box.position.set(-1.15, y, 0);

    const badge = rig._registerBadge(lbl, "secondary");
    badge.sprite.position.set(-1.15, y - 0.36, 0.25);
    rig.multicallGroup.add(box, badge.sprite);
    return { box, startY: y, badge, defaultText: lbl };
  });

  const targetGeo = new THREE.OctahedronGeometry(0.65, 0);
  rig.mcTarget = new THREE.Mesh(targetGeo, rig.obsidianMat);
  rig.mcTarget.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(targetGeo), rig.wireMat),
  );
  rig.mcTarget.position.set(1.1, 0.55, 0);
  rig.multicallGroup.add(rig.mcTarget);

  const batchBadge = rig._registerBadge("1-CLICK MULTICALL", "primary");
  batchBadge.sprite.position.set(0.35, -1.45, 0.4);
  rig.multicallGroup.add(batchBadge.sprite);

  rig.multicallBadges = [
    { badge: batchBadge, defaultText: "1-CLICK MULTICALL" },
    ...rig.mcInputs.map((m) => ({
      badge: m.badge,
      defaultText: m.defaultText,
    })),
  ];
}

export const parts = [
  { name: "MulticallBatch", group: "multicallGroup", build: buildMulticallBatch },
];

export const entries = {
  MULTICALL_BATCH: {
    category: "lukso",
    summary: "Three separate calls merge into one batched transaction.",
    params: [
      `${BADGE_NOTE}. label: "1-CLICK MULTICALL"; labels: "1. APPROVE", "2. SWAP", "3. STAKE"`,
    ],
    // Side-by-side labels need more width than the default shot gives them.
    camera() { return { pos: [0, 1.0, 11.4], look: [0, 0, 0] }; },
    update(rig, { u, t, params }) {
      rig.multicallGroup.visible = true;
      rig._applyBadgeOverrides(rig.multicallBadges, params);
      const merge = easeInOutCubic(u);
      rig.mcInputs.forEach(({ box, startY }, idx) => {
        box.position.x = THREE.MathUtils.lerp(-1.15, 0.85, merge);
        box.position.y = THREE.MathUtils.lerp(startY, 0.55, merge);
        box.rotation.y = t * 1.4 + idx;
      });
      rig.mcTarget.rotation.y = t * 1.0;
      rig.mcTarget.scale.setScalar(0.85 + merge * 0.35);
    },
  },
};
