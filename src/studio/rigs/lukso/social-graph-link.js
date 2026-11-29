import * as THREE from "three";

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
    const geo = new THREE.OctahedronGeometry(0.34, 0);
    const mesh = new THREE.Mesh(geo, rig.obsidianMat);
    mesh.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(geo), rig.wireMat),
    );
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
  pairs.forEach(([a, b]) => {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      pts[a],
      pts[b],
    ]);
    rig.socialGraphGroup.add(new THREE.Line(lineGeo, rig.wireMat));
  });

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
