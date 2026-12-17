import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A sponsor's cover runs down cell by cell. When it is empty the send is blocked:
// gasless only works while someone covers the gas.
const CELLS = 6;

function buildGasAllowance(rig) {
  rig.gasAllowanceGroup.visible = false;

  const cellGeo = new THREE.BoxGeometry(0.95, 0.2, 0.2);
  rig.gaCells = [];
  for (let i = 0; i < CELLS; i++) {
    const cell = new THREE.Mesh(cellGeo, rig.obsidianMat);
    cell.add(rig.bodyEdges(cellGeo));
    cell.position.set(0, 1.45 - i * 0.27, 0);
    rig.gasAllowanceGroup.add(cell);
    rig.gaCells.push(cell);
  }

  const sendGeo = new THREE.OctahedronGeometry(0.33, 0);
  rig.gaSend = new THREE.Mesh(sendGeo, rig.obsidianMat);
  rig.gaSend.add(rig.bodyEdges(sendGeo));
  rig.gaSend.position.set(0, -0.55, 0);
  rig.gasAllowanceGroup.add(rig.gaSend);

  // Appears when the cover is gone.
  rig.gaBlock = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.07, 0.07), rig.tintMat(SOLID_LIT));
  rig.gaBlock.position.set(0, -0.17, 0.1);
  rig.gasAllowanceGroup.add(rig.gaBlock);

  const mainBadge = rig._registerBadge("SPONSOR COVERS GAS", "primary");
  mainBadge.sprite.position.set(0, 2.05, 0.3);
  const noteBadge = rig._registerBadge("NO COVER, NO SEND", "secondary");
  noteBadge.sprite.position.set(0, -1.15, 0.5);
  rig.gasAllowanceGroup.add(mainBadge.sprite, noteBadge.sprite);
  rig.gasAllowanceBadges = [
    { badge: mainBadge, defaultText: "SPONSOR COVERS GAS" },
    { badge: noteBadge, defaultText: "NO COVER, NO SEND" },
  ];
}

export const parts = [
  { name: "GasAllowance", group: "gasAllowanceGroup", build: buildGasAllowance },
];

export const entries = {
  GAS_ALLOWANCE: {
    category: "lukso",
    summary: "A stack of cells, the sponsor's cover, runs down one by one; when it is empty the send is blocked.",
    params: [
      `${BADGE_NOTE}. label: "SPONSOR COVERS GAS"; labels: "NO COVER, NO SEND"`,
    ],
    update(rig, { u, params }) {
      rig.gasAllowanceGroup.visible = true;
      rig._applyBadgeOverrides(rig.gasAllowanceBadges, params);

      const lit = Math.ceil(CELLS * (1 - easeInOutCubic((u - 0.15) / 0.7)) - 1e-6);
      const lit0 = Math.max(0, Math.min(CELLS, lit));
      // the bottom cells go dark first
      rig.gaCells.forEach((cell, i) => {
        cell.material = i < lit0 ? rig.tintMat(SURFACE_GLOW) : rig.obsidianMat;
      });
      const empty = lit0 === 0;
      rig.gaBlock.visible = empty;
      rig.gaSend.rotation.y = 5 * Math.min(u, 0.85);
      rig.gaSend.rotation.x = 0.4;
      rig.gaSend.scale.setScalar(empty ? 0.75 : 1);
    },
  },
};
