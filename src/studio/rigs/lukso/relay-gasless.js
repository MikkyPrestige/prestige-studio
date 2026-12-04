import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

function buildRelayGasless(rig) {
  rig.relayerGroup.visible = false;

  const userNode = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 16, 16),
    rig.obsidianMat,
  );
  userNode.position.set(0, 1.5, 0);
  const userBadge = rig._registerBadge("USER (0 LYX GAS)", "secondary");
  userBadge.sprite.position.set(0, 2.08, 0.3);

  const relayNode = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.52, 0),
    rig.obsidianMat,
  );
  relayNode.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(relayNode.geometry),
      rig.wireMat,
    ),
  );
  relayNode.position.set(0, 0, 0);
  const relayBadge = rig._registerBadge("RELAYER SERVICE", "primary");
  relayBadge.sprite.position.set(0, -0.68, 0.35);

  const chainNode = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.65, 0.65),
    rig.obsidianMat,
  );
  chainNode.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(chainNode.geometry),
      rig.wireMat,
    ),
  );
  chainNode.position.set(0, -1.65, 0);
  const chainBadge = rig._registerBadge("EXECUTED ON LUKSO", "secondary");
  chainBadge.sprite.position.set(0, -2.25, 0.3);

  rig.relayPulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 12),
    rig.glowMat,
  );
  rig.relayerGroup.add(
    userNode,
    userBadge.sprite,
    relayNode,
    relayBadge.sprite,
    chainNode,
    chainBadge.sprite,
    rig.relayPulse,
  );

  rig.relayerBadges = [
    { badge: relayBadge, defaultText: "RELAYER SERVICE" },
    { badge: userBadge, defaultText: "USER (0 LYX GAS)" },
    { badge: chainBadge, defaultText: "EXECUTED ON LUKSO" },
  ];
}

export const parts = [
  { name: "RelayGasless", group: "relayerGroup", build: buildRelayGasless },
];

export const entries = {
  RELAY_GASLESS: {
    category: "lukso",
    // Pulled back and raised so the labels clear the caption box and the brand strip.
    camera() { return { pos: [0, 0.5, 9.6], look: [0, -0.5, 0] }; },
    summary: "A transaction pulse flows from the user through a relayer to the chain.",
    params: [
      `${BADGE_NOTE}. label: "RELAYER SERVICE"; labels: "USER (0 LYX GAS)", "EXECUTED ON LUKSO"`,
    ],
    update(rig, { u, params }) {
      rig.relayerGroup.visible = true;
      rig._applyBadgeOverrides(rig.relayerBadges, params);
      const flowY = THREE.MathUtils.lerp(1.45, -1.55, easeInOutCubic(u));
      rig.relayPulse.position.set(0, flowY, 0.25);
    },
  },
};
