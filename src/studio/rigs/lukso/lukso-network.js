import * as THREE from "three";
import { easeOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";

// --- 21..31 LUKSO & UNIVERSAL PROFILE CONCEPT RIGS ---
function buildLuksoNetwork(rig) {
  rig.luksoGroup.visible = false;

  const coreGeo = new THREE.IcosahedronGeometry(0.75, 0);
  rig.luksoCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.luksoCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), rig.wireMat),
  );
  rig.luksoGroup.add(rig.luksoCore);

  rig.luksoRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.028, 12, 72),
    rig.glowMat,
  );
  rig.luksoRing.rotation.x = Math.PI / 3;
  rig.luksoGroup.add(rig.luksoRing);

  rig.luksoMainBadge = rig._registerBadge("LUKSO NETWORK", "primary");
  rig.luksoMainBadge.sprite.position.set(0, 1.35, 0.4);
  rig.luksoGroup.add(rig.luksoMainBadge.sprite);

  const pillSpecs = [
    { text: "LYX NATIVE", pos: new THREE.Vector3(-1.35, -0.95, 0.3) },
    { text: "LSP STANDARDS", pos: new THREE.Vector3(1.35, -0.95, 0.3) },
    { text: "CREATIVE ECONOMY", pos: new THREE.Vector3(0, -1.75, 0.3) },
  ];
  rig.luksoSatellites = pillSpecs.map((spec) => {
    const node = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      rig.glowMat,
    );
    node.position.copy(spec.pos).add(new THREE.Vector3(0, 0.42, 0));
    const badge = rig._registerBadge(spec.text, "secondary");
    badge.sprite.position.copy(spec.pos);
    rig.luksoGroup.add(node, badge.sprite);
    return { node, badge };
  });

  rig.luksoBadges = [
    { badge: rig.luksoMainBadge, defaultText: "LUKSO NETWORK" },
    ...rig.luksoSatellites.map((s) => ({
      badge: s.badge,
      defaultText: s.badge.text,
    })),
  ];
}

export const parts = [
  { name: "LuksoNetwork", group: "luksoGroup", build: buildLuksoNetwork },
];

export const entries = {
  LUKSO_NETWORK: {
    category: "lukso",
    summary: "Network core with a ring and three satellite concept badges.",
    params: [
      `${BADGE_NOTE}. label: "LUKSO NETWORK"; labels: "LYX NATIVE", "LSP STANDARDS", "CREATIVE ECONOMY"`,
    ],
    // Side-by-side labels need more width than the default shot gives them.
    camera() { return { pos: [0, 1.0, 11.4], look: [0, 0, 0] }; },
    update(rig, { u, t, params }) {
      rig.luksoGroup.visible = true;
      rig._applyBadgeOverrides(rig.luksoBadges, params);
      const enter = easeOutCubic(u);
      rig.luksoCore.rotation.y = t * 0.9;
      rig.luksoCore.scale.setScalar(0.5 + enter * 0.55);
      rig.luksoRing.rotation.z = t * 0.7;
    },
  },
};
