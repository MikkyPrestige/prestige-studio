import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// The recovery lands: the old controller key slides out of its slot on the profile and goes dark, and the new key
// slides in from the other side.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const SLOT = [0, 1.0];
const OUT_X = -1.35;
const WAIT_X = 1.55;

// Each part carries an outline, so a key that has gone dark is still seen leaving. Only the parts change material.
function makeKey(rig, mat) {
  const g = new THREE.Group();
  const specs = [
    [new THREE.TorusGeometry(0.17, 0.045, 6, 18), [-0.2, 0, 0]],
    [new THREE.BoxGeometry(0.46, 0.07, 0.07), [0.1, 0, 0]],
    [new THREE.BoxGeometry(0.07, 0.14, 0.07), [0.28, -0.1, 0]],
  ];
  g.userData.parts = specs.map(([geo, pos]) => {
    const m = new THREE.Mesh(geo, mat);
    m.add(rig.bodyEdges(geo));
    m.position.set(...pos);
    m.userData.baseMat = mat;
    g.add(m);
    return m;
  });
  return g;
}

function buildKeySwap(rig) {
  rig.keySwapGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The profile above, joined to its key slot by a short link.
  const coreGeo = new THREE.IcosahedronGeometry(0.3, 0);
  rig.ksCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.ksCore.add(rig.bodyEdges(coreGeo));
  rig.ksCore.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), lit));
  rig.ksCore.position.set(0, 1.95, 0);
  rig.ksLink = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.38, 0.035), lit);
  rig.ksLink.position.set(0, 1.5, 0);

  const slotGeo = new THREE.BoxGeometry(1.25, 0.6, 0.1);
  rig.ksSlot = new THREE.Mesh(slotGeo, rig.obsidianMat);
  rig.ksSlot.add(rig.bodyEdges(slotGeo));
  rig.ksSlot.position.set(SLOT[0], SLOT[1], -0.05);
  // Two pips on the slot: lit when a valid key is seated.
  rig.ksPips = [-0.5, 0.5].map((x) => {
    const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), glow);
    p.position.set(x, 0.22, 0.08);
    rig.ksSlot.add(p);
    return p;
  });

  rig.ksOld = makeKey(rig, lit);
  rig.ksNew = makeKey(rig, lit);
  rig.keySwapGroup.add(rig.ksCore, rig.ksLink, rig.ksSlot, rig.ksOld, rig.ksNew);

  const outBadge = rig._registerBadge("OLD KEY OUT", "primary");
  outBadge.sprite.position.set(0, -0.15, 0.4);
  const inBadge = rig._registerBadge("NEW KEY IN", "secondary");
  inBadge.sprite.position.set(0, -0.75, 0.3);
  rig.keySwapGroup.add(outBadge.sprite, inBadge.sprite);
  rig.keySwapBadges = [
    { badge: outBadge, defaultText: "OLD KEY OUT" },
    { badge: inBadge, defaultText: "NEW KEY IN" },
  ];
}

export const parts = [
  { name: "KeySwap", group: "keySwapGroup", build: buildKeySwap },
];

export const entries = {
  KEY_SWAP: {
    category: "lukso",
    summary: "The old controller key slides out of its slot and goes dark; the new key slides in from the other side and the slot's pips light.",
    params: [
      `${BADGE_NOTE}. label: "OLD KEY OUT"; labels: "NEW KEY IN"`,
    ],
    update(rig, { u, t, params }) {
      rig.keySwapGroup.visible = true;
      rig._applyBadgeOverrides(rig.keySwapBadges, params);

      const appear = pop(u / 0.15);
      rig.ksCore.scale.setScalar(appear);
      rig.ksCore.rotation.y = t * 0.5;
      rig.ksLink.scale.y = appear;
      rig.ksSlot.scale.setScalar(pop((u - 0.05) / 0.12));

      // 0.15 to 0.3 the old key is seated; 0.3 to 0.55 it slides out and goes dark; 0.5 to 0.8 the new key slides in.
      const out = easeInOutCubic((u - 0.3) / 0.25);
      rig.ksOld.position.set(THREE.MathUtils.lerp(SLOT[0], OUT_X, out), SLOT[1], 0.12);
      rig.ksOld.scale.setScalar(pop((u - 0.15) / 0.1) * (1 - 0.35 * out));
      const oldDark = out > 0.4;
      rig.ksOld.userData.parts.forEach((o) => { o.material = oldDark ? rig.obsidianMat : o.userData.baseMat; });

      const inn = easeInOutCubic((u - 0.5) / 0.3);
      rig.ksNew.position.set(THREE.MathUtils.lerp(WAIT_X, SLOT[0], inn), SLOT[1], 0.12);
      rig.ksNew.scale.setScalar(pop((u - 0.45) / 0.08));
      rig.ksNew.visible = u > 0.45;

      // The pips mean "a valid key is seated": lit with the old key, dark while the slot is empty, lit again with the new one.
      const seatedOld = u > 0.2 && u < 0.34;
      const seatedNew = u > 0.8;
      rig.ksPips.forEach((p) => { p.visible = seatedOld || seatedNew; });
    },
  },
};
