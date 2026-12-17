import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Your seal stays steady while a tank on the relayer's side drains: they pay the gas, you keep control.
const TANK_BOTTOM = -1.2;
const TANK_FILL_H = 1.3;

function buildGasSponsor(rig) {
  rig.gasSponsorGroup.visible = false;

  const sealGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10);
  rig.gsSeal = new THREE.Mesh(sealGeo, rig.obsidianMat);
  rig.gsSeal.add(rig.bodyEdges(sealGeo));
  rig.gsSeal.rotation.x = Math.PI / 2.4;
  rig.gsSeal.position.set(0, 1.3, 0);
  const sealCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), rig.tintMat(SURFACE_GLOW));
  rig.gsSeal.add(sealCore);
  rig.gasSponsorGroup.add(rig.gsSeal);

  // The tank is drawn as an outline only, so the liquid inside shows.
  const tankGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.5, 8);
  const tank = new THREE.Group();
  tank.add(rig.bodyEdges(tankGeo));
  tank.position.set(0, TANK_BOTTOM + 0.75, 0);
  rig.gasSponsorGroup.add(tank);

  rig.gsFill = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, TANK_FILL_H, 8), rig.tintMat(SURFACE_GLOW));
  rig.gasSponsorGroup.add(rig.gsFill);

  // Signature packets travelling from your seal to the relayer's tank.
  rig.gsPackets = [0, 1, 2].map(() => {
    const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), rig.tintMat(SOLID_LIT));
    rig.gasSponsorGroup.add(p);
    return p;
  });

  const mainBadge = rig._registerBadge("RELAYER PAYS GAS", "primary");
  mainBadge.sprite.position.set(0, 0.55, 0.55);
  const sealBadge = rig._registerBadge("YOU KEEP CONTROL", "secondary");
  sealBadge.sprite.position.set(0, 1.95, 0.3);
  rig.gasSponsorGroup.add(mainBadge.sprite, sealBadge.sprite);
  rig.gasSponsorBadges = [
    { badge: mainBadge, defaultText: "RELAYER PAYS GAS" },
    { badge: sealBadge, defaultText: "YOU KEEP CONTROL" },
  ];
}

export const parts = [
  { name: "GasSponsor", group: "gasSponsorGroup", build: buildGasSponsor },
];

export const entries = {
  GAS_SPONSOR: {
    category: "lukso",
    summary: "Signature packets flow from your steady seal into a relayer's tank, which drains as it pays the gas.",
    params: [
      `${BADGE_NOTE}. label: "RELAYER PAYS GAS"; labels: "YOU KEEP CONTROL"`,
    ],
    update(rig, { u, t, params }) {
      rig.gasSponsorGroup.visible = true;
      rig._applyBadgeOverrides(rig.gasSponsorBadges, params);

      rig.gsSeal.rotation.z = t * 0.8; // steady: it does not change while the tank drains

      const level = 1 - 0.78 * easeInOutCubic(u);
      rig.gsFill.scale.y = level;
      rig.gsFill.position.set(0, TANK_BOTTOM + 0.1 + (TANK_FILL_H * level) / 2, 0);

      rig.gsPackets.forEach((p, i) => {
        const f = (t * 0.8 + i / 3) % 1;
        p.position.set(0, THREE.MathUtils.lerp(0.95, 0.15, f), 0.2);
        p.scale.setScalar(Math.sin(Math.PI * f) + 0.001);
        p.rotation.y = t * 3 + i;
      });
    },
  },
};
