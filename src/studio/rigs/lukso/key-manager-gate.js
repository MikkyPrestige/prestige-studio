import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

function buildKeyManagerGate(rig) {
  rig.keyManagerGroup.visible = false;

  const ctrlGeo = new THREE.OctahedronGeometry(0.38, 0);
  rig.kmController = new THREE.Mesh(ctrlGeo, rig.obsidianMat);
  rig.kmController.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(ctrlGeo), rig.wireMat),
  );
  rig.kmController.position.set(0, 1.55, 0);
  rig.keyManagerGroup.add(rig.kmController);

  const ctrlBadge = rig._registerBadge("CONTROLLER KEY", "secondary");
  ctrlBadge.sprite.position.set(0, 2.15, 0.3);
  rig.keyManagerGroup.add(ctrlBadge.sprite);

  const gateGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.14, 6);
  rig.kmShield = new THREE.Mesh(gateGeo, rig.obsidianMat);
  rig.kmShield.rotation.x = Math.PI / 2;
  rig.kmShield.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(gateGeo), rig.wireMat),
  );
  rig.keyManagerGroup.add(rig.kmShield);

  const kmBadge = rig._registerBadge("LSP6 KEY MANAGER", "primary");
  kmBadge.sprite.position.set(0, 0.0, 0.65);
  rig.keyManagerGroup.add(kmBadge.sprite);

  const upGeo = new THREE.IcosahedronGeometry(0.45, 0);
  rig.kmTarget = new THREE.Mesh(upGeo, rig.obsidianMat);
  rig.kmTarget.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(upGeo), rig.wireMat),
  );
  rig.kmTarget.position.set(0, -1.55, 0);
  rig.keyManagerGroup.add(rig.kmTarget);

  const upBadge = rig._registerBadge("UNIVERSAL PROFILE", "secondary");
  upBadge.sprite.position.set(0, -2.18, 0.3);
  rig.keyManagerGroup.add(upBadge.sprite);

  rig.kmPulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 12),
    rig.glowMat,
  );
  rig.keyManagerGroup.add(rig.kmPulse);

  rig.keyManagerBadges = [
    { badge: kmBadge, defaultText: "LSP6 KEY MANAGER" },
    { badge: ctrlBadge, defaultText: "CONTROLLER KEY" },
    { badge: upBadge, defaultText: "UNIVERSAL PROFILE" },
  ];
}

export const parts = [
  { name: "KeyManagerGate", group: "keyManagerGroup", build: buildKeyManagerGate },
];

export const entries = {
  KEY_MANAGER_GATE: {
    category: "lukso",
    // Pulled back and raised so the labels clear the caption box and the brand strip.
    camera() { return { pos: [0, 0.6, 9.6], look: [0, -0.4, 0] }; },
    summary: "Controller key passes a pulse through the LSP6 Key Manager to the profile.",
    params: [
      `${BADGE_NOTE}. label: "LSP6 KEY MANAGER"; labels: "CONTROLLER KEY", "UNIVERSAL PROFILE"`,
    ],
    update(rig, { u, t, params }) {
      rig.keyManagerGroup.visible = true;
      rig._applyBadgeOverrides(rig.keyManagerBadges, params);
      rig.kmController.rotation.y = t * 0.9;
      rig.kmShield.rotation.z = t * 0.5;
      rig.kmTarget.rotation.y = -t * 0.8;
      const beamY = THREE.MathUtils.lerp(1.4, -1.4, easeInOutCubic(u));
      rig.kmPulse.position.set(0, beamY, 0.25);
    },
  },
};
