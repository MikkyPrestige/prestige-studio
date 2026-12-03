import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

function buildAssetReceiveFlow(rig) {
  rig.assetFlowGroup.visible = false;

  const tokenGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.1, 24);
  rig.flowToken = new THREE.Mesh(tokenGeo, rig.glowMat);
  rig.flowToken.rotation.x = Math.PI / 2;
  rig.flowToken.position.set(-1.35, 0.75, 0);

  rig.flowTokenBadge = rig._registerBadge("LSP7 / LSP8 ASSET", "secondary");
  rig.flowTokenBadge.sprite.position.set(-1.1, 1.45, 0.3);

  const receiverGeo = new THREE.IcosahedronGeometry(0.68, 0);
  rig.flowReceiver = new THREE.Mesh(receiverGeo, rig.obsidianMat);
  rig.flowReceiver.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(receiverGeo),
      rig.wireMat,
    ),
  );
  rig.flowReceiver.position.set(1.1, -0.35, 0);

  const hookBadge = rig._registerBadge("LSP1 UNIVERSAL RECEIVER", "primary");
  hookBadge.sprite.position.set(0.2, -1.5, 0.4);

  rig.assetFlowGroup.add(
    rig.flowToken,
    rig.flowTokenBadge.sprite,
    rig.flowReceiver,
    hookBadge.sprite,
  );

  rig.assetFlowBadges = [
    { badge: hookBadge, defaultText: "LSP1 UNIVERSAL RECEIVER" },
    { badge: rig.flowTokenBadge, defaultText: "LSP7 / LSP8 ASSET" },
  ];
}

export const parts = [
  { name: "AssetReceiveFlow", group: "assetFlowGroup", build: buildAssetReceiveFlow },
];

export const entries = {
  ASSET_RECEIVE_FLOW: {
    category: "lukso",
    summary: "An asset token travels into a Universal Receiver hook.",
    params: [
      `${BADGE_NOTE}. label: "LSP1 UNIVERSAL RECEIVER"; labels: "LSP7 / LSP8 ASSET"`,
    ],
    // Side-by-side labels need more width than the default shot gives them.
    camera() { return { pos: [0, 1.0, 11.4], look: [0, 0, 0] }; },
    update(rig, { u, t, params }) {
      rig.assetFlowGroup.visible = true;
      rig._applyBadgeOverrides(rig.assetFlowBadges, params);
      const travel = easeInOutCubic(u);
      rig.flowToken.position.set(
        THREE.MathUtils.lerp(-1.35, 0.85, travel),
        THREE.MathUtils.lerp(0.75, -0.35, travel),
        0.15,
      );
      rig.flowToken.rotation.z = t * 2.5;
      rig.flowReceiver.rotation.y = t * 0.9;
      rig.flowReceiver.scale.setScalar(
        0.9 + (travel > 0.75 ? (travel - 0.75) * 1.2 : 0),
      );
    },
  },
};
