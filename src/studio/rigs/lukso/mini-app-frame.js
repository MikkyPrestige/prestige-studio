import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// An IFRAME tile: a small web app window sits inside a profile tile and keeps running there.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const BARS = 5;
const BASE_Y = -0.5; // bottom of the app's content area, inside the window

function buildMiniAppFrame(rig) {
  rig.miniAppGroup.visible = false;

  const hostGeo = new THREE.BoxGeometry(2.6, 1.75, 0.08);
  const host = new THREE.Mesh(hostGeo, rig.obsidianMat);
  host.add(rig.bodyEdges(hostGeo));
  host.position.set(0, 1.0, -0.05);
  rig.miniAppGroup.add(host);

  rig.maWindow = new THREE.Group();
  const winGeo = new THREE.BoxGeometry(2.0, 1.25, 0.06);
  const win = new THREE.Mesh(winGeo, rig.obsidianMat);
  win.add(rig.bodyEdges(winGeo));
  rig.maWindow.add(win);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.07), rig.tintMat(SOLID_LIT));
  bar.position.set(0, 0.55, 0.02);
  rig.maWindow.add(bar);
  [-0.85, -0.72, -0.59].forEach((x) => {
    const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), rig.obsidianMat);
    dot.position.set(x, 0.55, 0.07);
    rig.maWindow.add(dot);
  });
  rig.maWindow.position.set(0, 1.0, 0.05);

  // The app's own content: bars that keep moving.
  rig.maBars = Array.from({ length: BARS }, (_, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1, 0.06), rig.tintMat(SURFACE_GLOW));
    b.position.x = (i - (BARS - 1) / 2) * 0.34;
    rig.maWindow.add(b);
    return b;
  });
  rig.miniAppGroup.add(rig.maWindow);

  const mainBadge = rig._registerBadge("IFRAME TILE", "primary");
  mainBadge.sprite.position.set(0, -0.35, 0.4);
  const appBadge = rig._registerBadge("WEB APP IN YOUR PROFILE", "secondary");
  appBadge.sprite.position.set(0, -0.95, 0.3);
  rig.miniAppGroup.add(mainBadge.sprite, appBadge.sprite);
  rig.miniAppBadges = [
    { badge: mainBadge, defaultText: "IFRAME TILE" },
    { badge: appBadge, defaultText: "WEB APP IN YOUR PROFILE" },
  ];
}

export const parts = [
  { name: "MiniAppFrame", group: "miniAppGroup", build: buildMiniAppFrame },
];

export const entries = {
  MINI_APP_FRAME: {
    category: "lukso",
    summary: "A web app window settles inside a profile tile and keeps running, its bars moving, inside the tile's border.",
    params: [
      `${BADGE_NOTE}. label: "IFRAME TILE"; labels: "WEB APP IN YOUR PROFILE"`,
    ],
    update(rig, { u, t, params }) {
      rig.miniAppGroup.visible = true;
      rig._applyBadgeOverrides(rig.miniAppBadges, params);

      const k = easeInOutCubic(u / 0.3);
      rig.maWindow.scale.setScalar(THREE.MathUtils.lerp(0.25, 1, k));
      rig.maWindow.position.y = THREE.MathUtils.lerp(0.4, 1.0, k);

      // The app's content only starts moving once the window has settled.
      const run = clamp01((u - 0.3) / 0.1);
      rig.maBars.forEach((b, i) => {
        const wave = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.3);
        const h = Math.max(0.001, (0.15 + 0.55 * wave) * run);
        b.scale.y = h;
        b.position.y = BASE_Y + h / 2;
      });
    },
  },
};
