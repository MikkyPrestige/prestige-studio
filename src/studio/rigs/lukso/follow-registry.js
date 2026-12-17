import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP26: one shared registry contract holds who follows who. A contract block sits at the top; three different
// apps (a list app, a tile app, a chart app) hang off it by links and all read from the same place.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const HUB = [0, 1.8];
const APPS = [[-0.98, 1.15], [0.98, 1.15], [0, 0.72]];

function buildFollowRegistry(rig) {
  rig.followRegistryGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The contract: a block with three rows inside.
  const hubGeo = new THREE.BoxGeometry(0.9, 0.55, 0.2);
  rig.frHub = new THREE.Mesh(hubGeo, rig.obsidianMat);
  rig.frHub.add(rig.bodyEdges(hubGeo));
  [0.14, 0, -0.14].forEach((y, i) => {
    const row = new THREE.Mesh(new THREE.BoxGeometry(0.6 - i * 0.1, 0.07, 0.04), glow);
    row.position.set(-i * 0.05, y, 0.12);
    rig.frHub.add(row);
  });
  rig.frHub.position.set(HUB[0], HUB[1], 0);

  // Three apps, each drawn differently so they read as different apps.
  const winGeo = new THREE.BoxGeometry(0.66, 0.5, 0.1);
  const bar = (w, h, x, y, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), mat);
    m.position.set(x, y, 0.07);
    return m;
  };
  rig.frApps = APPS.map(([x, y], i) => {
    const g = new THREE.Group();
    const win = new THREE.Mesh(winGeo, rig.obsidianMat);
    win.add(rig.bodyEdges(winGeo));
    g.add(win);
    g.add(bar(0.54, 0.06, 0, 0.17, lit)); // title bar
    if (i === 0) [0.05, -0.07, -0.19].forEach((yy) => g.add(bar(0.44, 0.06, 0, yy, glow))); // list rows
    if (i === 1) [[-0.13, 0.04], [0.13, 0.04], [-0.13, -0.12], [0.13, -0.12]].forEach(([xx, yy]) => g.add(bar(0.22, 0.12, xx, yy, glow))); // tiles
    if (i === 2) [[-0.22, 0.1], [-0.11, 0.2], [0, 0.14], [0.11, 0.26], [0.22, 0.18]].forEach(([xx, h]) => g.add(bar(0.07, h, xx, -0.2 + h / 2, glow))); // chart bars
    g.position.set(x, y, 0);
    return g;
  });

  // Links: a pivot at the contract, rotated toward the app; the bar inside it grows out to the app.
  rig.frLinks = APPS.map(([x, y]) => {
    const dx = x - HUB[0];
    const dy = y - HUB[1];
    const d = Math.hypot(dx, dy);
    const pivot = new THREE.Group();
    pivot.position.set(HUB[0], HUB[1], -0.1);
    pivot.rotation.z = Math.atan2(dy, dx);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(d, 0.035, 0.03), glow);
    bar.position.x = d / 2;
    pivot.add(bar);
    pivot.userData.len = d;
    pivot.userData.to = [x, y];
    return pivot;
  });

  // Read packets: small shapes that run from the contract to each app once the links are in.
  const pktGeo = new THREE.OctahedronGeometry(0.07, 0);
  rig.frPackets = APPS.map(() => new THREE.Mesh(pktGeo, lit));

  rig.followRegistryGroup.add(rig.frHub, ...rig.frApps, ...rig.frLinks, ...rig.frPackets);

  const mainBadge = rig._registerBadge("LSP26", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("ONE SHARED REGISTRY", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.followRegistryGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.followRegistryBadges = [
    { badge: mainBadge, defaultText: "LSP26" },
    { badge: subBadge, defaultText: "ONE SHARED REGISTRY" },
  ];
}

export const parts = [
  { name: "FollowRegistry", group: "followRegistryGroup", build: buildFollowRegistry },
];

export const entries = {
  FOLLOW_REGISTRY: {
    category: "lukso",
    summary: "One contract block at the top; three different apps (list, tiles, chart) link to it one after another, then read packets run from the contract to each app.",
    params: [
      `${BADGE_NOTE}. label: "LSP26"; labels: "ONE SHARED REGISTRY"`,
    ],
    update(rig, { u, t, params }) {
      rig.followRegistryGroup.visible = true;
      rig._applyBadgeOverrides(rig.followRegistryBadges, params);

      rig.frHub.scale.setScalar(pop((u - 0.04) / 0.12));
      rig.frHub.position.z = 0;

      rig.frApps.forEach((app, i) => {
        const start = 0.24 + i * 0.12;
        rig.frLinks[i].scale.x = pop((u - start) / 0.12);
        app.scale.setScalar(pop((u - start - 0.08) / 0.1));
      });

      // Read packets only run once every app is linked.
      rig.frPackets.forEach((p, i) => {
        const on = u > 0.64;
        p.visible = on;
        if (!on) return;
        const [ax, ay] = rig.frLinks[i].userData.to;
        const phase = (t * 0.7 + i * 0.33) % 1;
        const k = easeInOutCubic(phase) * 0.8;
        p.position.set(HUB[0] + (ax - HUB[0]) * k, HUB[1] + (ay - HUB[1]) * k, 0.02);
        p.rotation.y = t * 3;
        p.scale.setScalar(0.5 + 0.5 * Math.sin(Math.PI * phase));
      });
    },
  },
};
