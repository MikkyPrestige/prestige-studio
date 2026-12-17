import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP17 trust: the profile's code never changes (a sealed core with a lit ring), but extensions hang off it, and each
// one acts as the profile. A ring of four extension modules links to the core; each then puts on a small copy of the
// core's shape (it acts as the profile). Finally one of them is flagged and pulses: you only add ones you trust.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const CORE = [0, 1.6];
const MODS = [[-1.0, 1.6], [0, 2.25], [1.0, 1.6], [0, 0.98]];
const FLAGGED = 2;

function buildExtensionTrust(rig) {
  rig.extensionTrustGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const coreGeo = new THREE.BoxGeometry(0.62, 0.62, 0.2);
  rig.etCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.etCore.add(rig.bodyEdges(coreGeo));
  rig.etCore.position.set(CORE[0], CORE[1], 0);
  rig.etSeal = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.015, 8, 36), lit);
  rig.etSeal.position.set(CORE[0], CORE[1], 0.02);

  // Links: a pivot at the core, rotated toward each module; the bar inside grows out.
  rig.etLinks = MODS.map(([x, y]) => {
    const dx = x - CORE[0];
    const dy = y - CORE[1];
    const full = Math.hypot(dx, dy);
    const from = 0.4;
    const len = full - from - 0.2;
    const pivot = new THREE.Group();
    pivot.position.set(CORE[0] + (dx / full) * from, CORE[1] + (dy / full) * from, -0.05);
    pivot.rotation.z = Math.atan2(dy, dx);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.03), glow);
    bar.position.x = len / 2;
    pivot.add(bar);
    return pivot;
  });

  const modGeo = new THREE.OctahedronGeometry(0.2, 0);
  rig.etMods = MODS.map(([x, y]) => {
    const m = new THREE.Mesh(modGeo, rig.obsidianMat);
    m.add(rig.bodyEdges(modGeo));
    m.position.set(x, y, 0);
    return m;
  });

  // The mask each module puts on: a small copy of the core's shape, in front of it.
  const maskGeo = new THREE.BoxGeometry(0.16, 0.16, 0.05);
  rig.etMasks = MODS.map(([x, y]) => {
    const k = new THREE.Mesh(maskGeo, glow);
    k.position.set(x, y, 0.2);
    return k;
  });

  // The flag on one module: a small triangle above it.
  rig.etFlag = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 3), lit);
  rig.etFlag.position.set(MODS[FLAGGED][0], MODS[FLAGGED][1] + 0.34, 0.1);

  rig.extensionTrustGroup.add(rig.etCore, rig.etSeal, ...rig.etLinks, ...rig.etMods, ...rig.etMasks, rig.etFlag);

  const mainBadge = rig._registerBadge("CODE NEVER CHANGES", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("TRUST EACH EXTENSION", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.extensionTrustGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.extensionTrustBadges = [
    { badge: mainBadge, defaultText: "CODE NEVER CHANGES" },
    { badge: subBadge, defaultText: "TRUST EACH EXTENSION" },
  ];
}

export const parts = [
  { name: "ExtensionTrust", group: "extensionTrustGroup", build: buildExtensionTrust },
];

export const entries = {
  EXTENSION_TRUST: {
    category: "lukso",
    summary: "A sealed core with a lit ring (the code never changes) and four extension modules linked around it. Each puts on a small copy of the core's shape (it acts as the profile); then one is flagged with a triangle and pulses.",
    params: [
      `${BADGE_NOTE}. label: "CODE NEVER CHANGES"; labels: "TRUST EACH EXTENSION"`,
    ],
    update(rig, { u, t, params }) {
      rig.extensionTrustGroup.visible = true;
      rig._applyBadgeOverrides(rig.extensionTrustBadges, params);

      rig.etCore.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.etSeal.scale.setScalar(pop((u - 0.14) / 0.1));
      rig.etSeal.rotation.z = 0;

      rig.etMods.forEach((m, i) => {
        const a = 0.24 + i * 0.07;
        rig.etLinks[i].scale.x = pop((u - a) / 0.08);
        m.scale.setScalar(pop((u - a - 0.05) / 0.07));
        m.rotation.y = t * 0.5;
        rig.etMasks[i].scale.setScalar(pop((u - 0.6 - i * 0.04) / 0.06));
      });

      // The flagged one only pulses once every module is wearing its mask.
      const flagged = u > 0.8;
      rig.etFlag.scale.setScalar(flagged ? 1 + 0.2 * Math.sin(t * 6) : 0.001);
      const pulse = flagged ? 1 + 0.12 * Math.sin(t * 6) : 1;
      rig.etMods[FLAGGED].scale.setScalar(Math.max(0.001, pop((u - 0.24 - FLAGGED * 0.07 - 0.05) / 0.07)) * pulse);
    },
  },
};
