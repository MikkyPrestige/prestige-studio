import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { buildCrown, buildCrownGhost } from "../crown.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP14: only the pending owner can accept. If the pending address is one nobody controls, nothing ever calls accept.
// The crown stays on the owner (left); the pending block (right) stays dark with only a ghost crown; a clock between
// them keeps going round and nothing happens.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const Y = 1.4;
const OWNER_X = -0.9;
const PENDING_X = 0.9;
const CROWN_Y = 2.0;

function buildNeverAccepts(rig) {
  rig.neverAcceptsGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.4);

  const blockGeo = new THREE.BoxGeometry(0.66, 0.7, 0.16);
  const block = (x, core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.nacOwner = block(OWNER_X, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow));
  // The pending address is dark: it never does anything.
  rig.nacPending = block(PENDING_X, new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), dim));

  rig.nacCrown = buildCrown(lit);
  rig.nacCrown.position.set(OWNER_X, CROWN_Y, 0.1);
  rig.nacGhost = buildCrownGhost(rig);
  rig.nacGhost.position.set(PENDING_X, CROWN_Y, 0.1);

  // The clock: a ring, four ticks and a hand that keeps going round.
  rig.nacClock = new THREE.Group();
  rig.nacClock.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 8, 36), lit));
  [0, 1, 2, 3].forEach((i) => {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.02), lit);
    const a = (i * Math.PI) / 2;
    tick.position.set(Math.sin(a) * 0.16, Math.cos(a) * 0.16, 0);
    tick.rotation.z = -a;
    rig.nacClock.add(tick);
  });
  rig.nacHand = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.15, 0.02), lit);
  arm.position.y = 0.075;
  rig.nacHand.add(arm);
  rig.nacClock.add(rig.nacHand);
  rig.nacClock.position.set(0, Y, 0.06);

  rig.neverAcceptsGroup.add(rig.nacOwner, rig.nacPending, rig.nacCrown, rig.nacGhost, rig.nacClock);

  const mainBadge = rig._registerBadge("NO ACCEPT", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("CONTROL STAYS", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.neverAcceptsGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.neverAcceptsBadges = [
    { badge: mainBadge, defaultText: "NO ACCEPT" },
    { badge: subBadge, defaultText: "CONTROL STAYS" },
  ];
}

export const parts = [
  { name: "NeverAccepts", group: "neverAcceptsGroup", build: buildNeverAccepts },
];

export const entries = {
  NEVER_ACCEPTS: {
    category: "lukso",
    summary: "The crown stays on the owner. The pending block stays dark with only a ghost crown, and a clock between them keeps going round while nothing happens.",
    params: [
      `${BADGE_NOTE}. label: "NO ACCEPT"; labels: "CONTROL STAYS"`,
    ],
    update(rig, { u, t, params }) {
      rig.neverAcceptsGroup.visible = true;
      rig._applyBadgeOverrides(rig.neverAcceptsBadges, params);

      rig.nacOwner.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.nacPending.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.nacCrown.scale.setScalar(pop((u - 0.18) / 0.08));
      rig.nacGhost.scale.setScalar(pop((u - 0.22) / 0.08));
      rig.nacClock.scale.setScalar(pop((u - 0.34) / 0.1));
      // Time passes: the hand goes round, and that is all that happens.
      rig.nacHand.rotation.z = -t * 2.4;
    },
  },
};
