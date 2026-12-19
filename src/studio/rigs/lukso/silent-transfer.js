import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// An ERC-20 transfer is two storage writes and an event: the recipient contract is never called, so it cannot react.
// A token runs from a wallet (left) to a contract (right). The ledger bar under the contract moves, but the
// contract's socket and core stay dark, and a cross lands over the socket once the token has arrived.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const SENDER_X = -0.9;
const CONTRACT_X = 0.9;
const SEND = [0.3, 0.5];
const LEDGER_W = 0.6;
const LEDGER_Y = 0.82;
const CROSS = 0.6;

function buildSilentTransfer(rig) {
  rig.silentTransferGroup.visible = false;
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
  // The sender: a ring core, lit.
  rig.sltSender = block(SENDER_X, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow));
  // The contract: a box core with two code lines, all dim (it is never called).
  const contractCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.05), dim);
  [0.05, -0.05].forEach((y) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), dim);
    line.position.set(0, y, 0.04);
    contractCore.add(line);
  });
  rig.sltContract = block(CONTRACT_X, contractCore);
  // The receiver socket on the contract's face: present but dim. It never lights in this rig.
  rig.sltSocket = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 20), dim);
  rig.sltSocket.position.set(CONTRACT_X - 0.33, Y, 0.1);

  const x0 = SENDER_X + 0.45;
  const x1 = CONTRACT_X - 0.45;
  rig.sltRail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), lit);
  rig.sltRail.position.set((x0 + x1) / 2, Y, -0.02);
  rig.sltRailX = [x0, CONTRACT_X - 0.4];
  rig.sltToken = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);

  // The ledger: a track under the contract and a fill bar that grows from the left once the token has landed.
  rig.sltLedger = new THREE.Mesh(new THREE.BoxGeometry(LEDGER_W, 0.04, 0.03), dim);
  rig.sltLedger.position.set(CONTRACT_X, LEDGER_Y, 0);
  rig.sltFill = new THREE.Mesh(new THREE.BoxGeometry(LEDGER_W, 0.06, 0.03), lit);
  rig.sltFill.position.set(CONTRACT_X - LEDGER_W / 2, LEDGER_Y, 0.02);

  // The cross over the socket: "no call". It sits right on the dim socket ring.
  rig.sltCross = new THREE.Group();
  [Math.PI / 4, -Math.PI / 4].forEach((a) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.03), lit);
    bar.rotation.z = a;
    rig.sltCross.add(bar);
  });
  rig.sltCross.position.set(CONTRACT_X - 0.33, Y, 0.14);
  rig.sltCross.scale.setScalar(CROSS);

  rig.silentTransferGroup.add(rig.sltSender, rig.sltContract, rig.sltSocket, rig.sltRail, rig.sltToken, rig.sltLedger, rig.sltFill, rig.sltCross);

  const mainBadge = rig._registerBadge("ERC-20 TRANSFER", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("RECIPIENT NEVER CALLED", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.silentTransferGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.silentTransferBadges = [
    { badge: mainBadge, defaultText: "ERC-20 TRANSFER" },
    { badge: subBadge, defaultText: "RECIPIENT NEVER CALLED" },
  ];
}

export const parts = [
  { name: "SilentTransfer", group: "silentTransferGroup", build: buildSilentTransfer },
];

export const entries = {
  SILENT_TRANSFER: {
    category: "lukso",
    summary: "A token runs from a wallet block to a contract block. A ledger bar under the contract fills, but the contract's socket and core stay dark and a cross lands over the socket: the recipient is never called.",
    params: [
      `${BADGE_NOTE}. label: "ERC-20 TRANSFER"; labels: "RECIPIENT NEVER CALLED"`,
    ],
    update(rig, { u, t, params }) {
      rig.silentTransferGroup.visible = true;
      rig._applyBadgeOverrides(rig.silentTransferBadges, params);

      rig.sltSender.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.sltContract.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.sltSocket.scale.setScalar(pop((u - 0.14) / 0.08));
      rig.sltRail.scale.x = pop((u - 0.18) / 0.08);
      rig.sltLedger.scale.x = pop((u - 0.2) / 0.08);

      const k = (u - SEND[0]) / (SEND[1] - SEND[0]);
      rig.sltToken.visible = k > 0 && k < 1;
      if (rig.sltToken.visible) {
        rig.sltToken.position.set(lerp(rig.sltRailX[0], rig.sltRailX[1], easeInOutCubic(k)), Y, 0.1);
        rig.sltToken.rotation.y = t * 4;
      }

      // The ledger fill grows from its left end after the token has landed.
      const fill = u > SEND[1] ? pop((u - SEND[1]) / 0.14) : 0.001;
      rig.sltFill.visible = u > SEND[1];
      rig.sltFill.scale.x = fill;
      rig.sltFill.position.x = CONTRACT_X - LEDGER_W / 2 + (LEDGER_W * fill) / 2;

      // Last: the cross over the socket.
      rig.sltCross.scale.setScalar(CROSS * pop((u - 0.66) / 0.08));
    },
  },
};
