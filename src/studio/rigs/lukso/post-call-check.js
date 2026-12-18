import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP20: the owner's answer can also ask for a second check after the call has run. Profile (left), Key Manager (right).
// First tick (the check before the call) is lit early. The call then runs inside the profile; a result packet goes back
// to the Key Manager along the upper rail; only when it arrives does the second tick light.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.35;
const PROFILE_X = -0.75;
const MANAGER_X = 0.85;
const RUN = [0.2, 0.42];
const RESULT = [0.46, 0.7];
const TICK_Y = 2.05;

function buildPostCallCheck(rig) {
  rig.postCallCheckGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  const block = (x, core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, Y, 0);
    return b;
  };
  rig.pcProfile = block(PROFILE_X, new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow));
  rig.pcManager = block(MANAGER_X, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow));

  const x0 = PROFILE_X + 0.45;
  const x1 = MANAGER_X - 0.45;
  rig.pcRail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), lit);
  rig.pcRail.position.set((x0 + x1) / 2, Y + 0.12, -0.02);
  rig.pcRailX = [x0, x1];

  // The call running inside the profile: a packet that moves from the left face to the core.
  rig.pcCall = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lit);
  // The result going back: a small cube.
  rig.pcResult = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), lit);

  // Two ticks above the Key Manager: before the call, and after it.
  const tick = (x) => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.03), lit);
    a.position.set(-0.03, -0.02, 0);
    a.rotation.z = -Math.PI / 4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.03), lit);
    b.position.set(0.05, 0.01, 0);
    b.rotation.z = Math.PI / 4;
    g.add(a, b);
    g.position.set(x, TICK_Y, 0.08);
    return g;
  };
  rig.pcTicks = [tick(MANAGER_X - 0.22), tick(MANAGER_X + 0.22)];
  // Slots for the ticks: outlines that stay visible so the second one is expected.
  rig.pcSlots = [MANAGER_X - 0.22, MANAGER_X + 0.22].map((x) => {
    const s = rig.bodyEdges(new THREE.BoxGeometry(0.3, 0.26, 0.04));
    s.position.set(x, TICK_Y, 0.04);
    return s;
  });

  rig.postCallCheckGroup.add(rig.pcProfile, rig.pcManager, rig.pcRail, rig.pcCall, rig.pcResult, ...rig.pcTicks, ...rig.pcSlots);

  const mainBadge = rig._registerBadge("AFTER THE CALL", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("RESULT CHECKED", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.postCallCheckGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.postCallCheckBadges = [
    { badge: mainBadge, defaultText: "AFTER THE CALL" },
    { badge: subBadge, defaultText: "RESULT CHECKED" },
  ];
}

export const parts = [
  { name: "PostCallCheck", group: "postCallCheckGroup", build: buildPostCallCheck },
];

export const entries = {
  POST_CALL_CHECK: {
    category: "lukso",
    summary: "A profile and a Key Manager with two tick slots above the Key Manager. The first tick lights early; the call runs inside the profile; a result packet goes back to the Key Manager, and only then does the second tick light.",
    params: [
      `${BADGE_NOTE}. label: "AFTER THE CALL"; labels: "RESULT CHECKED"`,
    ],
    update(rig, { u, t, params }) {
      rig.postCallCheckGroup.visible = true;
      rig._applyBadgeOverrides(rig.postCallCheckBadges, params);

      rig.pcProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.pcManager.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.pcRail.scale.x = pop((u - 0.12) / 0.08);
      rig.pcSlots.forEach((s, i) => s.scale.setScalar(pop((u - 0.1 - i * 0.03) / 0.06)));

      // The check before the call: the first tick lights, then the call runs.
      rig.pcTicks[0].scale.setScalar(pop((u - 0.16) / 0.05));

      const kc = (u - RUN[0]) / (RUN[1] - RUN[0]);
      rig.pcCall.visible = kc > 0 && kc < 1;
      if (rig.pcCall.visible) {
        rig.pcCall.position.set(lerp(PROFILE_X - 0.4, PROFILE_X, easeInOutCubic(kc)), Y, 0.14);
        rig.pcCall.rotation.y = t * 4;
      }

      // The result goes back to the Key Manager; the second tick waits for it.
      const kr = (u - RESULT[0]) / (RESULT[1] - RESULT[0]);
      rig.pcResult.visible = kr > 0 && kr < 1;
      if (rig.pcResult.visible) {
        rig.pcResult.position.set(lerp(rig.pcRailX[0], rig.pcRailX[1], easeInOutCubic(kr)), Y + 0.12, 0.1);
        rig.pcResult.rotation.y = t * 4;
      }
      rig.pcTicks[1].scale.setScalar(pop((u - RESULT[1]) / 0.06));
    },
  },
};
