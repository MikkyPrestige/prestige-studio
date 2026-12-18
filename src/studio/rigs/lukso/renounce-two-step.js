import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { buildCrown } from "../crown.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP14: giving up ownership is also two calls, with a wait between them. The owner (left) holds the crown. Call one
// lights a pip and starts a bar filling along a track. When the bar is full, call two lights the second pip, and only
// then does the crown lift off the owner and vanish, leaving a block with no owner.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const Y = 1.4;
const OWNER_X = -0.95;
const CROWN_Y = 2.0;
const TRACK_X0 = -0.3;
const TRACK_X1 = 1.3;
const FILL = [0.3, 0.66];
const CALL2 = 0.7;
const LIFT = [0.78, 0.92];

function buildRenounceTwoStep(rig) {
  rig.renounceTwoStepGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.4);

  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  rig.rncOwner = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.rncOwner.add(rig.bodyEdges(blockGeo));
  rig.rncCore = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow);
  rig.rncCore.position.z = 0.12;
  rig.rncCoreDim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), dim);
  rig.rncCoreDim.position.z = 0.12;
  rig.rncOwner.add(rig.rncCore, rig.rncCoreDim);
  rig.rncOwner.position.set(OWNER_X, Y, 0);

  rig.rncCrown = buildCrown(lit);
  rig.rncCrown.position.set(OWNER_X, CROWN_Y, 0.1);

  // The track, and a fill that grows from its left end.
  const len = TRACK_X1 - TRACK_X0;
  const trackGeo = new THREE.BoxGeometry(len, 0.14, 0.04);
  rig.rncTrack = new THREE.Mesh(trackGeo, rig.obsidianMat);
  rig.rncTrack.add(rig.bodyEdges(trackGeo));
  rig.rncTrack.position.set((TRACK_X0 + TRACK_X1) / 2, Y, 0);
  const fillGeo = new THREE.BoxGeometry(len - 0.04, 0.08, 0.03);
  fillGeo.translate((len - 0.04) / 2, 0, 0);
  rig.rncFill = new THREE.Mesh(fillGeo, lit);
  rig.rncFill.position.set(TRACK_X0 + 0.02, Y, 0.04);

  // Two pips, one for each call, above the two ends of the track.
  rig.rncPips = [TRACK_X0 + 0.05, TRACK_X1 - 0.05].map((x) => {
    const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lit);
    p.position.set(x, Y + 0.3, 0.08);
    return p;
  });

  rig.renounceTwoStepGroup.add(rig.rncOwner, rig.rncCrown, rig.rncTrack, rig.rncFill, ...rig.rncPips);

  const mainBadge = rig._registerBadge("RENOUNCE: TWO CALLS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("WAIT, THEN NO OWNER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.renounceTwoStepGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.renounceTwoStepBadges = [
    { badge: mainBadge, defaultText: "RENOUNCE: TWO CALLS" },
    { badge: subBadge, defaultText: "WAIT, THEN NO OWNER" },
  ];
}

export const parts = [
  { name: "RenounceTwoStep", group: "renounceTwoStepGroup", build: buildRenounceTwoStep },
];

export const entries = {
  RENOUNCE_TWO_STEP: {
    category: "lukso",
    summary: "An owner holds a crown. Call one lights a pip and starts a bar filling along a track; when it is full, call two lights the second pip, and only then does the crown lift off and vanish, leaving a block with no owner.",
    params: [
      `${BADGE_NOTE}. label: "RENOUNCE: TWO CALLS"; labels: "WAIT, THEN NO OWNER"`,
    ],
    update(rig, { u, params }) {
      rig.renounceTwoStepGroup.visible = true;
      rig._applyBadgeOverrides(rig.renounceTwoStepBadges, params);

      rig.rncOwner.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.rncTrack.scale.x = pop((u - 0.1) / 0.1);
      rig.rncCrown.scale.setScalar(pop((u - 0.14) / 0.08));

      // Call one: the first pip lights and the wait begins.
      rig.rncPips[0].scale.setScalar(pop((u - 0.24) / 0.05));
      rig.rncFill.scale.x = Math.max(0.001, easeInOutCubic(clamp01((u - FILL[0]) / (FILL[1] - FILL[0]))));
      // Call two: only once the wait is over.
      rig.rncPips[1].scale.setScalar(pop((u - CALL2) / 0.05));

      // Then the crown lifts off and goes, and the block is left with no owner.
      const lift = easeInOutCubic(clamp01((u - LIFT[0]) / (LIFT[1] - LIFT[0])));
      rig.rncCrown.position.y = CROWN_Y + 0.5 * lift;
      rig.rncCrown.scale.setScalar(Math.min(pop((u - 0.14) / 0.08), Math.max(0.001, 1 - lift)));
      const gone = u >= LIFT[1];
      rig.rncCore.visible = !gone;
      rig.rncCoreDim.visible = gone;
    },
  },
};
