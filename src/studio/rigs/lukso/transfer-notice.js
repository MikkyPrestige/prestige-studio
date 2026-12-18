import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP14: when the owner starts a transfer to a contract that supports LSP1, that contract is notified through its
// universalReceiver, so it knows a transfer is waiting. A packet runs from the owner (left) to the contract (right);
// the contract's receiver socket pulses when it arrives, and a "!" mark lights above it.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const OWNER_X = -0.9;
const CONTRACT_X = 0.9;
const SEND = [0.3, 0.5];

function buildTransferNotice(rig) {
  rig.transferNoticeGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.66, 0.7, 0.16);
  const block = (x, core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.tnoOwner = block(OWNER_X, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow));
  // The contract: a box core with code lines instead of a ring, and a receiver socket on its left face.
  const contractCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.05), glow);
  [0.05, -0.05].forEach((y) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), lit);
    line.position.set(0, y, 0.04);
    contractCore.add(line);
  });
  rig.tnoContract = block(CONTRACT_X, contractCore);
  rig.tnoSocket = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 20), lit);
  rig.tnoSocket.position.set(CONTRACT_X - 0.33, Y, 0.1);

  const x0 = OWNER_X + 0.45;
  const x1 = CONTRACT_X - 0.45;
  rig.tnoRail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), lit);
  rig.tnoRail.position.set((x0 + x1) / 2, Y, -0.02);
  rig.tnoRailX = [x0, CONTRACT_X - 0.4];

  rig.tnoPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);

  // The "!" mark above the contract: a bar and a dot.
  rig.tnoMark = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.03), lit);
  bar.position.y = 0.07;
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), lit);
  dot.position.y = -0.1;
  rig.tnoMark.add(bar, dot);
  rig.tnoMark.position.set(CONTRACT_X, 2.0, 0.1);

  rig.transferNoticeGroup.add(rig.tnoOwner, rig.tnoContract, rig.tnoSocket, rig.tnoRail, rig.tnoPacket, rig.tnoMark);

  const mainBadge = rig._registerBadge("LSP1 NOTIFICATION", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("PENDING TRANSFER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.transferNoticeGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.transferNoticeBadges = [
    { badge: mainBadge, defaultText: "LSP1 NOTIFICATION" },
    { badge: subBadge, defaultText: "PENDING TRANSFER" },
  ];
}

export const parts = [
  { name: "TransferNotice", group: "transferNoticeGroup", build: buildTransferNotice },
];

export const entries = {
  TRANSFER_NOTICE: {
    category: "lukso",
    summary: "A packet runs from the owner block to a contract block with a receiver socket on its face. When it arrives the socket pulses, and a lit exclamation mark appears above the contract.",
    params: [
      `${BADGE_NOTE}. label: "LSP1 NOTIFICATION"; labels: "PENDING TRANSFER"`,
    ],
    update(rig, { u, t, params }) {
      rig.transferNoticeGroup.visible = true;
      rig._applyBadgeOverrides(rig.transferNoticeBadges, params);

      rig.tnoOwner.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.tnoContract.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.tnoSocket.scale.setScalar(pop((u - 0.14) / 0.08));
      rig.tnoRail.scale.x = pop((u - 0.18) / 0.08);

      const k = (u - SEND[0]) / (SEND[1] - SEND[0]);
      rig.tnoPacket.visible = k > 0 && k < 1;
      if (rig.tnoPacket.visible) {
        rig.tnoPacket.position.set(lerp(rig.tnoRailX[0], rig.tnoRailX[1], easeInOutCubic(k)), Y, 0.1);
        rig.tnoPacket.rotation.y = t * 4;
      }

      // On arrival the socket swells once and settles, then the mark lights.
      const swell = Math.sin(Math.PI * clamp01((u - SEND[1]) / 0.12));
      rig.tnoSocket.scale.setScalar(pop((u - 0.14) / 0.08) * (1 + 0.35 * swell));
      rig.tnoMark.scale.setScalar(pop((u - 0.64) / 0.08));
    },
  },
};
