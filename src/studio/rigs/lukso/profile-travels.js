import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// One profile, every app: three different app windows, and the same profile mark hops into each of them.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const WIN_X = [-1.2, 0, 1.2];
const WIN_Y = 1.0;
const AVATAR = (i) => new THREE.Vector3(WIN_X[i] - 0.28, WIN_Y + 0.42, 0.12);

function buildProfileTravels(rig) {
  rig.travelsGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const winGeo = new THREE.BoxGeometry(1.0, 1.5, 0.08);
  rig.ptWindows = WIN_X.map((x, i) => {
    const win = new THREE.Mesh(winGeo, rig.obsidianMat);
    win.add(rig.bodyEdges(winGeo));
    win.position.set(x, WIN_Y, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.05), lit);
    bar.position.set(0, 0.65, 0.07);
    win.add(bar);
    // Each app lays itself out differently: lines, tiles, bars.
    if (i === 0) {
      [0.0, -0.2, -0.4].forEach((y, k) => {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.75 - k * 0.12, 0.07, 0.05), glow);
        l.position.set(0, y, 0.07);
        win.add(l);
      });
    } else if (i === 1) {
      [[-0.2, -0.05], [0.2, -0.05], [-0.2, -0.4], [0.2, -0.4]].forEach(([tx, ty]) => {
        const g = new THREE.BoxGeometry(0.32, 0.28, 0.04);
        const tile = new THREE.Mesh(g, rig.obsidianMat);
        tile.add(rig.bodyEdges(g));
        tile.position.set(tx, ty, 0.07);
        win.add(tile);
      });
    } else {
      [0.25, 0.5, 0.35, 0.6].forEach((h, k) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.05), glow);
        b.position.set(-0.3 + k * 0.2, -0.45 + h / 2, 0.07);
        win.add(b);
      });
    }
    return win;
  });

  // The profile mark in each window, shown once the profile has hopped there; and the mark in flight.
  const avatarGeo = new THREE.IcosahedronGeometry(0.13, 0);
  rig.ptAvatars = WIN_X.map((_, i) => {
    const a = new THREE.Mesh(avatarGeo, lit);
    a.position.copy(AVATAR(i));
    return a;
  });
  rig.ptHop = new THREE.Mesh(avatarGeo, glow);

  rig.travelsGroup.add(...rig.ptWindows, ...rig.ptAvatars, rig.ptHop);

  const mainBadge = rig._registerBadge("ONE PROFILE", "primary");
  mainBadge.sprite.position.set(0, -0.35, 0.4);
  const appBadge = rig._registerBadge("EVERY APP", "secondary");
  appBadge.sprite.position.set(0, -0.95, 0.3);
  rig.travelsGroup.add(mainBadge.sprite, appBadge.sprite);
  rig.travelsBadges = [
    { badge: mainBadge, defaultText: "ONE PROFILE" },
    { badge: appBadge, defaultText: "EVERY APP" },
  ];
}

export const parts = [
  { name: "ProfileTravels", group: "travelsGroup", build: buildProfileTravels },
];

export const entries = {
  PROFILE_TRAVELS: {
    category: "lukso",
    summary: "Three differently laid-out app windows; one profile mark hops from window to window and stays lit in each.",
    params: [
      `${BADGE_NOTE}. label: "ONE PROFILE"; labels: "EVERY APP"`,
    ],
    update(rig, { u, t, params }) {
      rig.travelsGroup.visible = true;
      rig._applyBadgeOverrides(rig.travelsBadges, params);

      rig.ptWindows.forEach((w, i) => w.scale.setScalar(pop((u - i * 0.07) / 0.15)));

      // The mark appears in window 1 at .25, hops to window 2 by .55 and to window 3 by .8.
      const arrive = [0.25, 0.55, 0.8];
      rig.ptAvatars.forEach((a, i) => {
        a.scale.setScalar(pop((u - arrive[i]) / 0.06));
        a.rotation.y = t * 1.2 + i;
      });
      const hopTo = (i) => clamp01((u - (arrive[i] - 0.22)) / 0.22);
      const k1 = hopTo(1);
      const k2 = hopTo(2);
      const hopping = (k1 > 0 && k1 < 1) || (k2 > 0 && k2 < 1);
      rig.ptHop.visible = hopping;
      const [from, to, k] = k1 > 0 && k1 < 1 ? [0, 1, k1] : [1, 2, k2];
      rig.ptHop.position.lerpVectors(AVATAR(from), AVATAR(to), easeInOutCubic(k));
      rig.ptHop.position.y += 0.35 * Math.sin(Math.PI * k);
      rig.ptHop.position.z = 0.25;
      rig.ptHop.rotation.y = t * 4;
    },
  },
};
