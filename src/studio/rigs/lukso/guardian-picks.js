import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP11 recovery: each guardian that agrees picks the same new key (a beam to it); once enough have, and the
// secret matches the stored hash, the recovery goes through. Three of five pick; the other two stay quiet.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const COUNT = 5;
const PICKS = [0, 2, 3]; // which guardians pick, in the order they do
const GX = (i) => (i - (COUNT - 1) / 2) * 0.6;
const GUARD_Y = 1.95;
const KEY_POS = [0, 1.2];

function beam(rig, from, to, mat) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.035), mat);
  m.userData = { from, to, len, angle: Math.atan2(dy, dx) };
  return m;
}

function buildGuardianPicks(rig) {
  rig.picksGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const headGeo = new THREE.OctahedronGeometry(0.16, 0);
  rig.gpGuardians = Array.from({ length: COUNT }, (_, i) => {
    const h = new THREE.Mesh(headGeo, rig.obsidianMat);
    h.add(rig.bodyEdges(headGeo));
    h.position.set(GX(i), GUARD_Y, 0);
    return h;
  });

  // The candidate new key all the picks point at.
  rig.gpKey = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 18), lit);
  ring.position.set(-0.2, 0, 0);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.07), lit);
  shaft.position.set(0.1, 0, 0);
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.07), lit);
  tooth.position.set(0.28, -0.1, 0);
  rig.gpKey.add(ring, shaft, tooth);
  rig.gpKey.position.set(KEY_POS[0], KEY_POS[1], 0);

  // One beam per pick, from that guardian to the key.
  rig.gpBeams = PICKS.map((gi) => beam(rig, [GX(gi), GUARD_Y - 0.16], [KEY_POS[0], KEY_POS[1] + 0.22], lit));

  // The secret check: the stored hash and the plain secret show the same pattern, and a pair of bars says "equal".
  const tileGeo = new THREE.BoxGeometry(0.78, 0.46, 0.06);
  const pattern = (tile) => {
    [[-0.22, 0.08, 0.18], [0, 0.08, 0.1], [0.2, 0.08, 0.22], [-0.12, -0.1, 0.3], [0.2, -0.1, 0.14]].forEach(([x, y, w]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.05), glow);
      b.position.set(x, y, 0.06);
      tile.add(b);
    });
  };
  rig.gpHash = new THREE.Mesh(tileGeo, rig.obsidianMat);
  rig.gpHash.add(rig.bodyEdges(tileGeo));
  pattern(rig.gpHash);
  rig.gpHash.position.set(-0.62, 0.42, 0);
  rig.gpSecret = new THREE.Mesh(tileGeo, rig.obsidianMat);
  rig.gpSecret.add(rig.bodyEdges(tileGeo));
  pattern(rig.gpSecret);
  rig.gpSecret.position.set(0.62, 0.42, 0);
  rig.gpEqual = new THREE.Group();
  [0.05, -0.05].forEach((y) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.05), lit);
    b.position.y = y;
    rig.gpEqual.add(b);
  });
  rig.gpEqual.position.set(0, 0.42, 0.05);

  rig.picksGroup.add(...rig.gpGuardians, rig.gpKey, ...rig.gpBeams, rig.gpHash, rig.gpSecret, rig.gpEqual);

  const mainBadge = rig._registerBadge("SAME NEW KEY", "primary");
  mainBadge.sprite.position.set(0, -0.3, 0.4);
  const secretBadge = rig._registerBadge("SECRET MATCHES", "secondary");
  secretBadge.sprite.position.set(0, -0.9, 0.3);
  rig.picksGroup.add(mainBadge.sprite, secretBadge.sprite);
  rig.picksBadges = [
    { badge: mainBadge, defaultText: "SAME NEW KEY" },
    { badge: secretBadge, defaultText: "SECRET MATCHES" },
  ];
}

export const parts = [
  { name: "GuardianPicks", group: "picksGroup", build: buildGuardianPicks },
];

export const entries = {
  GUARDIAN_PICKS: {
    category: "lukso",
    summary: "Three of five guardians each send a beam to the same new key; then a stored hash and the plain secret show the same pattern and an equals sign lights.",
    params: [
      `${BADGE_NOTE}. label: "SAME NEW KEY"; labels: "SECRET MATCHES"`,
    ],
    update(rig, { u, t, params }) {
      rig.picksGroup.visible = true;
      rig._applyBadgeOverrides(rig.picksBadges, params);

      rig.gpGuardians.forEach((g, i) => g.scale.setScalar(pop((u - 0.02 - i * 0.04) / 0.08)));
      rig.gpKey.scale.setScalar(pop((u - 0.12) / 0.1));
      rig.gpKey.rotation.z = Math.sin(t * 1.3) * 0.05;

      // The guardians pick one after another: the beam grows from the guardian to the key and the head lights.
      PICKS.forEach((gi, n) => {
        const k = clamp01((u - 0.26 - n * 0.12) / 0.1);
        const b = rig.gpBeams[n];
        const { from, to, len, angle } = b.userData;
        b.scale.x = Math.max(0.001, k);
        b.rotation.z = angle;
        b.position.set(from[0] + ((to[0] - from[0]) * k) / 2, from[1] + ((to[1] - from[1]) * k) / 2, 0.02);
        rig.gpGuardians[gi].material = k > 0.5 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        rig.gpGuardians[gi].rotation.y = t * 1.5;
      });

      // Then the secret check: both tiles show the same pattern and the equals sign lights up last.
      rig.gpHash.scale.setScalar(pop((u - 0.66) / 0.1));
      rig.gpSecret.scale.setScalar(pop((u - 0.72) / 0.1));
      rig.gpEqual.scale.setScalar(pop((u - 0.84) / 0.08));
    },
  },
};
