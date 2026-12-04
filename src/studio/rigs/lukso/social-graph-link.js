import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";

function buildSocialGraphLink(rig) {
  rig.socialGraphGroup.visible = false;
  rig.socialNodes = [];
  const pts = [
    new THREE.Vector3(0, 1.35, 0),
    new THREE.Vector3(-1.25, 0.1, 0),
    new THREE.Vector3(1.25, 0.1, 0),
    new THREE.Vector3(-0.85, -1.25, 0),
    new THREE.Vector3(0.85, -1.25, 0),
  ];

  pts.forEach((p) => {
    const geo = new THREE.OctahedronGeometry(0.4, 0);
    const mesh = new THREE.Mesh(geo, rig.obsidianMat);
    mesh.add(rig.fatEdges(geo));
    mesh.position.copy(p);
    rig.socialGraphGroup.add(mesh);
    rig.socialNodes.push(mesh);
  });

  const pairs = [
    [0, 1],
    [0, 2],
    [1, 2],
    [1, 3],
    [2, 4],
    [3, 4],
  ];
  const links = new LineSegmentsGeometry().setPositions(
    pairs.flatMap(([a, b]) => [pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z]),
  );
  const linkLines = new LineSegments2(links, rig.fatWireMat);
  linkLines.frustumCulled = false;
  rig.socialGraphGroup.add(linkLines);

  const graphBadge = rig._registerBadge("LSP26 SOCIAL GRAPH", "primary");
  graphBadge.sprite.position.set(0, -1.95, 0.4);
  rig.socialGraphGroup.add(graphBadge.sprite);

  rig.socialGraphBadges = [
    { badge: graphBadge, defaultText: "LSP26 SOCIAL GRAPH" },
  ];
}

export const parts = [
  { name: "SocialGraphLink", group: "socialGraphGroup", build: buildSocialGraphLink },
];

export const entries = {
  SOCIAL_GRAPH_LINK: {
    category: "lukso",
    // Raised in the frame so the bottom label stays above the caption box.
    camera() { return { pos: [0, 0.5, 8.8], look: [0, -0.5, 0] }; },
    summary: "Linked profile nodes pulsing as a social graph.",
    params: [`label only. label: "LSP26 SOCIAL GRAPH" (no secondary badges)`],
    update(rig, { t, params }) {
      rig.socialGraphGroup.visible = true;
      rig._applyBadgeOverrides(rig.socialGraphBadges, params);
      rig.socialNodes.forEach((node, idx) => {
        node.rotation.y = t * 1.0 + idx;
        node.scale.setScalar(0.85 + Math.sin(t * 3 + idx) * 0.15);
      });
    },
  },
};
