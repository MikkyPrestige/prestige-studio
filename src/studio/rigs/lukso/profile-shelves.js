import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP12 and LSP5: a profile keeps two lists. Tokens it made slide onto one shelf, tokens it received onto the other.
const SLOTS = [-0.85, 0, 0.85];
const MADE_Y = 1.25;
const GOT_Y = 0.05;

function buildProfileShelves(rig) {
  rig.shelvesGroup.visible = false;

  const shelfGeo = new THREE.BoxGeometry(2.8, 0.1, 0.5);
  [MADE_Y, GOT_Y].forEach((y) => {
    const shelf = new THREE.Mesh(shelfGeo, rig.obsidianMat);
    shelf.add(rig.bodyEdges(shelfGeo));
    shelf.position.set(0, y - 0.3, 0);
    rig.shelvesGroup.add(shelf);
  });

  const madeGeo = new THREE.DodecahedronGeometry(0.27, 0);
  rig.shMade = SLOTS.map(() => {
    const m = new THREE.Mesh(madeGeo, rig.tintMat(SOLID_LIT));
    m.add(rig.bodyEdges(madeGeo));
    rig.shelvesGroup.add(m);
    return m;
  });
  const gotGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.1, 18);
  rig.shGot = SLOTS.map(() => {
    const m = new THREE.Mesh(gotGeo, rig.tintMat(SURFACE_GLOW));
    m.add(rig.bodyEdges(gotGeo));
    rig.shelvesGroup.add(m);
    return m;
  });

  const gotBadge = rig._registerBadge("LSP5: RECEIVED ASSETS", "primary");
  gotBadge.sprite.position.set(0, -0.65, 0.4);
  const madeBadge = rig._registerBadge("LSP12: ISSUED ASSETS", "secondary");
  madeBadge.sprite.position.set(0, 1.95, 0.3);
  rig.shelvesGroup.add(gotBadge.sprite, madeBadge.sprite);
  rig.shelvesBadges = [
    { badge: gotBadge, defaultText: "LSP5: RECEIVED ASSETS" },
    { badge: madeBadge, defaultText: "LSP12: ISSUED ASSETS" },
  ];
}

export const parts = [
  { name: "ProfileShelves", group: "shelvesGroup", build: buildProfileShelves },
];

export const entries = {
  PROFILE_SHELVES: {
    category: "lukso",
    summary: "Two shelves on a profile: tokens it made slide in from the left, tokens it received slide in from the right.",
    params: [
      `${BADGE_NOTE}. label: "LSP5: RECEIVED ASSETS"; labels: "LSP12: ISSUED ASSETS"`,
    ],
    update(rig, { u, t, params }) {
      rig.shelvesGroup.visible = true;
      rig._applyBadgeOverrides(rig.shelvesBadges, params);

      const slide = (i, from, delay) => {
        const k = Math.max(0, Math.min(1, (u - delay - i * 0.13) / 0.3));
        return THREE.MathUtils.lerp(from, SLOTS[i], easeInOutCubic(k));
      };
      rig.shMade.forEach((m, i) => {
        m.position.set(slide(i, -3.2, 0.04), MADE_Y + 0.02, 0);
        m.rotation.y = t * 0.8 + i;
        m.rotation.x = 0.3;
      });
      rig.shGot.forEach((m, i) => {
        m.position.set(slide(i, 3.2, 0.4), GOT_Y + 0.02, 0);
        m.rotation.x = Math.PI / 2 + 0.3;
        m.rotation.z = t * 0.7 + i;
      });
    },
  },
};
