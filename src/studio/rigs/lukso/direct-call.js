import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP20: anyone can call the profile directly. Two different calls (execute, setData) go straight from the caller into
// the profile along their own rails. The Key Manager block sits to the side, dim, with no packet near it.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const CALLER = [-1.15, 1.4];
const PROFILE = [0.75, 1.4];
const MANAGER = [0.0, 2.2];
const RAIL_Y = [1.52, 1.28];

function buildDirectCall(rig) {
  rig.directCallGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  rig.dcCaller = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), glow);
  rig.dcCaller.position.set(CALLER[0], CALLER[1], 0);

  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  const block = ([x, y], core) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    core.position.z = 0.12;
    b.add(core);
    b.position.set(x, y, 0);
    return b;
  };
  rig.dcProfile = block(PROFILE, new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow));
  // The Key Manager is on the page but idle: its core stays dim.
  rig.dcManager = block(MANAGER, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), rig.tintMat(0.4)));
  rig.dcManager.scale.setScalar(0.8);

  const x0 = CALLER[0] + 0.2;
  const x1 = PROFILE[0] - 0.35;
  rig.dcRails = RAIL_Y.map((y) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), lit);
    r.position.set((x0 + x1) / 2, y, -0.02);
    return r;
  });
  // Two different calls: an octahedron and a cube.
  rig.dcPackets = [
    new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit),
    new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), lit),
  ];
  rig.dcPackets.forEach((p, i) => { p.userData.y = RAIL_Y[i]; p.userData.x0 = x0; p.userData.x1 = x1; });

  rig.directCallGroup.add(rig.dcCaller, rig.dcProfile, rig.dcManager, ...rig.dcRails, ...rig.dcPackets);

  const mainBadge = rig._registerBadge("LSP20", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("CALL THE PROFILE", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.directCallGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.directCallBadges = [
    { badge: mainBadge, defaultText: "LSP20" },
    { badge: subBadge, defaultText: "CALL THE PROFILE" },
  ];
}

export const parts = [
  { name: "DirectCall", group: "directCallGroup", build: buildDirectCall },
];

export const entries = {
  DIRECT_CALL: {
    category: "lukso",
    summary: "Two different call packets go straight from a caller into the profile along their own rails, taking turns, while the Key Manager block sits to the side, idle, with nothing near it.",
    params: [
      `${BADGE_NOTE}. label: "LSP20"; labels: "CALL THE PROFILE"`,
    ],
    update(rig, { u, t, params }) {
      rig.directCallGroup.visible = true;
      rig._applyBadgeOverrides(rig.directCallBadges, params);

      rig.dcCaller.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.dcManager.scale.setScalar(0.8 * pop((u - 0.14) / 0.1));
      rig.dcRails.forEach((r, i) => { r.scale.x = pop((u - 0.26 - i * 0.05) / 0.08); });

      const on = u > 0.5;
      rig.dcPackets.forEach((p, i) => {
        p.visible = on;
        if (!on) return;
        const phase = (t * 0.55 + i * 0.5) % 1;
        p.position.set(lerp(p.userData.x0, p.userData.x1, easeInOutCubic(phase)), p.userData.y, 0.1);
        p.rotation.y = t * 4;
      });
      // The profile takes each call: its core swells a little as one arrives.
      const near = rig.dcPackets.some((p) => p.visible && p.position.x > p.userData.x1 - 0.12);
      rig.dcProfile.scale.setScalar(pop((u - 0.08) / 0.1) * (near ? 1.05 : 1));
    },
  },
};
