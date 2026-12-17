import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP26 + LSP1: a follow tells the followed profile. A follower on the left sends a follow to the registry in the
// middle; the registry sends a notification on to the profile on the right, whose receiver ring pulses; the profile
// can then react: a reply packet runs back along a lower path to the follower.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const FOLLOWER = [-0.98, 1.65];
const REG = [0, 1.65];
const PROFILE = [0.98, 1.65];

function buildFollowNotify(rig) {
  rig.followNotifyGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const folGeo = new THREE.OctahedronGeometry(0.17, 0);
  rig.fnFollower = new THREE.Mesh(folGeo, rig.obsidianMat);
  rig.fnFollower.add(rig.bodyEdges(folGeo));
  rig.fnFollower.position.set(FOLLOWER[0], FOLLOWER[1], 0);

  const regGeo = new THREE.BoxGeometry(0.5, 0.5, 0.14);
  rig.fnRegistry = new THREE.Mesh(regGeo, rig.obsidianMat);
  rig.fnRegistry.add(rig.bodyEdges(regGeo));
  [0.08, -0.08].forEach((y) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.04), glow);
    r.position.set(0, y, 0.09);
    rig.fnRegistry.add(r);
  });
  rig.fnRegistry.position.set(REG[0], REG[1], 0);

  const profGeo = new THREE.DodecahedronGeometry(0.22, 0);
  rig.fnProfile = new THREE.Mesh(profGeo, rig.obsidianMat);
  rig.fnProfile.add(rig.bodyEdges(profGeo));
  rig.fnProfile.position.set(PROFILE[0], PROFILE[1], 0);

  // The receiver: two rings round the profile that expand and fade in turn once a notification lands.
  rig.fnRings = [0, 1].map(() => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 6, 28), lit);
    ring.position.set(PROFILE[0], PROFILE[1], 0);
    return ring;
  });

  const pktGeo = new THREE.OctahedronGeometry(0.07, 0);
  rig.fnFollow = new THREE.Mesh(pktGeo, lit);
  rig.fnNotify = new THREE.Mesh(pktGeo, lit);
  rig.fnReply = new THREE.Mesh(pktGeo, lit);

  rig.followNotifyGroup.add(rig.fnFollower, rig.fnRegistry, rig.fnProfile, ...rig.fnRings, rig.fnFollow, rig.fnNotify, rig.fnReply);

  const mainBadge = rig._registerBadge("NOTIFICATION", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("PROFILE CAN REACT", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.followNotifyGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.followNotifyBadges = [
    { badge: mainBadge, defaultText: "NOTIFICATION" },
    { badge: subBadge, defaultText: "PROFILE CAN REACT" },
  ];
}

export const parts = [
  { name: "FollowNotify", group: "followNotifyGroup", build: buildFollowNotify },
];

export const entries = {
  FOLLOW_NOTIFY: {
    category: "lukso",
    summary: "A follower sends a follow to the registry; the registry sends a notification on to the profile, whose receiver rings pulse; a reply packet then runs back to the follower along a lower path.",
    params: [
      `${BADGE_NOTE}. label: "NOTIFICATION"; labels: "PROFILE CAN REACT"`,
    ],
    update(rig, { u, t, params }) {
      rig.followNotifyGroup.visible = true;
      rig._applyBadgeOverrides(rig.followNotifyBadges, params);

      rig.fnFollower.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.fnRegistry.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.fnProfile.scale.setScalar(pop((u - 0.12) / 0.1));
      rig.fnProfile.rotation.y = t * 0.5;

      const run = (pkt, from, to, a, b, dip = 0) => {
        const k = (u - a) / (b - a);
        pkt.visible = k > 0 && k < 1;
        if (!pkt.visible) return;
        const e = easeInOutCubic(k);
        pkt.position.set(THREE.MathUtils.lerp(from[0], to[0], e), THREE.MathUtils.lerp(from[1], to[1], e) - dip * Math.sin(Math.PI * e), 0.1);
        pkt.rotation.y = t * 4;
      };
      run(rig.fnFollow, FOLLOWER, REG, 0.2, 0.38);
      run(rig.fnNotify, REG, PROFILE, 0.44, 0.62);
      run(rig.fnReply, PROFILE, FOLLOWER, 0.72, 0.92, 0.5);

      // The receiver rings only run once the notification has landed.
      rig.fnRings.forEach((ring, i) => {
        const on = u > 0.62;
        ring.visible = on;
        if (!on) return;
        const phase = (t * 0.9 + i * 0.5) % 1;
        ring.scale.setScalar(0.7 + 0.6 * phase);
        ring.rotation.x = 0;
      });

      // The follower lights up once the reply has reached it.
      rig.fnFollower.material = u > 0.92 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
    },
  },
};
