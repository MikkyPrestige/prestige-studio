import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A token transfer fires universalReceiver on the sender and on the recipient, for whichever side is a contract that
// implements LSP1. Two contracts sit on the left and right, each with a receiver socket on its inner face. First token:
// it runs from the sender to the recipient, and both sockets pulse. Second token: it runs from the sender to a plain
// wallet below, which has no socket and stays dark; only the sender's socket pulses.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.5;
const SENDER_X = -1.0;
const RECIP_X = 1.0;
const WALLET = [0.1, 0.9];
const RUN1 = [0.22, 0.42];
const RUN2 = [0.58, 0.78];
const PULSE = 0.08;

function buildTransferHook(rig) {
  rig.transferHookGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.4);

  const blockGeo = new THREE.BoxGeometry(0.62, 0.66, 0.16);
  const contract = (x) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), glow);
    core.position.z = 0.12;
    [0.045, -0.045].forEach((y) => {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.03), lit);
      line.position.set(0, y, 0.04);
      core.add(line);
    });
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.thkSender = contract(SENDER_X);
  rig.thkRecipient = contract(RECIP_X);
  rig.thkSenderSocket = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 20), lit);
  rig.thkSenderSocket.position.set(SENDER_X + 0.31, Y, 0.1);
  rig.thkRecipSocket = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 20), lit);
  rig.thkRecipSocket.position.set(RECIP_X - 0.31, Y, 0.1);

  // The plain wallet: a small dim block with a plain round core and no socket.
  const walletGeo = new THREE.BoxGeometry(0.42, 0.34, 0.12);
  rig.thkWallet = new THREE.Mesh(walletGeo, rig.obsidianMat);
  rig.thkWallet.add(rig.bodyEdges(walletGeo));
  const wcore = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), dim);
  wcore.position.z = 0.08;
  rig.thkWallet.add(wcore);
  rig.thkWallet.position.set(WALLET[0], WALLET[1], 0);

  const railGeo = new THREE.BoxGeometry(1, 0.03, 0.03);
  rig.thkRail = new THREE.Mesh(railGeo, lit);
  const x0 = SENDER_X + 0.45;
  const x1 = RECIP_X - 0.45;
  rig.thkRail.scale.x = x1 - x0;
  rig.thkRail.position.set((x0 + x1) / 2, Y, -0.02);
  rig.thkRunX = [SENDER_X + 0.45, RECIP_X - 0.4];

  // The second route: a short dim diagonal from the sender down to the wallet.
  const a = new THREE.Vector3(SENDER_X + 0.3, Y - 0.35, 0);
  const b = new THREE.Vector3(WALLET[0] - 0.24, WALLET[1] + 0.05, 0);
  rig.thkRoute = new THREE.Mesh(new THREE.BoxGeometry(1, 0.025, 0.025), dim);
  rig.thkRoute.scale.x = a.distanceTo(b);
  rig.thkRoute.position.copy(a).add(b).multiplyScalar(0.5);
  rig.thkRoute.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
  rig.thkRouteA = a;
  rig.thkRouteB = b;

  rig.thkToken1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);
  rig.thkToken2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);

  rig.transferHookGroup.add(rig.thkSender, rig.thkRecipient, rig.thkSenderSocket, rig.thkRecipSocket, rig.thkWallet, rig.thkRail, rig.thkRoute, rig.thkToken1, rig.thkToken2);

  const mainBadge = rig._registerBadge("CALLS BOTH SIDES", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("WALLET: NO CALL", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.transferHookGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.transferHookBadges = [
    { badge: mainBadge, defaultText: "CALLS BOTH SIDES" },
    { badge: subBadge, defaultText: "WALLET: NO CALL" },
  ];
}

export const parts = [
  { name: "TransferHook", group: "transferHookGroup", build: buildTransferHook },
];

export const entries = {
  TRANSFER_HOOK: {
    category: "lukso",
    summary: "Two contract blocks with receiver sockets. A token runs from the sender to the recipient and both sockets pulse. A second token runs from the sender to a plain wallet with no socket: only the sender's socket pulses and the wallet stays dark.",
    params: [
      `${BADGE_NOTE}. label: "CALLS BOTH SIDES"; labels: "WALLET: NO CALL"`,
    ],
    update(rig, { u, t, params }) {
      rig.transferHookGroup.visible = true;
      rig._applyBadgeOverrides(rig.transferHookBadges, params);

      rig.thkSender.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.thkRecipient.scale.setScalar(pop((u - 0.06) / 0.1));
      rig.thkWallet.scale.setScalar(pop((u - 0.1) / 0.1));
      rig.thkRail.scale.y = pop((u - 0.14) / 0.08);
      rig.thkRoute.scale.y = pop((u - 0.14) / 0.08);

      // Token 1: sender to recipient.
      const k1 = (u - RUN1[0]) / (RUN1[1] - RUN1[0]);
      rig.thkToken1.visible = k1 > 0 && k1 < 1;
      if (rig.thkToken1.visible) {
        rig.thkToken1.position.set(lerp(rig.thkRunX[0], rig.thkRunX[1], easeInOutCubic(k1)), Y, 0.1);
        rig.thkToken1.rotation.y = t * 4;
      }
      // Token 2: sender to the wallet.
      const k2 = (u - RUN2[0]) / (RUN2[1] - RUN2[0]);
      rig.thkToken2.visible = k2 > 0 && k2 < 1;
      if (rig.thkToken2.visible) {
        rig.thkToken2.position.lerpVectors(rig.thkRouteA, rig.thkRouteB, easeInOutCubic(k2));
        rig.thkToken2.position.z = 0.1;
        rig.thkToken2.rotation.y = t * 4;
      }

      // Sockets pulse once as each call fires: the sender when a token leaves, the recipient when the first lands.
      const pulse = (start) => Math.sin(Math.PI * clamp01((u - start) / PULSE));
      const senderSwell = Math.max(pulse(RUN1[0]), pulse(RUN2[0]));
      rig.thkSenderSocket.scale.setScalar(pop((u - 0.12) / 0.08) * (1 + 0.4 * senderSwell));
      rig.thkRecipSocket.scale.setScalar(pop((u - 0.12) / 0.08) * (1 + 0.4 * pulse(RUN1[1])));
    },
  },
};
