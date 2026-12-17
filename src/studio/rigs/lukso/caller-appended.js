import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP17: the extension is called by the profile, but the profile appends two things to the call: who called it and
// how much value was sent. A caller on the left sends a call packet to the profile (middle). At the profile two chips
// (a caller chip and a value coin) clip on behind the packet. The packet then runs on to the extension (right) with
// both chips; there the extension lights and a small profile mark shows who it sees as the sender.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.6;
const CALLER = [-1.3, Y];
const PROFILE = [-0.35, Y];
const EXT = [0.95, Y];

function buildCallerAppended(rig) {
  rig.callerAppendedGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const callerGeo = new THREE.IcosahedronGeometry(0.17, 0);
  rig.capCaller = new THREE.Mesh(callerGeo, rig.obsidianMat);
  rig.capCaller.add(rig.bodyEdges(callerGeo));
  rig.capCaller.position.set(CALLER[0], CALLER[1], 0);

  const profGeo = new THREE.BoxGeometry(0.5, 0.7, 0.16);
  rig.capProfile = new THREE.Mesh(profGeo, rig.obsidianMat);
  rig.capProfile.add(rig.bodyEdges(profGeo));
  rig.capProfile.position.set(PROFILE[0], PROFILE[1], 0);

  const extGeo = new THREE.BoxGeometry(0.6, 0.6, 0.16);
  rig.capExt = new THREE.Mesh(extGeo, rig.obsidianMat);
  rig.capExt.add(rig.bodyEdges(extGeo));
  rig.capExt.position.set(EXT[0], EXT[1], 0);
  rig.capExtCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glow);
  rig.capExtCore.position.set(EXT[0], EXT[1], 0.12);

  // The call packet and the two chips that clip on behind it: a caller chip and a value coin.
  rig.capPacket = new THREE.Group();
  rig.capPacket.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lit));
  rig.capCallerChip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), glow);
  rig.capCallerChip.position.set(-0.19, 0, 0);
  rig.capValueChip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), glow);
  rig.capValueChip.rotation.x = Math.PI / 2;
  rig.capValueChip.position.set(-0.34, 0, 0);
  rig.capPacket.add(rig.capCallerChip, rig.capValueChip);
  rig.capPacket.position.set(CALLER[0], CALLER[1], 0.12);

  // Who the extension sees as the sender: a small copy of the profile's shape above it.
  const markGeo = new THREE.BoxGeometry(0.2, 0.28, 0.06);
  rig.capMark = new THREE.Mesh(markGeo, rig.obsidianMat);
  rig.capMark.add(rig.bodyEdges(markGeo));
  rig.capMark.position.set(EXT[0], EXT[1] + 0.58, 0.05);

  rig.callerAppendedGroup.add(rig.capCaller, rig.capProfile, rig.capExt, rig.capExtCore, rig.capPacket, rig.capMark);

  const mainBadge = rig._registerBadge("CALLER + VALUE APPENDED", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("EXTENSION SEES THE PROFILE", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.callerAppendedGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.callerAppendedBadges = [
    { badge: mainBadge, defaultText: "CALLER + VALUE APPENDED" },
    { badge: subBadge, defaultText: "EXTENSION SEES THE PROFILE" },
  ];
}

export const parts = [
  { name: "CallerAppended", group: "callerAppendedGroup", build: buildCallerAppended },
];

export const entries = {
  CALLER_APPENDED: {
    category: "lukso",
    summary: "A call packet runs from a caller to the profile; there a caller chip and a value coin clip on behind it. The packet runs on to the extension with both chips, the extension lights, and a small profile mark shows who it sees as the sender.",
    params: [
      `${BADGE_NOTE}. label: "CALLER + VALUE APPENDED"; labels: "EXTENSION SEES THE PROFILE"`,
    ],
    update(rig, { u, t, params }) {
      rig.callerAppendedGroup.visible = true;
      rig._applyBadgeOverrides(rig.callerAppendedBadges, params);

      rig.capCaller.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.capProfile.scale.setScalar(pop((u - 0.06) / 0.1));
      rig.capExt.scale.setScalar(pop((u - 0.1) / 0.1));
      rig.capCaller.rotation.y = t * 0.6;

      // Caller to profile, then (with the chips) profile to extension.
      const a = easeInOutCubic((u - 0.2) / 0.18);
      const b = easeInOutCubic((u - 0.56) / 0.2);
      const x = u < 0.5 ? lerp(CALLER[0], PROFILE[0], a) : lerp(PROFILE[0], EXT[0] - 0.42, b);
      rig.capPacket.position.set(x, Y, 0.12);
      rig.capPacket.visible = u > 0.2 && u < 0.84;
      rig.capPacket.children[0].rotation.y = t * 4;

      // The chips clip on at the profile.
      rig.capCallerChip.scale.setScalar(pop((u - 0.4) / 0.06));
      rig.capValueChip.scale.setScalar(pop((u - 0.46) / 0.06));

      // At the extension: it lights, and the mark shows who it sees.
      rig.capExtCore.scale.setScalar(u > 0.8 ? 1.15 + 0.15 * Math.sin(t * 6) : 0.001);
      rig.capMark.scale.setScalar(pop((u - 0.86) / 0.08));
    },
  },
};
