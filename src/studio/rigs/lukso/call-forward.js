import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP17: a call the profile knows runs on one of its own slots; a call it does not know is handed on to an extension.
// Two calls arrive from the left. The first (a small octahedron) lands on one of the profile's own slots and the slot
// lights. The second (a different shape) matches nothing, so the profile passes it along a chute to the extension.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const CALLER = [-1.3, 1.55];
const PROFILE = [-0.2, 1.55];
const EXT = [1.1, 1.55];
const SLOT_POS = [[-0.2, 0.28], [-0.2, 0.0], [-0.2, -0.28]];
const lerp = THREE.MathUtils.lerp;

function buildCallForward(rig) {
  rig.callForwardGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const callerGeo = new THREE.IcosahedronGeometry(0.17, 0);
  rig.cfCaller = new THREE.Mesh(callerGeo, rig.obsidianMat);
  rig.cfCaller.add(rig.bodyEdges(callerGeo));
  rig.cfCaller.position.set(CALLER[0], CALLER[1], 0);

  const profGeo = new THREE.BoxGeometry(0.8, 1.0, 0.2);
  rig.cfProfile = new THREE.Mesh(profGeo, rig.obsidianMat);
  rig.cfProfile.add(rig.bodyEdges(profGeo));
  rig.cfProfile.position.set(PROFILE[0], PROFILE[1], 0);
  // The profile's own functions: three slots; the first one lights when the known call lands on it.
  rig.cfSlots = SLOT_POS.map(([x, y]) => {
    const slotGeo = new THREE.BoxGeometry(0.5, 0.18, 0.05);
    const s = new THREE.Mesh(slotGeo, rig.obsidianMat);
    s.add(rig.bodyEdges(slotGeo));
    s.position.set(PROFILE[0], PROFILE[1] + y, 0.12);
    return s;
  });

  const extGeo = new THREE.BoxGeometry(0.6, 0.6, 0.2);
  rig.cfExt = new THREE.Mesh(extGeo, rig.obsidianMat);
  rig.cfExt.add(rig.bodyEdges(extGeo));
  rig.cfExt.position.set(EXT[0], EXT[1], 0);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glow);
  core.position.z = 0.12;
  rig.cfExt.add(core);
  rig.cfExtCore = core;

  // The chute from the profile to the extension grows from the profile's right face.
  rig.cfChute = new THREE.Group();
  rig.cfChute.position.set(PROFILE[0] + 0.4, PROFILE[1], -0.05);
  const chuteLen = EXT[0] - 0.3 - (PROFILE[0] + 0.4);
  const chuteBar = new THREE.Mesh(new THREE.BoxGeometry(chuteLen, 0.04, 0.03), glow);
  chuteBar.position.x = chuteLen / 2;
  rig.cfChute.add(chuteBar);

  const knownGeo = new THREE.OctahedronGeometry(0.08, 0);
  rig.cfKnown = new THREE.Mesh(knownGeo, lit);
  rig.cfUnknown = new THREE.Mesh(new THREE.TetrahedronGeometry(0.1, 0), lit);

  rig.callForwardGroup.add(rig.cfCaller, rig.cfProfile, ...rig.cfSlots, rig.cfExt, rig.cfChute, rig.cfKnown, rig.cfUnknown);

  const mainBadge = rig._registerBadge("LSP17 EXTENSION", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("UNKNOWN CALL FORWARDED", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.callForwardGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.callForwardBadges = [
    { badge: mainBadge, defaultText: "LSP17 EXTENSION" },
    { badge: subBadge, defaultText: "UNKNOWN CALL FORWARDED" },
  ];
}

export const parts = [
  { name: "CallForward", group: "callForwardGroup", build: buildCallForward },
];

export const entries = {
  CALL_FORWARD: {
    category: "lukso",
    summary: "A known call lands on one of the profile's own slots and the slot lights. An unknown call matches no slot, so the profile hands it along a chute to an extension block, which lights when it arrives.",
    params: [
      `${BADGE_NOTE}. label: "LSP17 EXTENSION"; labels: "UNKNOWN CALL FORWARDED"`,
    ],
    update(rig, { u, t, params }) {
      rig.callForwardGroup.visible = true;
      rig._applyBadgeOverrides(rig.callForwardBadges, params);

      rig.cfCaller.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.cfCaller.rotation.y = t * 0.6;
      rig.cfProfile.scale.setScalar(pop((u - 0.06) / 0.1));
      rig.cfSlots.forEach((s, i) => s.scale.setScalar(pop((u - 0.12 - i * 0.03) / 0.06)));
      rig.cfExt.scale.setScalar(pop((u - 0.14) / 0.1));

      // 1. The known call lands on the first slot, which lights.
      const kk = (u - 0.24) / 0.16;
      rig.cfKnown.visible = kk > 0 && kk < 1;
      if (rig.cfKnown.visible) {
        const e = easeInOutCubic(kk);
        rig.cfKnown.position.set(lerp(CALLER[0], PROFILE[0], e), lerp(CALLER[1], PROFILE[1] + SLOT_POS[0][1], e), 0.18);
        rig.cfKnown.rotation.y = t * 4;
      }
      rig.cfSlots[0].material = u > 0.4 ? rig.tintMat(SURFACE_GLOW) : rig.obsidianMat;

      // 2. The unknown call reaches the profile, matches nothing, and is handed on along the chute.
      const uk = (u - 0.48) / 0.14;
      const fw = (u - 0.66) / 0.2;
      rig.cfChute.scale.x = pop((u - 0.62) / 0.06);
      rig.cfUnknown.visible = (uk > 0 && uk < 1) || (fw > 0 && fw < 1);
      if (uk > 0 && uk < 1) {
        const e = easeInOutCubic(uk);
        rig.cfUnknown.position.set(lerp(CALLER[0], PROFILE[0] - 0.3, e), lerp(CALLER[1], PROFILE[1] - 0.5, e), 0.18);
      } else if (fw > 0 && fw < 1) {
        const e = easeInOutCubic(fw);
        rig.cfUnknown.position.set(lerp(PROFILE[0] - 0.3, EXT[0], e), lerp(PROFILE[1] - 0.5, EXT[1], e), 0.18);
      }
      rig.cfUnknown.rotation.y = t * 4;
      rig.cfExtCore.scale.setScalar(u > 0.86 ? 1.15 + 0.15 * Math.sin(t * 6) : 0.001);
    },
  },
};
