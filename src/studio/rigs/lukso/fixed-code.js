import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A deployed contract's code is fixed. A sealed block carries three filled function slots and one empty one. A new
// call (the packet from the right) goes for the empty slot and bounces off the seal, twice; the slot stays empty.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const BLOCK = [-0.3, 1.55];
const START_X = 1.4;
const REACH = 0.85; // how far in the packet gets before the seal turns it back
const BOUNCES = [[0.4, 0.6], [0.65, 0.85]];

function buildFixedCode(rig) {
  rig.fixedCodeGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(1.1, 1.0, 0.3);
  rig.fxBlock = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.fxBlock.add(rig.bodyEdges(blockGeo));
  rig.fxBlock.position.set(BLOCK[0], BLOCK[1], 0);

  // Four slots in a 2 x 2 grid: three are filled, the last is an empty outline.
  const slotGeo = new THREE.BoxGeometry(0.34, 0.3, 0.06);
  const spots = [[-0.25, 0.22], [0.25, 0.22], [-0.25, -0.2], [0.25, -0.2]];
  rig.fxSlots = spots.map(([x, y], i) => {
    const s = new THREE.Mesh(slotGeo, i < 3 ? glow : rig.obsidianMat);
    if (i === 3) s.add(rig.bodyEdges(slotGeo));
    s.position.set(BLOCK[0] + x, BLOCK[1] + y, 0.18);
    return s;
  });

  // The seal: a lit frame round the whole block.
  rig.fxSeal = new THREE.Group();
  const bar = (w, h, x, y) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), lit);
    b.position.set(x, y, 0);
    return b;
  };
  rig.fxSeal.add(bar(1.3, 0.04, 0, 0.58), bar(1.3, 0.04, 0, -0.58), bar(0.04, 1.2, -0.65, 0), bar(0.04, 1.2, 0.65, 0));
  rig.fxSeal.position.set(BLOCK[0], BLOCK[1], 0.2);

  // The new call and the cross that shows it was turned away.
  rig.fxCall = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lit);
  rig.fxCross = new THREE.Group();
  [Math.PI / 4, -Math.PI / 4].forEach((a) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), lit);
    c.rotation.z = a;
    rig.fxCross.add(c);
  });
  rig.fxCross.position.set(BLOCK[0] + 0.78, BLOCK[1] - 0.2, 0.22);

  rig.fixedCodeGroup.add(rig.fxBlock, ...rig.fxSlots, rig.fxSeal, rig.fxCall, rig.fxCross);

  const mainBadge = rig._registerBadge("FIXED CODE", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("NO NEW FUNCTIONS", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.fixedCodeGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.fixedCodeBadges = [
    { badge: mainBadge, defaultText: "FIXED CODE" },
    { badge: subBadge, defaultText: "NO NEW FUNCTIONS" },
  ];
}

export const parts = [
  { name: "FixedCode", group: "fixedCodeGroup", build: buildFixedCode },
];

export const entries = {
  FIXED_CODE: {
    category: "lukso",
    summary: "A sealed block with three filled function slots and one empty one. A new call goes for the empty slot and bounces off the seal twice, with a cross each time; the slot stays empty.",
    params: [
      `${BADGE_NOTE}. label: "FIXED CODE"; labels: "NO NEW FUNCTIONS"`,
    ],
    update(rig, { u, t, params }) {
      rig.fixedCodeGroup.visible = true;
      rig._applyBadgeOverrides(rig.fixedCodeBadges, params);

      rig.fxBlock.scale.setScalar(pop((u - 0.04) / 0.12));
      rig.fxSlots.forEach((s, i) => s.scale.setScalar(pop((u - 0.12 - i * 0.04) / 0.06)));

      let k = -1;
      for (const [a, b] of BOUNCES) if (u >= a && u < b) k = (u - a) / (b - a);
      rig.fxCall.visible = k >= 0;
      rig.fxCross.visible = k > 0.35 && k < 0.7;
      if (k >= 0) {
        rig.fxCall.position.set(START_X - REACH * Math.sin(Math.PI * k), BLOCK[1] - 0.2, 0.22);
        rig.fxCall.rotation.y = t * 4;
      }
      // The seal gives a little as the call hits it.
      const hit = k > 0.35 && k < 0.7 ? Math.sin(Math.PI * (k - 0.35) / 0.35) : 0;
      rig.fxSeal.scale.setScalar(Math.max(0.001, easeInOutCubic(clamp01((u - 0.26) / 0.1))) * (1 + 0.04 * hit));
    },
  },
};
