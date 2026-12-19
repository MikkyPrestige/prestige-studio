import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A delegate can let an asset through, or revert to reject it. A tall delegate block on the right sits across two
// lanes. Asset A (top lane) runs in and is taken into the block, and a tick lights beside that lane. Asset B (lower
// lane) runs to the block's face, stops there and goes dim, and a cross lights beside that lane. The rig shows only the
// delegate's verdict; it does not show what the revert does to the transfer.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const BLOCK_X = 0.55;
const LANE_A = 1.75;
const LANE_B = 1.1;
const START_X = -1.3;
const FACE_X = BLOCK_X - 0.4;
const RUN_A = [0.2, 0.4];
const RUN_B = [0.5, 0.7];
const MARK_X = 1.2;

function buildAcceptOrReject(rig) {
  rig.acceptOrRejectGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.4);

  const blockGeo = new THREE.BoxGeometry(0.62, 1.05, 0.16);
  rig.aorBlock = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.aorBlock.add(rig.bodyEdges(blockGeo));
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), glow);
  core.position.z = 0.12;
  [0.045, -0.045].forEach((y) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.03), lit);
    line.position.set(0, y, 0.04);
    core.add(line);
  });
  rig.aorBlock.add(core);
  rig.aorBlock.position.set(BLOCK_X, (LANE_A + LANE_B) / 2, 0);

  const railLen = FACE_X - START_X;
  const rail = (y) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
    r.scale.x = railLen;
    r.position.set((START_X + FACE_X) / 2, y, -0.02);
    return r;
  };
  rig.aorRailA = rail(LANE_A);
  rig.aorRailB = rail(LANE_B);

  // Two different assets: a diamond (A, accepted) and a cube (B, rejected, with a dim twin for after it stops).
  rig.aorAssetA = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lit);
  rig.aorAssetB = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), lit);
  rig.aorAssetBDim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), dim);
  rig.aorAssetBDim.position.set(FACE_X - 0.1, LANE_B, 0.1);

  // Verdict marks: a tick (a short and a long bar, different lengths) and a cross (two equal bars).
  rig.aorTick = new THREE.Group();
  const short = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.03), lit);
  short.position.set(-0.07, -0.04, 0);
  short.rotation.z = -Math.PI / 4;
  const long = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.03), lit);
  long.position.set(0.04, 0.0, 0);
  long.rotation.z = Math.PI / 4;
  rig.aorTick.add(short, long);
  rig.aorTick.position.set(MARK_X, LANE_A, 0.1);
  rig.aorCross = new THREE.Group();
  [Math.PI / 4, -Math.PI / 4].forEach((a) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.03), lit);
    bar.rotation.z = a;
    rig.aorCross.add(bar);
  });
  rig.aorCross.position.set(MARK_X, LANE_B, 0.1);

  rig.acceptOrRejectGroup.add(rig.aorBlock, rig.aorRailA, rig.aorRailB, rig.aorAssetA, rig.aorAssetB, rig.aorAssetBDim, rig.aorTick, rig.aorCross);

  const mainBadge = rig._registerBadge("ACCEPT OR REVERT", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("REVERT TO REJECT", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.acceptOrRejectGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.acceptOrRejectBadges = [
    { badge: mainBadge, defaultText: "ACCEPT OR REVERT" },
    { badge: subBadge, defaultText: "REVERT TO REJECT" },
  ];
}

export const parts = [
  { name: "AcceptOrReject", group: "acceptOrRejectGroup", build: buildAcceptOrReject },
];

export const entries = {
  ACCEPT_OR_REJECT: {
    category: "lukso",
    summary: "A tall delegate block across two lanes. A diamond asset runs in and is taken into the block, and a tick lights beside its lane. A cube asset runs to the block's face, stops there and goes dim, and a cross lights beside its lane.",
    params: [
      `${BADGE_NOTE}. label: "ACCEPT OR REVERT"; labels: "REVERT TO REJECT"`,
    ],
    update(rig, { u, t, params }) {
      rig.acceptOrRejectGroup.visible = true;
      rig._applyBadgeOverrides(rig.acceptOrRejectBadges, params);

      rig.aorBlock.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.aorRailA.scale.y = pop((u - 0.1) / 0.08);
      rig.aorRailB.scale.y = pop((u - 0.12) / 0.08);

      // Asset A runs in and is taken into the block: it slows into the face, then shrinks away.
      const ka = (u - RUN_A[0]) / (RUN_A[1] - RUN_A[0]);
      rig.aorAssetA.visible = ka > 0 && ka < 1.15;
      if (rig.aorAssetA.visible) {
        const run = easeInOutCubic(clamp01(ka));
        rig.aorAssetA.position.set(lerp(START_X, FACE_X + 0.15, run), LANE_A, 0.1);
        rig.aorAssetA.scale.setScalar(Math.max(0.001, 1 - clamp01((ka - 1) / 0.15)));
        rig.aorAssetA.rotation.y = t * 4;
      }
      rig.aorTick.scale.setScalar(pop((u - 0.44) / 0.07));

      // Asset B runs to the face and stops; a dim twin takes its place.
      const kb = (u - RUN_B[0]) / (RUN_B[1] - RUN_B[0]);
      rig.aorAssetB.visible = kb > 0 && kb < 1;
      if (rig.aorAssetB.visible) {
        rig.aorAssetB.position.set(lerp(START_X, FACE_X - 0.1, easeInOutCubic(kb)), LANE_B, 0.1);
        rig.aorAssetB.rotation.y = t * 4;
      }
      rig.aorAssetBDim.visible = kb >= 1;
      rig.aorCross.scale.setScalar(pop((u - 0.74) / 0.07));
    },
  },
};
