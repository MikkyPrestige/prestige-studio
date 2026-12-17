import * as THREE from "three";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP1: a token lands on a profile, the profile pulses, and it fires a response back to the sender.
const SENDER = new THREE.Vector3(-1.15, 1.5, 0);
const PROFILE = new THREE.Vector3(0.35, 0.3, 0);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function buildReceiverReact(rig) {
  rig.reactGroup.visible = false;

  const senderGeo = new THREE.DodecahedronGeometry(0.34, 0);
  rig.rrSender = new THREE.Mesh(senderGeo, rig.obsidianMat);
  rig.rrSender.add(rig.bodyEdges(senderGeo));
  rig.rrSender.position.copy(SENDER);

  const profileGeo = new THREE.IcosahedronGeometry(0.62, 0);
  rig.rrProfile = new THREE.Mesh(profileGeo, rig.obsidianMat);
  rig.rrProfile.add(rig.bodyEdges(profileGeo));
  rig.rrCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), rig.tintMat(SOLID_LIT));
  rig.rrProfile.add(rig.rrCore);
  rig.rrProfile.position.copy(PROFILE);

  rig.rrToken = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 18), rig.tintMat(SURFACE_GLOW));
  rig.rrToken.rotation.x = Math.PI / 2;
  rig.rrReply = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), rig.tintMat(SOLID_LIT));

  rig.rrRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.035, 6, 32), rig.tintMat(SOLID_LIT));
  rig.rrRing.position.copy(PROFILE);

  rig.reactGroup.add(rig.rrSender, rig.rrProfile, rig.rrToken, rig.rrReply, rig.rrRing);

  const mainBadge = rig._registerBadge("LSP1 REACTS", "primary");
  mainBadge.sprite.position.set(0, -0.75, 0.4);
  const arriveBadge = rig._registerBadge("ASSET ARRIVES", "secondary");
  arriveBadge.sprite.position.set(0, 2.05, 0.3);
  rig.reactGroup.add(mainBadge.sprite, arriveBadge.sprite);
  rig.reactBadges = [
    { badge: mainBadge, defaultText: "LSP1 REACTS" },
    { badge: arriveBadge, defaultText: "ASSET ARRIVES" },
  ];
}

export const parts = [
  { name: "ReceiverReact", group: "reactGroup", build: buildReceiverReact },
];

export const entries = {
  RECEIVER_REACT: {
    category: "lukso",
    summary: "A token lands on a profile, the profile pulses, and a response travels back to the sender.",
    params: [
      `${BADGE_NOTE}. label: "LSP1 REACTS"; labels: "ASSET ARRIVES"`,
    ],
    update(rig, { u, t, params }) {
      rig.reactGroup.visible = true;
      rig._applyBadgeOverrides(rig.reactBadges, params);

      // 0 to .35 the token travels in, .35 to .6 the profile pulses, .55 to .9 the reply goes back, then the sender lights.
      const go = clamp01(u / 0.35);
      rig.rrToken.visible = u < 0.36;
      rig.rrToken.position.lerpVectors(SENDER, PROFILE, go);
      rig.rrToken.position.z = 0.2;
      rig.rrToken.rotation.z = t * 3;

      const pulse = clamp01((u - 0.35) / 0.25);
      const bump = u >= 0.35 && u < 0.6 ? Math.sin(Math.PI * pulse) : 0;
      rig.rrProfile.scale.setScalar(1 + 0.18 * bump);
      rig.rrProfile.rotation.y = t * 0.6;
      rig.rrCore.scale.setScalar(1 + 0.6 * bump);
      rig.rrRing.visible = pulse > 0 && pulse < 1;
      rig.rrRing.scale.setScalar(0.9 + 0.7 * pulse);

      const back = clamp01((u - 0.55) / 0.35);
      rig.rrReply.visible = u >= 0.55 && back < 1;
      rig.rrReply.position.lerpVectors(PROFILE, SENDER, back);
      rig.rrReply.position.z = 0.2;
      rig.rrReply.rotation.y = t * 4;
      const lit = clamp01((u - 0.9) / 0.1);
      rig.rrSender.scale.setScalar(1 + 0.25 * Math.sin(Math.PI * lit));
      rig.rrSender.rotation.y = t * 0.8;
    },
  },
};
