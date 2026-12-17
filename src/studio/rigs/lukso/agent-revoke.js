import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// An AI agent works with a limited key; the owner cuts it and the profile carries on untouched.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const AGENT_X = -1.2;
const PROFILE_X = 0.95;
const Y = 1.15;
const CUT = 0.52; // when the tether is cut

function buildAgentRevoke(rig) {
  rig.agentRevokeGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The agent: a boxy head with two eyes and an antenna.
  rig.arAgent = new THREE.Group();
  const headGeo = new THREE.BoxGeometry(0.62, 0.5, 0.2);
  const head = new THREE.Mesh(headGeo, rig.obsidianMat);
  head.add(rig.bodyEdges(headGeo));
  rig.arEyes = [-0.14, 0.14].map((x) => {
    const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lit);
    e.position.set(x, 0.03, 0.14);
    return e;
  });
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.035), lit);
  mast.position.set(0, 0.36, 0);
  rig.arAgent.add(head, mast, ...rig.arEyes);
  rig.arAgent.position.set(AGENT_X, Y, 0);

  // The profile: steady, and it stays lit.
  const profGeo = new THREE.IcosahedronGeometry(0.46, 0);
  rig.arProfile = new THREE.Mesh(profGeo, rig.obsidianMat);
  rig.arProfile.add(rig.bodyEdges(profGeo));
  rig.arProfile.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), lit));
  rig.arProfile.position.set(PROFILE_X, Y, 0);

  // The tether runs agent -> profile in two halves that retract when it is cut; the key hangs on it.
  const run = PROFILE_X - 0.46 - (AGENT_X + 0.31);
  rig.arRun = run;
  rig.arHalfA = new THREE.Mesh(new THREE.BoxGeometry(run / 2, 0.05, 0.05), lit);
  rig.arHalfB = new THREE.Mesh(new THREE.BoxGeometry(run / 2, 0.05, 0.05), lit);
  rig.arKey = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 14), lit);
  ring.position.x = -0.1;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), lit);
  shaft.position.x = 0.06;
  rig.arKey.add(ring, shaft);
  rig.arPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), glow);

  rig.agentRevokeGroup.add(rig.arAgent, rig.arProfile, rig.arHalfA, rig.arHalfB, rig.arKey, rig.arPacket);

  const mainBadge = rig._registerBadge("AGENT KEY", "primary");
  mainBadge.sprite.position.set(0, -0.2, 0.4);
  const revokeBadge = rig._registerBadge("REVOKE ANYTIME", "secondary");
  revokeBadge.sprite.position.set(0, -0.8, 0.3);
  rig.agentRevokeGroup.add(mainBadge.sprite, revokeBadge.sprite);
  rig.agentRevokeBadges = [
    { badge: mainBadge, defaultText: "AGENT KEY" },
    { badge: revokeBadge, defaultText: "REVOKE ANYTIME" },
  ];
}

export const parts = [
  { name: "AgentRevoke", group: "agentRevokeGroup", build: buildAgentRevoke },
];

export const entries = {
  AGENT_REVOKE: {
    category: "lukso",
    summary: "An agent works over a key-tether to the profile, packets flowing. The tether is cut, the key drops, and the agent drifts away while the profile stays lit.",
    params: [
      `${BADGE_NOTE}. label: "AGENT KEY"; labels: "REVOKE ANYTIME"`,
    ],
    update(rig, { u, t, params }) {
      rig.agentRevokeGroup.visible = true;
      rig._applyBadgeOverrides(rig.agentRevokeBadges, params);

      const cut = u >= CUT;
      const after = clamp01((u - CUT) / 0.4);
      rig.arAgent.scale.setScalar(pop(u / 0.15));
      rig.arProfile.scale.setScalar(pop((u - 0.05) / 0.15));
      rig.arProfile.rotation.y = t * 0.6;

      // After the cut the agent drifts out to the left, and its eyes go dark.
      const drift = easeInOutCubic(after);
      rig.arAgent.position.set(THREE.MathUtils.lerp(AGENT_X, -2.5, drift), Y + 0.1 * Math.sin(t * 2) * drift, 0);
      rig.arEyes.forEach((e) => { e.material = cut ? rig.obsidianMat : rig.tintMat(SOLID_LIT); });

      // The tether grows from the agent before the cut, and the two halves pull back to their ends after it.
      const grow = clamp01((u - 0.15) / 0.12);
      const x0 = AGENT_X + 0.31;
      const half = (rig.arRun / 2) * (1 - (cut ? clamp01((u - CUT) / 0.1) : 0));
      rig.arHalfA.visible = rig.arHalfB.visible = u > 0.15 && half > 0.001;
      const shownHalf = Math.max(0.001, half * grow);
      rig.arHalfA.scale.x = rig.arHalfB.scale.x = Math.max(0.001, shownHalf / (rig.arRun / 2));
      rig.arHalfA.position.set(x0 + shownHalf / 2, Y, 0.05);
      rig.arHalfB.position.set(PROFILE_X - 0.46 - shownHalf / 2, Y, 0.05);

      // The key hangs in the middle of the tether, shakes just before the cut, then falls out of the frame's way.
      const shake = u > CUT - 0.07 && u < CUT ? Math.sin(t * 60) * 0.03 : 0;
      const fall = clamp01((u - CUT) / 0.3);
      rig.arKey.visible = u > 0.27 && fall < 1;
      rig.arKey.position.set((x0 + PROFILE_X - 0.46) / 2 + shake, Y - 0.9 * fall * fall, 0.1);
      rig.arKey.rotation.z = fall * 2.2;

      // Before the cut, packets flow from the agent into the profile: the agent doing its work.
      const working = u > 0.27 && u < CUT;
      rig.arPacket.visible = working;
      const f = (t * 0.9) % 1;
      rig.arPacket.position.set(x0 + (PROFILE_X - 0.46 - x0) * f, Y, 0.12);
      rig.arPacket.scale.setScalar(Math.sin(Math.PI * f) + 0.001);
    },
  },
};
