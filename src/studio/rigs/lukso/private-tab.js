import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A "private" Grid tab is only hidden by the app. Left: the app view, with a lock over the tab's content.
// Right: the same tab's data on the chain, open for anyone, with an eye reading it.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const LEFT_X = -0.95;
const RIGHT_X = 0.95;
const Y = 1.0;

function buildPrivateTab(rig) {
  rig.privateTabGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const panelGeo = new THREE.BoxGeometry(1.6, 1.5, 0.08);
  const content = (x) => {
    const panel = new THREE.Mesh(panelGeo, rig.obsidianMat);
    panel.add(rig.bodyEdges(panelGeo));
    panel.position.set(x, Y, 0);
    rig.privateTabGroup.add(panel);
    return panel;
  };
  const appPanel = content(LEFT_X);
  const dataPanel = content(RIGHT_X);

  // Both panels hold the same tab: a title bar, two tiles and a text line.
  [appPanel, dataPanel].forEach((panel) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.06), lit);
    bar.position.set(0, 0.57, 0.07);
    const tileGeo = new THREE.BoxGeometry(0.62, 0.5, 0.05);
    [-0.35, 0.35].forEach((x) => {
      const tile = new THREE.Mesh(tileGeo, rig.obsidianMat);
      tile.add(rig.bodyEdges(tileGeo));
      tile.position.set(x, 0.12, 0.07);
      const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), glow);
      mark.position.z = 0.05;
      tile.add(mark);
      panel.add(tile);
    });
    const line = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.06), glow);
    line.position.set(0, -0.35, 0.07);
    panel.add(bar, line);
  });

  // The veil and lock: drawn over the app view only.
  const veilGeo = new THREE.BoxGeometry(1.5, 1.05, 0.1);
  rig.ptVeil = new THREE.Mesh(veilGeo, rig.obsidianMat);
  rig.ptVeil.add(rig.bodyEdges(veilGeo));
  rig.ptVeil.position.set(LEFT_X, Y - 0.15, 0.2);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.08), lit);
  body.position.set(0, -0.06, 0.08);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 16, Math.PI), lit);
  shackle.position.set(0, 0.1, 0.08);
  rig.ptVeil.add(body, shackle);

  // The eye reads the open panel on the right.
  rig.ptEye = new THREE.Group();
  const lid = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 28), lit);
  lid.scale.set(1, 0.5, 1);
  rig.ptPupil = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), glow);
  rig.ptEye.add(lid, rig.ptPupil);
  rig.ptEye.position.set(RIGHT_X, 2.0, 0.1);

  rig.privateTabGroup.add(rig.ptVeil, rig.ptEye);

  const mainBadge = rig._registerBadge("PRIVATE IS A HINT", "primary");
  mainBadge.sprite.position.set(0, -0.4, 0.4);
  const dataBadge = rig._registerBadge("ONCHAIN DATA IS PUBLIC", "secondary");
  dataBadge.sprite.position.set(0, -1.0, 0.3);
  rig.privateTabGroup.add(mainBadge.sprite, dataBadge.sprite);
  rig.privateTabBadges = [
    { badge: mainBadge, defaultText: "PRIVATE IS A HINT" },
    { badge: dataBadge, defaultText: "ONCHAIN DATA IS PUBLIC" },
  ];
}

export const parts = [
  { name: "PrivateTab", group: "privateTabGroup", build: buildPrivateTab },
];

export const entries = {
  PRIVATE_TAB: {
    category: "lukso",
    summary: "The app view of a private tab is covered by a lock, while the same tab's data on the chain stays open and an eye reads it.",
    params: [
      `${BADGE_NOTE}. label: "PRIVATE IS A HINT"; labels: "ONCHAIN DATA IS PUBLIC"`,
    ],
    update(rig, { u, t, params }) {
      rig.privateTabGroup.visible = true;
      rig._applyBadgeOverrides(rig.privateTabBadges, params);

      // The lock grows over the app view; the eye opens over the data and keeps reading.
      const drop = easeInOutCubic((u - 0.1) / 0.25);
      rig.ptVeil.scale.setScalar(Math.max(0.001, drop));
      const open = Math.max(0.001, easeInOutCubic((u - 0.4) / 0.2));
      rig.ptEye.scale.set(1, open, 1);
      rig.ptPupil.position.set(0.12 * Math.sin(t * 1.4), 0, 0.05);
      rig.ptPupil.scale.setScalar(clamp01((u - 0.45) / 0.1) + 0.001);
    },
  },
};
