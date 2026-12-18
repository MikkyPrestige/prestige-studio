import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP16 + LSP23: the same factory and the same deployment on a second chain give the same address. Two chain panels
// side by side, each with a factory block. The same call packet drops into both; the same address tag lands in both;
// then an equals sign lights between them.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const PANEL_X = 0.78;
const FACTORY_Y = 1.85;
const TAG_Y = 1.15;
const PATTERN = [0.34, 0.2, 0.28];

function buildChainsMatch(rig) {
  rig.chainsMatchGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const panelGeo = new THREE.BoxGeometry(1.15, 1.4, 0.08);
  const panel = (x, mark) => {
    const p = new THREE.Mesh(panelGeo, rig.obsidianMat);
    p.add(rig.bodyEdges(panelGeo));
    mark.position.set(-0.4, 0.55, 0.08);
    p.add(mark);
    p.position.set(x, 1.45, 0);
    return p;
  };
  // Two chains: a ball marks one, a diamond the other.
  rig.cmPanels = [
    panel(-PANEL_X, new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), glow)),
    panel(PANEL_X, new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), glow)),
  ];

  const facGeo = new THREE.BoxGeometry(0.6, 0.3, 0.1);
  rig.cmFactories = [-PANEL_X, PANEL_X].map((x) => {
    const f = new THREE.Mesh(facGeo, rig.obsidianMat);
    f.add(rig.bodyEdges(facGeo));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.03), glow);
    bar.position.set(0, 0, 0.07);
    f.add(bar);
    f.position.set(x, FACTORY_Y, 0.06);
    return f;
  });

  // The same call drops into both factories.
  rig.cmPackets = [-PANEL_X, PANEL_X].map((x) => {
    const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);
    p.userData.x = x;
    return p;
  });

  // The same address tag in both panels.
  const tagGeo = new THREE.BoxGeometry(0.7, 0.24, 0.05);
  rig.cmTags = [-PANEL_X, PANEL_X].map((x) => {
    const tag = new THREE.Mesh(tagGeo, rig.obsidianMat);
    tag.add(rig.bodyEdges(tagGeo));
    PATTERN.forEach((w, i) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.03), lit);
      bar.position.set(-0.3 + w / 2, 0.06 - i * 0.06, 0.04);
      tag.add(bar);
    });
    tag.position.set(x, TAG_Y, 0.06);
    return tag;
  });

  // Equals sign between the panels.
  rig.cmEquals = new THREE.Group();
  [0.06, -0.06].forEach((y) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.03), lit);
    bar.position.set(0, y, 0);
    rig.cmEquals.add(bar);
  });
  rig.cmEquals.position.set(0, TAG_Y, 0.1);

  rig.chainsMatchGroup.add(...rig.cmPanels, ...rig.cmFactories, ...rig.cmPackets, ...rig.cmTags, rig.cmEquals);

  const mainBadge = rig._registerBadge("SAME INPUTS, SAME ADDRESS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("LSP16 + LSP23 SALT", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.chainsMatchGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.chainsMatchBadges = [
    { badge: mainBadge, defaultText: "SAME INPUTS, SAME ADDRESS" },
    { badge: subBadge, defaultText: "LSP16 + LSP23 SALT" },
  ];
}

export const parts = [
  { name: "ChainsMatch", group: "chainsMatchGroup", build: buildChainsMatch },
];

export const entries = {
  CHAINS_MATCH: {
    category: "lukso",
    summary: "Two chain panels, each with a factory block. The same call drops into both, the same address tag lands in both, and then an equals sign lights between them.",
    params: [
      `${BADGE_NOTE}. label: "SAME INPUTS, SAME ADDRESS"; labels: "LSP16 + LSP23 SALT"`,
    ],
    update(rig, { u, t, params }) {
      rig.chainsMatchGroup.visible = true;
      rig._applyBadgeOverrides(rig.chainsMatchBadges, params);

      rig.cmPanels.forEach((p) => p.scale.setScalar(pop((u - 0.04) / 0.1)));
      rig.cmFactories.forEach((f) => f.scale.setScalar(pop((u - 0.16) / 0.1)));

      // The same call, at the same moment, into each factory.
      const k = (u - 0.34) / 0.16;
      rig.cmPackets.forEach((p) => {
        p.visible = k > 0 && k < 1;
        if (!p.visible) return;
        const e = easeInOutCubic(k);
        p.position.set(p.userData.x, lerp(FACTORY_Y + 0.5, FACTORY_Y, e), 0.14);
        p.rotation.y = t * 4;
      });

      // The same tag, at the same moment, in each panel.
      rig.cmTags.forEach((tag) => tag.scale.setScalar(pop((u - 0.6) / 0.1)));
      rig.cmEquals.scale.setScalar(pop((u - 0.8) / 0.08));
    },
  },
};
