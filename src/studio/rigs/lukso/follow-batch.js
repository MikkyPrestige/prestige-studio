import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP26 followBatch: five follows travel as ONE transaction. A profile on the left; five follow packets stack up,
// a single crate closes round them, the crate (one object, one move) slides to the registry, and the five entries
// land in the registry together.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const COUNT = 5;
const SENDER = [-1.1, 1.55];
const REG = [1.0, 1.55];
const CRATE_HOME = -0.45;
const CRATE_END = 0.25;
const ROW = (i) => 0.4 - i * 0.2;

function buildFollowBatch(rig) {
  rig.followBatchGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const senderGeo = new THREE.DodecahedronGeometry(0.2, 0);
  rig.fbSender = new THREE.Mesh(senderGeo, rig.obsidianMat);
  rig.fbSender.add(rig.bodyEdges(senderGeo));
  rig.fbSender.position.set(SENDER[0], SENDER[1], 0);

  // The crate holds the five packets as children, so they can only ever move together.
  rig.fbCrate = new THREE.Group();
  rig.fbCrate.position.set(CRATE_HOME, REG[1], 0);
  const crateGeo = new THREE.BoxGeometry(0.34, 1.0, 0.12);
  rig.fbCrateBody = new THREE.Mesh(crateGeo, rig.obsidianMat);
  rig.fbCrateBody.add(rig.bodyEdges(crateGeo));
  const packetGeo = new THREE.OctahedronGeometry(0.075, 0);
  rig.fbPackets = Array.from({ length: COUNT }, (_, i) => {
    const p = new THREE.Mesh(packetGeo, lit);
    p.position.set(0, ROW(i), 0.09);
    return p;
  });
  rig.fbCrate.add(rig.fbCrateBody, ...rig.fbPackets);

  // The registry, with five empty slots that fill when the crate lands.
  const regGeo = new THREE.BoxGeometry(0.62, 1.1, 0.16);
  rig.fbRegistry = new THREE.Mesh(regGeo, rig.obsidianMat);
  rig.fbRegistry.add(rig.bodyEdges(regGeo));
  rig.fbRegistry.position.set(REG[0], REG[1], 0);
  rig.fbEntries = Array.from({ length: COUNT }, (_, i) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.04), glow);
    e.position.set(REG[0], REG[1] + ROW(i), 0.11);
    return e;
  });

  rig.followBatchGroup.add(rig.fbSender, rig.fbCrate, rig.fbRegistry, ...rig.fbEntries);

  const mainBadge = rig._registerBadge("FOLLOW MANY", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("ONE TRANSACTION", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.followBatchGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.followBatchBadges = [
    { badge: mainBadge, defaultText: "FOLLOW MANY" },
    { badge: subBadge, defaultText: "ONE TRANSACTION" },
  ];
}

export const parts = [
  { name: "FollowBatch", group: "followBatchGroup", build: buildFollowBatch },
];

export const entries = {
  FOLLOW_BATCH: {
    category: "lukso",
    summary: "Five follow packets stack up beside a profile, one crate closes round all five, the crate slides to the registry as a single move, and the five entries land together.",
    params: [
      `${BADGE_NOTE}. label: "FOLLOW MANY"; labels: "ONE TRANSACTION"`,
    ],
    update(rig, { u, t, params }) {
      rig.followBatchGroup.visible = true;
      rig._applyBadgeOverrides(rig.followBatchBadges, params);

      rig.fbSender.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.fbSender.rotation.y = t * 0.6;
      rig.fbRegistry.scale.setScalar(pop((u - 0.08) / 0.1));

      // The packets come in one by one; only then does the crate close round them.
      rig.fbPackets.forEach((p, i) => p.scale.setScalar(pop((u - 0.14 - i * 0.045) / 0.06)));
      rig.fbCrateBody.scale.setScalar(pop((u - 0.4) / 0.08));

      // One move for the whole crate.
      const go = easeInOutCubic((u - 0.52) / 0.22);
      rig.fbCrate.position.x = THREE.MathUtils.lerp(CRATE_HOME, CRATE_END, go);
      const gone = easeInOutCubic((u - 0.86) / 0.08);
      rig.fbCrate.scale.setScalar(Math.max(0.001, 1 - gone));

      // The five entries land together, a hair apart so each is seen.
      rig.fbEntries.forEach((e, i) => e.scale.setScalar(pop((u - 0.78 - i * 0.02) / 0.05)));
    },
  },
};
