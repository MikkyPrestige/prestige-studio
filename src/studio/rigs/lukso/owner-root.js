import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// You stay in charge: the owner key sits on top, every controller hangs from it, and the profile at the bottom is yours.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const OWNER = [0, 1.9];
const CONTROLLERS = [[-0.95, 1.3], [0, 1.3], [0.95, 1.3]];
const PROFILE = [0, 0.5];

function line(rig, from, to, mat) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.035), mat);
  m.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, -0.02);
  m.rotation.z = Math.atan2(dy, dx);
  m.userData.len = len;
  return m;
}

function buildOwnerRoot(rig) {
  rig.ownerRootGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The owner key, bigger than the rest.
  rig.orOwner = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 18), lit);
  ring.position.x = -0.2;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.07), lit);
  shaft.position.x = 0.1;
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.07), lit);
  t1.position.set(0.28, -0.1, 0);
  rig.orOwner.add(ring, shaft, t1);
  rig.orOwner.position.set(OWNER[0], OWNER[1], 0);

  const ctrlGeo = new THREE.OctahedronGeometry(0.2, 0);
  rig.orControllers = CONTROLLERS.map(([x, y]) => {
    const c = new THREE.Mesh(ctrlGeo, rig.obsidianMat);
    c.add(rig.bodyEdges(ctrlGeo));
    c.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit));
    c.position.set(x, y, 0);
    return c;
  });
  const profGeo = new THREE.IcosahedronGeometry(0.4, 0);
  rig.orProfile = new THREE.Mesh(profGeo, rig.obsidianMat);
  rig.orProfile.add(rig.bodyEdges(profGeo));
  rig.orProfile.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), lit));
  rig.orProfile.position.set(PROFILE[0], PROFILE[1], 0);

  // Lines: owner -> each controller, each controller -> profile.
  rig.orTop = CONTROLLERS.map((c) => line(rig, [OWNER[0], OWNER[1] - 0.12], [c[0], c[1] + 0.2], lit));
  rig.orBottom = CONTROLLERS.map((c) => line(rig, [c[0], c[1] - 0.2], [PROFILE[0], PROFILE[1] + 0.4], lit));
  rig.orPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), glow);

  rig.ownerRootGroup.add(rig.orOwner, ...rig.orControllers, rig.orProfile, ...rig.orTop, ...rig.orBottom, rig.orPacket);

  const mainBadge = rig._registerBadge("YOU STAY IN CHARGE", "primary");
  mainBadge.sprite.position.set(0, -0.35, 0.4);
  const ownerBadge = rig._registerBadge("OWNER KEY ON TOP", "secondary");
  ownerBadge.sprite.position.set(0, -0.95, 0.3);
  rig.ownerRootGroup.add(mainBadge.sprite, ownerBadge.sprite);
  rig.ownerRootBadges = [
    { badge: mainBadge, defaultText: "YOU STAY IN CHARGE" },
    { badge: ownerBadge, defaultText: "OWNER KEY ON TOP" },
  ];
}

export const parts = [
  { name: "OwnerRoot", group: "ownerRootGroup", build: buildOwnerRoot },
];

export const entries = {
  OWNER_ROOT: {
    category: "lukso",
    summary: "One owner key on top, three controllers hanging from it, the profile below: authority packets flow down from the owner.",
    params: [
      `${BADGE_NOTE}. label: "YOU STAY IN CHARGE"; labels: "OWNER KEY ON TOP"`,
    ],
    update(rig, { u, t, params }) {
      rig.ownerRootGroup.visible = true;
      rig._applyBadgeOverrides(rig.ownerRootBadges, params);

      rig.orOwner.scale.setScalar(pop(u / 0.15));
      rig.orOwner.rotation.z = Math.sin(t * 1.1) * 0.06;
      rig.orControllers.forEach((c, i) => {
        c.scale.setScalar(pop((u - 0.2 - i * 0.06) / 0.12));
        c.rotation.y = t * 0.9 + i;
      });
      // Lines draw outward from their upper end: the owner's lines first, then the lines into the profile.
      const stretch = (m, k) => { m.scale.x = Math.max(0.001, clamp01(k)); };
      rig.orTop.forEach((m, i) => stretch(m, (u - 0.18 - i * 0.06) / 0.15));
      rig.orBottom.forEach((m, i) => stretch(m, (u - 0.45 - i * 0.05) / 0.15));
      rig.orProfile.scale.setScalar(pop((u - 0.4) / 0.15));
      rig.orProfile.rotation.y = t * 0.5;

      // Once it is all connected, authority packets run owner -> controller -> profile, one lane after another.
      const live = u > 0.78;
      rig.orPacket.visible = live;
      const lane = Math.floor(t * 0.7) % 3;
      const f = (t * 0.7) % 1;
      const c = CONTROLLERS[lane];
      const [x, y] = f < 0.5
        ? [OWNER[0] + (c[0] - OWNER[0]) * (f * 2), OWNER[1] - 0.12 + (c[1] + 0.2 - OWNER[1] + 0.12) * (f * 2)]
        : [c[0] + (PROFILE[0] - c[0]) * ((f - 0.5) * 2), c[1] - 0.2 + (PROFILE[1] + 0.4 - c[1] + 0.2) * ((f - 0.5) * 2)];
      rig.orPacket.position.set(x, y, 0.1);
      rig.orPacket.rotation.y = t * 3;
    },
  },
};
