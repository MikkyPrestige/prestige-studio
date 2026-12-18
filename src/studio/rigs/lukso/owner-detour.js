import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP20, the old way: a Key Manager owns the profile, so a call had to be wrapped and sent to the Key Manager first.
// The caller (left) cannot reach the profile (right) on the straight line, which is dim and crossed out. A call packet
// in a wire shell goes up to the Key Manager block, loses the shell there, and goes on down to the profile.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const OD_CALLER = [-1.15, 1.4];
const OD_MANAGER = [0, 2.1];
const OD_PROFILE = [1.0, 1.4];

function buildOwnerDetour(rig) {
  rig.ownerDetourGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.45);

  const caller = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), glow);
  caller.position.set(OD_CALLER[0], OD_CALLER[1], 0);
  rig.odCaller = caller;

  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  const block = ([x, y], core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, y, 0);
    return b;
  };
  rig.odManager = block(OD_MANAGER, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow));
  rig.odProfile = block(OD_PROFILE, new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow));

  const rail = (a, b, mat) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.03), mat);
    r.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -0.02);
    r.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return r;
  };
  // The detour rails (lit), and the straight line that is not used (dim, crossed out).
  rig.odRails = [rail(OD_CALLER, OD_MANAGER, lit), rail(OD_MANAGER, OD_PROFILE, lit)];
  rig.odDirect = rail([OD_CALLER[0] + 0.2, OD_CALLER[1]], [OD_PROFILE[0] - 0.45, OD_PROFILE[1]], dim);
  const crossGeo = new THREE.BoxGeometry(0.22, 0.04, 0.03);
  rig.odCross = new THREE.Group();
  [Math.PI / 4, -Math.PI / 4].forEach((a) => {
    const bar = new THREE.Mesh(crossGeo, lit);
    bar.rotation.z = a;
    rig.odCross.add(bar);
  });
  rig.odCross.position.set((OD_CALLER[0] + OD_PROFILE[0]) / 2 - 0.12, OD_CALLER[1], 0.02);

  // The call: a packet, and a wire shell that is on it only until it reaches the Key Manager.
  rig.odPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);
  rig.odShell = rig.bodyEdges(new THREE.BoxGeometry(0.26, 0.26, 0.26));

  rig.ownerDetourGroup.add(caller, rig.odManager, rig.odProfile, ...rig.odRails, rig.odDirect, rig.odCross, rig.odPacket, rig.odShell);

  const mainBadge = rig._registerBadge("OLD WAY", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("VIA THE KEY MANAGER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.ownerDetourGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.ownerDetourBadges = [
    { badge: mainBadge, defaultText: "OLD WAY" },
    { badge: subBadge, defaultText: "VIA THE KEY MANAGER" },
  ];
}

export const parts = [
  { name: "OwnerDetour", group: "ownerDetourGroup", build: buildOwnerDetour },
];

export const entries = {
  OWNER_DETOUR: {
    category: "lukso",
    summary: "A caller and a profile with a crossed-out straight line between them. A call packet in a wire shell goes up to the Key Manager block, loses the shell there, and goes on down to the profile.",
    params: [
      `${BADGE_NOTE}. label: "OLD WAY"; labels: "VIA THE KEY MANAGER"`,
    ],
    update(rig, { u, t, params }) {
      rig.ownerDetourGroup.visible = true;
      rig._applyBadgeOverrides(rig.ownerDetourBadges, params);

      rig.odCaller.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.odProfile.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.odManager.scale.setScalar(pop((u - 0.12) / 0.1));
      rig.odDirect.scale.x = pop((u - 0.22) / 0.1);
      rig.odCross.scale.setScalar(pop((u - 0.3) / 0.06));
      rig.odRails.forEach((r, i) => { r.scale.x = pop((u - 0.34 - i * 0.05) / 0.08); });

      // The call always follows the detour: caller, Key Manager, profile.
      const on = u > 0.5;
      rig.odPacket.visible = on;
      rig.odShell.visible = false;
      if (!on) return;
      const phase = (t * 0.45) % 1;
      const leg1 = phase < 0.5;
      const a = leg1 ? OD_CALLER : OD_MANAGER;
      const b = leg1 ? OD_MANAGER : OD_PROFILE;
      const k = easeInOutCubic(leg1 ? phase / 0.5 : (phase - 0.5) / 0.5);
      rig.odPacket.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), 0.12);
      rig.odPacket.rotation.y = t * 4;
      rig.odShell.visible = leg1;
      rig.odShell.position.copy(rig.odPacket.position);
    },
  },
};
