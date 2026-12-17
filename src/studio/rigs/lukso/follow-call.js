import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP26: follow and unfollow are one call each, from any address. A profile (left) and a plain wallet (right)
// each send a packet to the registry; an entry appears for each. Then the profile unfollows: its entry goes.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const HUB = [0, 1.95];
const PROFILE = [-1.0, 0.95];
const WALLET = [1.0, 0.95];
const ENTRY_A = [0, 1.55];
const ENTRY_B = [0, 1.35];
const TARGET = [0, 1.45];

function buildFollowCall(rig) {
  rig.followCallGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const hubGeo = new THREE.BoxGeometry(0.9, 0.4, 0.16);
  rig.fcHub = new THREE.Mesh(hubGeo, rig.obsidianMat);
  rig.fcHub.add(rig.bodyEdges(hubGeo));
  [0.07, -0.07].forEach((y) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.04), glow);
    r.position.set(0, y, 0.1);
    rig.fcHub.add(r);
  });
  rig.fcHub.position.set(HUB[0], HUB[1], 0);

  // Two senders that look different: a profile (dodecahedron) and a plain wallet (flat hexagonal coin).
  const profGeo = new THREE.DodecahedronGeometry(0.22, 0);
  rig.fcProfile = new THREE.Mesh(profGeo, rig.obsidianMat);
  rig.fcProfile.add(rig.bodyEdges(profGeo));
  rig.fcProfile.position.set(PROFILE[0], PROFILE[1], 0);
  // A plain wallet: a flat hexagonal coin facing the viewer, with a lit centre.
  const walGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.1, 6);
  rig.fcWallet = new THREE.Mesh(walGeo, rig.obsidianMat);
  rig.fcWallet.add(rig.bodyEdges(walGeo));
  rig.fcWallet.rotation.x = Math.PI / 2;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 6), glow);
  rig.fcWallet.add(core);
  rig.fcWallet.position.set(WALLET[0], WALLET[1], 0);

  // The entries that appear under the registry.
  const entryGeo = new THREE.BoxGeometry(0.56, 0.12, 0.05);
  const entry = ([x, y]) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(entryGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(entryGeo));
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), lit);
    d.position.set(-0.2, 0, 0.05);
    g.add(b, d);
    g.position.set(x, y, 0);
    return g;
  };
  rig.fcEntryA = entry(ENTRY_A);
  rig.fcEntryB = entry(ENTRY_B);

  // Call packets: follow (profile), follow (wallet), unfollow (profile, dark).
  const pktGeo = new THREE.OctahedronGeometry(0.08, 0);
  rig.fcPktA = new THREE.Mesh(pktGeo, lit);
  rig.fcPktB = new THREE.Mesh(pktGeo, lit);
  rig.fcPktC = new THREE.Mesh(pktGeo, rig.obsidianMat);
  rig.fcPktC.add(rig.bodyEdges(pktGeo));

  rig.followCallGroup.add(rig.fcHub, rig.fcProfile, rig.fcWallet, rig.fcEntryA, rig.fcEntryB, rig.fcPktA, rig.fcPktB, rig.fcPktC);

  const mainBadge = rig._registerBadge("FOLLOW / UNFOLLOW", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("ANY ADDRESS", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.followCallGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.followCallBadges = [
    { badge: mainBadge, defaultText: "FOLLOW / UNFOLLOW" },
    { badge: subBadge, defaultText: "ANY ADDRESS" },
  ];
}

export const parts = [
  { name: "FollowCall", group: "followCallGroup", build: buildFollowCall },
];

export const entries = {
  FOLLOW_CALL: {
    category: "lukso",
    summary: "A profile and a plain wallet each send a follow packet to the registry; an entry appears for each. The profile then unfollows: a dark packet goes up and its entry shrinks away.",
    params: [
      `${BADGE_NOTE}. label: "FOLLOW / UNFOLLOW"; labels: "ANY ADDRESS"`,
    ],
    update(rig, { u, t, params }) {
      rig.followCallGroup.visible = true;
      rig._applyBadgeOverrides(rig.followCallBadges, params);

      rig.fcHub.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.fcProfile.scale.setScalar(pop((u - 0.1) / 0.1));
      rig.fcWallet.scale.setScalar(pop((u - 0.16) / 0.1));
      rig.fcProfile.rotation.y = t * 0.6;

      const fly = (pkt, from, a, b) => {
        const k = (u - a) / (b - a);
        pkt.visible = k > 0 && k < 1;
        if (!pkt.visible) return;
        const e = easeInOutCubic(k);
        pkt.position.set(THREE.MathUtils.lerp(from[0], TARGET[0], e), THREE.MathUtils.lerp(from[1], TARGET[1], e), 0.1);
        pkt.rotation.y = t * 4;
      };
      fly(rig.fcPktA, PROFILE, 0.28, 0.42);
      fly(rig.fcPktB, WALLET, 0.46, 0.6);
      fly(rig.fcPktC, PROFILE, 0.72, 0.86);

      rig.fcEntryA.scale.setScalar(pop((u - 0.42) / 0.06) * (1 - easeInOutCubic(clamp01((u - 0.86) / 0.08))) + 0.001);
      rig.fcEntryB.scale.setScalar(pop((u - 0.6) / 0.06));
    },
  },
};
