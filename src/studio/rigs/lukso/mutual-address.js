import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP23: a profile and its Key Manager each need the other's address in order to be deployed, so neither can go first.
// Two blocks (the profile, and a Key Manager with a different core) each have an empty address slot above them. An
// arrow runs each way between them. A packet starts out from each block along its arrow, stops half-way and turns back;
// the slots stay empty and the blocks never fill.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const PROFILE = [-0.8, 1.6];
const MANAGER = [0.8, 1.6];
const ARROW_Y = [1.75, 1.45];
const HALF = 0.0; // the point where each packet turns back

function buildMutualAddress(rig) {
  rig.mutualAddressGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  const block = ([x, y]) => {
    const b = new THREE.Mesh(blockGeo, rig.obsidianMat);
    b.add(rig.bodyEdges(blockGeo));
    b.position.set(x, y, 0);
    return b;
  };
  rig.mutProfile = block(PROFILE);
  rig.mutManager = block(MANAGER);
  // Different cores so the two blocks read as two different contracts.
  const pcore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow);
  pcore.position.z = 0.12;
  rig.mutProfile.add(pcore);
  const mcore = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow);
  mcore.position.z = 0.12;
  rig.mutManager.add(mcore);

  // The empty address slots above each block.
  const slotGeo = new THREE.BoxGeometry(0.4, 0.16, 0.05);
  const slot = ([x, y]) => {
    const s = new THREE.Mesh(slotGeo, rig.obsidianMat);
    s.add(rig.bodyEdges(slotGeo));
    s.position.set(x, y + 0.6, 0.04);
    return s;
  };
  rig.mutSlots = [slot(PROFILE), slot(MANAGER)];

  // The two arrows between the blocks: the upper points right (the profile needs the manager), the lower left.
  const arrowGeo = new THREE.ConeGeometry(0.08, 0.2, 4);
  rig.mutArrows = ARROW_Y.map((y, i) => {
    const a = new THREE.Mesh(arrowGeo, glow);
    a.rotation.z = i === 0 ? -Math.PI / 2 : Math.PI / 2;
    a.position.set(i === 0 ? 0.1 : -0.1, y, 0.04);
    return a;
  });
  rig.mutRails = ARROW_Y.map((y) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.03), glow);
    r.position.set(0, y, 0.0);
    return r;
  });

  // The packets that start out and turn back.
  const pktGeo = new THREE.OctahedronGeometry(0.07, 0);
  rig.mutPackets = [new THREE.Mesh(pktGeo, lit), new THREE.Mesh(pktGeo, lit)];

  rig.mutualAddressGroup.add(rig.mutProfile, rig.mutManager, ...rig.mutSlots, ...rig.mutArrows, ...rig.mutRails, ...rig.mutPackets);

  const mainBadge = rig._registerBadge("NEEDS THE OTHER'S ADDRESS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("PROFILE + KEY MANAGER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.mutualAddressGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.mutualAddressBadges = [
    { badge: mainBadge, defaultText: "NEEDS THE OTHER'S ADDRESS" },
    { badge: subBadge, defaultText: "PROFILE + KEY MANAGER" },
  ];
}

export const parts = [
  { name: "MutualAddress", group: "mutualAddressGroup", build: buildMutualAddress },
];

export const entries = {
  MUTUAL_ADDRESS: {
    category: "lukso",
    summary: "A profile and a Key Manager side by side, each with an empty address slot above it and an arrow to the other. A packet starts out from each along its arrow, stops half-way and turns back, again and again; the slots never fill.",
    params: [
      `${BADGE_NOTE}. label: "NEEDS THE OTHER'S ADDRESS"; labels: "PROFILE + KEY MANAGER"`,
    ],
    update(rig, { u, t, params }) {
      rig.mutualAddressGroup.visible = true;
      rig._applyBadgeOverrides(rig.mutualAddressBadges, params);

      rig.mutProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.mutManager.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.mutSlots.forEach((s, i) => s.scale.setScalar(pop((u - 0.2 - i * 0.05) / 0.06)));
      rig.mutArrows.forEach((a, i) => {
        a.scale.setScalar(pop((u - 0.3 - i * 0.06) / 0.06));
        rig.mutRails[i].scale.x = pop((u - 0.3 - i * 0.06) / 0.08);
      });

      // Each packet goes out from its block, stops half-way, and comes back. They take turns.
      rig.mutPackets.forEach((p, i) => {
        const on = u > 0.5;
        p.visible = on;
        if (!on) return;
        const phase = ((t * 0.6 + i * 0.5) % 1);
        const k = Math.sin(Math.PI * phase); // 0 -> 1 -> 0
        const fromX = i === 0 ? PROFILE[0] + 0.4 : MANAGER[0] - 0.4;
        p.position.set(lerp(fromX, HALF, 0.5 * k), ARROW_Y[i], 0.08);
        p.rotation.y = t * 4;
      });

      // The empty slots breathe a little: they are waiting, and nothing arrives.
      rig.mutSlots.forEach((s, i) => {
        const wait = u > 0.5 ? 1 + 0.06 * Math.sin(t * 3 + i * Math.PI) : 1;
        s.scale.setScalar(Math.max(0.001, pop((u - 0.2 - i * 0.05) / 0.06)) * wait);
      });
    },
  },
};
