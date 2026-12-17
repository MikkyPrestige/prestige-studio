import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Lose a key and the profile does not go with it: a profile core with four controller keys around it.
// One key flickers, goes dark and drifts away; the core keeps its steady light.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const CX = 0;
const CY = 1.05;
const R = 0.95;
const ANGLES = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
const LOST = 0; // the key that is lost
const LOSS_AT = 0.5;

// Each part carries an outline, so the lost key is still seen going dark and leaving. Only the parts change material.
function makeKey(rig, mat) {
  const g = new THREE.Group();
  const specs = [
    [new THREE.TorusGeometry(0.1, 0.03, 6, 14), [-0.13, 0, 0]],
    [new THREE.BoxGeometry(0.26, 0.045, 0.045), [0.06, 0, 0]],
    [new THREE.BoxGeometry(0.045, 0.09, 0.045), [0.16, -0.06, 0]],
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

function buildProfileSurvives(rig) {
  rig.survivesGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);

  const coreGeo = new THREE.IcosahedronGeometry(0.4, 0);
  rig.psCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.psCore.add(rig.bodyEdges(coreGeo));
  rig.psCore.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), lit));
  rig.psCore.position.set(CX, CY, 0);
  rig.psHalo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.012, 6, 40), rig.tintMat(SURFACE_GLOW));
  rig.psHalo.position.set(CX, CY, 0);

  rig.psKeys = ANGLES.map((a) => {
    const key = makeKey(rig, lit);
    key.userData.angle = a;
    return key;
  });
  const spokeLen = R - 0.45 - 0.2;
  rig.psSpokes = ANGLES.map((a) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(spokeLen, 0.03, 0.03), lit);
    s.userData.angle = a;
    s.userData.len = spokeLen;
    return s;
  });

  rig.survivesGroup.add(rig.psCore, rig.psHalo, ...rig.psKeys, ...rig.psSpokes);

  const mainBadge = rig._registerBadge("ONE KEY LOST", "primary");
  mainBadge.sprite.position.set(0, -0.35, 0.4);
  const stayBadge = rig._registerBadge("PROFILE STAYS", "secondary");
  stayBadge.sprite.position.set(0, -0.95, 0.3);
  rig.survivesGroup.add(mainBadge.sprite, stayBadge.sprite);
  rig.survivesBadges = [
    { badge: mainBadge, defaultText: "ONE KEY LOST" },
    { badge: stayBadge, defaultText: "PROFILE STAYS" },
  ];
}

export const parts = [
  { name: "ProfileSurvives", group: "survivesGroup", build: buildProfileSurvives },
];

export const entries = {
  PROFILE_SURVIVES: {
    category: "lukso",
    summary: "A profile core ringed by four controller keys. One key flickers, goes dark and drifts away; the core and the other keys stay lit.",
    params: [
      `${BADGE_NOTE}. label: "ONE KEY LOST"; labels: "PROFILE STAYS"`,
    ],
    update(rig, { u, t, params }) {
      rig.survivesGroup.visible = true;
      rig._applyBadgeOverrides(rig.survivesBadges, params);

      rig.psCore.scale.setScalar(pop(u / 0.15) * (1 + 0.04 * Math.sin(t * 2)));
      rig.psCore.rotation.y = t * 0.5;

      const lost = clamp01((u - LOSS_AT) / 0.1); // 0 before the loss, 1 once the key is dark
      const gone = clamp01((u - LOSS_AT - 0.1) / 0.25); // then it drifts away
      rig.psKeys.forEach((key, i) => {
        const a = key.userData.angle;
        const appear = pop((u - 0.15 - i * 0.06) / 0.1);
        const isLost = i === LOST;
        const flicker = isLost && u > LOSS_AT - 0.08 && u < LOSS_AT + 0.1 ? Math.floor(t * 14) % 2 === 0 : true;
        const dark = isLost && lost >= 1;
        const out = isLost ? easeInOutCubic(gone) : 0;
        const r = R + 0.9 * out;
        key.position.set(CX + Math.cos(a) * r, CY + Math.sin(a) * r - 0.5 * out * out, 0.1);
        key.rotation.z = a + Math.PI + out * 1.5; // the tooth points at the core
        key.scale.setScalar(isLost ? Math.max(0.001, appear * (1 - out)) : appear);
        key.visible = flicker;
        key.userData.parts.forEach((o) => { o.material = dark ? rig.obsidianMat : o.userData.baseMat; });
      });
      rig.psSpokes.forEach((s, i) => {
        const a = s.userData.angle;
        const appear = pop((u - 0.2 - i * 0.06) / 0.1);
        const cutoff = i === LOST ? Math.max(0.001, 1 - lost) : 1;
        s.scale.x = Math.max(0.001, appear * cutoff);
        const mid = 0.45 + 0.2 + s.userData.len / 2;
        s.position.set(CX + Math.cos(a) * mid, CY + Math.sin(a) * mid, 0.02);
        s.rotation.z = a;
      });

      // Once the key is gone, a halo confirms the profile is still whole.
      rig.psHalo.scale.setScalar(pop((u - LOSS_AT - 0.2) / 0.15));
    },
  },
};
