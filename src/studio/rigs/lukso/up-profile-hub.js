import * as THREE from "three";
import { BADGE_NOTE } from "../badge.js";

function buildUpProfileHub(rig) {
  rig.upHubGroup.visible = false;

  const hubGeo = new THREE.OctahedronGeometry(0.72, 0);
  rig.upHubCore = new THREE.Mesh(hubGeo, rig.obsidianMat);
  rig.upHubCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(hubGeo), rig.wireMat),
  );
  rig.upHubGroup.add(rig.upHubCore);

  rig.upHubHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.25, 0.026, 12, 64),
    rig.glowMat,
  );
  rig.upHubGroup.add(rig.upHubHalo);

  rig.upMainBadge = rig._registerBadge("UNIVERSAL PROFILE", "primary");
  rig.upMainBadge.sprite.position.set(0, 1.45, 0.4);
  rig.upHubGroup.add(rig.upMainBadge.sprite);

  const orbitLabels = ["LSP3 METADATA", "LSP7 / LSP8 ASSETS", "SOCIAL GRAPH"];
  rig.upOrbitNodes = orbitLabels.map((lbl, idx) => {
    const node = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.32),
      rig.obsidianMat,
    );
    node.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(node.geometry),
        rig.wireMat,
      ),
    );
    const badge = rig._registerBadge(lbl, "secondary");
    rig.upHubGroup.add(node, badge.sprite);
    return { node, badge, angle: (idx / 3) * Math.PI * 2 };
  });

  rig.upHubBadges = [
    { badge: rig.upMainBadge, defaultText: "UNIVERSAL PROFILE" },
    ...rig.upOrbitNodes.map((n) => ({
      badge: n.badge,
      defaultText: n.badge.text,
    })),
  ];
}

export const parts = [
  { name: "UpProfileHub", group: "upHubGroup", build: buildUpProfileHub },
];

export const entries = {
  UP_PROFILE_HUB: {
    category: "lukso",
    summary: "Universal Profile hub with three orbiting data nodes.",
    params: [
      `${BADGE_NOTE}. label: "UNIVERSAL PROFILE"; labels: "LSP3 METADATA", "LSP7 / LSP8 ASSETS", "SOCIAL GRAPH"`,
    ],
    // Side-by-side labels need more width than the default shot gives them.
    camera() { return { pos: [0, 1.0, 11.4], look: [0, 0, 0] }; },
    update(rig, { t, params }) {
      rig.upHubGroup.visible = true;
      rig._applyBadgeOverrides(rig.upHubBadges, params);
      rig.upHubCore.rotation.y = t * 0.8;
      rig.upHubHalo.rotation.x = 0.45 + Math.sin(t) * 0.15;
      rig.upOrbitNodes.forEach((item, idx) => {
        const a = item.angle + t * 0.65;
        item.node.position.set(
          Math.cos(a) * 1.45,
          Math.sin(a) * 0.85,
          Math.sin(a) * 0.4,
        );
        item.node.rotation.y = t * 1.2 + idx;
        item.badge.sprite.position.set(
          item.node.position.x,
          item.node.position.y - 0.36,
          item.node.position.z + 0.3,
        );
      });
    },
  },
};
