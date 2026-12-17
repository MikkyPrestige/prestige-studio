import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP11: the owner picks guardians and a threshold. Five guardians stand in a row; under them a meter has five
// cells and a threshold marker. Three guardians agree, so the first three cells fill; the other two stay dark.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const COUNT = 5;
const NEED = 3;
const X = (i) => (i - (COUNT - 1) / 2) * 0.62;
const GUARD_Y = 1.65;
const METER_Y = 0.8;

function buildGuardianThreshold(rig) {
  rig.thresholdGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // A guardian: a pedestal with a head. The head lights when that guardian agrees.
  const pedGeo = new THREE.BoxGeometry(0.44, 0.3, 0.14);
  const headGeo = new THREE.OctahedronGeometry(0.17, 0);
  rig.gtGuardians = Array.from({ length: COUNT }, (_, i) => {
    const g = new THREE.Group();
    const ped = new THREE.Mesh(pedGeo, rig.obsidianMat);
    ped.add(rig.bodyEdges(pedGeo));
    ped.position.y = -0.18;
    const head = new THREE.Mesh(headGeo, rig.obsidianMat);
    head.add(rig.bodyEdges(headGeo));
    head.position.y = 0.14;
    g.add(ped, head);
    g.position.set(X(i), GUARD_Y, 0);
    g.userData.head = head;
    return g;
  });

  // The meter: five cells.
  const cellGeo = new THREE.BoxGeometry(0.48, 0.3, 0.08);
  rig.gtCells = Array.from({ length: COUNT }, (_, i) => {
    const cell = new THREE.Mesh(cellGeo, rig.obsidianMat);
    cell.add(rig.bodyEdges(cellGeo));
    cell.position.set(X(i), METER_Y, 0);
    const fill = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.06), glow);
    fill.position.z = 0.06;
    cell.add(fill);
    cell.userData.fill = fill;
    return cell;
  });

  // The threshold marker: a bar above the meter that slides to the gap after the third cell.
  rig.gtMarker = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.08), lit);
  const flag = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lit);
  flag.position.y = 0.4;
  rig.gtMarker.add(bar, flag);
  rig.gtMarkerHome = (X(NEED - 1) + X(NEED)) / 2;
  rig.gtMarker.position.set(rig.gtMarkerHome, METER_Y, 0.1);

  rig.thresholdGroup.add(...rig.gtGuardians, ...rig.gtCells, rig.gtMarker);

  const mainBadge = rig._registerBadge("GUARDIANS", "primary");
  mainBadge.sprite.position.set(0, -0.0, 0.4);
  const metBadge = rig._registerBadge("THRESHOLD, E.G. 3 OF 5", "secondary");
  metBadge.sprite.position.set(0, -0.65, 0.3);
  rig.thresholdGroup.add(mainBadge.sprite, metBadge.sprite);
  rig.thresholdBadges = [
    { badge: mainBadge, defaultText: "GUARDIANS" },
    { badge: metBadge, defaultText: "THRESHOLD, E.G. 3 OF 5" },
  ];
}

export const parts = [
  { name: "GuardianThreshold", group: "thresholdGroup", build: buildGuardianThreshold },
];

export const entries = {
  GUARDIAN_THRESHOLD: {
    category: "lukso",
    summary: "Five guardians stand over a five-cell meter. A threshold marker settles after the third cell; three guardians light up and fill the first three cells.",
    params: [
      `${BADGE_NOTE}. label: "GUARDIANS"; labels: "THRESHOLD, E.G. 3 OF 5"`,
    ],
    update(rig, { u, t, params }) {
      rig.thresholdGroup.visible = true;
      rig._applyBadgeOverrides(rig.thresholdBadges, params);

      rig.gtGuardians.forEach((g, i) => {
        g.scale.setScalar(pop((u - 0.04 - i * 0.07) / 0.1));
        const agrees = i < NEED && u > 0.68 + i * 0.07;
        g.userData.head.material = agrees ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        g.userData.head.rotation.y = t * (agrees ? 1.6 : 0.4);
      });
      rig.gtCells.forEach((c, i) => {
        c.scale.setScalar(pop((u - 0.36 - i * 0.04) / 0.08));
        const filled = i < NEED && u > 0.7 + i * 0.07;
        c.userData.fill.visible = filled;
      });
      // The marker comes in from the far side of the meter and settles between cell 3 and cell 4.
      const slide = easeInOutCubic((u - 0.5) / 0.16);
      rig.gtMarker.scale.setScalar(pop((u - 0.48) / 0.05));
      rig.gtMarker.position.x = THREE.MathUtils.lerp(X(COUNT - 1) + 0.6, rig.gtMarkerHome, slide);
    },
  },
};
