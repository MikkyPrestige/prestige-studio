import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SURFACE_GLOW } from "../../stage-constants.js";

// LSP23: the two addresses can be worked out before anything exists. Two ghost outlines (a profile and a Key Manager)
// appear first, then an address tag over each. Only after that do the solid contracts fill the outlines. The tags
// never change from the moment they appear: the address was known first.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const SPOTS = [[-0.8, 1.45], [0.8, 1.45]];
const TAG_PATTERNS = [[0.3, 0.2, 0.3], [0.14, 0.3, 0.22]];

function buildAddressPreview(rig) {
  rig.addressPreviewGroup.visible = false;
  const glow = rig.tintMat(SURFACE_GLOW);

  const geo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  // The ghost is the outline alone; the solid body is a separate mesh that grows inside it later.
  rig.apvGhosts = SPOTS.map(([x, y]) => {
    const g = rig.bodyEdges(geo);
    g.position.set(x, y, 0);
    return g;
  });
  rig.apvSolids = SPOTS.map(([x, y], i) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.12), rig.obsidianMat);
    const core = i === 0 ? new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow) : new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow);
    core.position.z = 0.1;
    s.add(core);
    s.position.set(x, y, 0);
    return s;
  });

  // The address tags: one over each outline, each with its own bar pattern.
  const tagGeo = new THREE.BoxGeometry(0.5, 0.26, 0.05);
  rig.apvTags = SPOTS.map(([x, y], i) => {
    const t = new THREE.Mesh(tagGeo, rig.obsidianMat);
    t.add(rig.bodyEdges(tagGeo));
    TAG_PATTERNS[i].forEach((w, j) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.04), glow);
      b.position.set(-0.2 + w / 2, 0.07 - j * 0.07, 0.04);
      t.add(b);
    });
    t.position.set(x, y + 0.66, 0.02);
    return t;
  });

  rig.addressPreviewGroup.add(...rig.apvGhosts, ...rig.apvSolids, ...rig.apvTags);

  const mainBadge = rig._registerBadge("ADDRESSES KNOWN FIRST", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("THEN DEPLOYED", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.addressPreviewGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.addressPreviewBadges = [
    { badge: mainBadge, defaultText: "ADDRESSES KNOWN FIRST" },
    { badge: subBadge, defaultText: "THEN DEPLOYED" },
  ];
}

export const parts = [
  { name: "AddressPreview", group: "addressPreviewGroup", build: buildAddressPreview },
];

export const entries = {
  ADDRESS_PREVIEW: {
    category: "lukso",
    summary: "Two ghost outlines (a profile and a Key Manager) appear first, then an address tag over each; only then do the solid contracts fill the outlines. The tags never change.",
    params: [
      `${BADGE_NOTE}. label: "ADDRESSES KNOWN FIRST"; labels: "THEN DEPLOYED"`,
    ],
    update(rig, { u, t, params }) {
      rig.addressPreviewGroup.visible = true;
      rig._applyBadgeOverrides(rig.addressPreviewBadges, params);

      rig.apvGhosts.forEach((g, i) => g.scale.setScalar(pop((u - 0.06 - i * 0.04) / 0.1)));
      rig.apvTags.forEach((tag, i) => tag.scale.setScalar(pop((u - 0.3 - i * 0.1) / 0.08)));

      // The solid contracts only appear after both tags are in.
      rig.apvSolids.forEach((s, i) => {
        s.scale.setScalar(pop((u - 0.62 - i * 0.04) / 0.1));
        s.rotation.y = 0;
      });
      rig.apvGhosts.forEach((g, i) => { g.rotation.y = 0; });
    },
  },
};
