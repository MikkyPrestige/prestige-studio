import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Changing the Grid needs the SETDATA permission. A key that has it gets through the gate and rewrites a tile;
// a key without it is turned back. An eye reads the grid freely, outside the gate.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const GATE_X = -0.45;
const KEY_A_Y = 1.45;
const KEY_B_Y = 0.55;
const TILE_POS = [[0.55, 1.4], [1.35, 1.4], [0.55, 0.6], [1.35, 0.6]];

function makeKey(rig, mat) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 18), mat);
  ring.position.x = -0.18;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.06), mat);
  shaft.position.x = 0.14;
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), mat);
  tooth.position.set(0.28, -0.08, 0);
  g.add(ring, shaft, tooth);
  return g;
}

function buildSetdataGate(rig) {
  rig.setdataGroup.visible = false;

  // The gate: a tall frame with one door per key lane. Only the top door ever lifts.
  const frameGeo = new THREE.BoxGeometry(0.14, 2.0, 0.14);
  rig.sdFrame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  rig.sdFrame.add(rig.bodyEdges(frameGeo));
  rig.sdFrame.position.set(GATE_X, 1.0, -0.1);
  const doorGeo = new THREE.BoxGeometry(0.1, 0.8, 0.12);
  rig.sdDoorA = new THREE.Mesh(doorGeo, rig.tintMat(SURFACE_GLOW));
  rig.sdDoorB = new THREE.Mesh(doorGeo, rig.tintMat(SURFACE_GLOW));
  rig.sdDoorA.position.set(GATE_X, KEY_A_Y, 0.02);
  rig.sdDoorB.position.set(GATE_X, KEY_B_Y, 0.02);

  // The two keys: A carries the permission token, B does not.
  rig.sdKeyA = makeKey(rig, rig.tintMat(SOLID_LIT));
  rig.sdToken = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), rig.tintMat(SOLID_LIT));
  rig.sdToken.position.set(0, 0.28, 0);
  rig.sdKeyA.add(rig.sdToken);
  rig.sdKeyB = makeKey(rig, rig.obsidianMat);
  [...rig.sdKeyB.children].forEach((o) => o.add(rig.bodyEdges(o.geometry))); // collect first: the edges are meshes too

  // The grid on the far side of the gate: four small tiles.
  const tileGeo = new THREE.BoxGeometry(0.7, 0.6, 0.06);
  rig.sdTiles = TILE_POS.map(([x, y]) => {
    const tile = new THREE.Mesh(tileGeo, rig.obsidianMat);
    tile.add(rig.bodyEdges(tileGeo));
    tile.position.set(x, y, 0);
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), rig.tintMat(SOLID_LIT));
    mark.position.z = 0.07;
    tile.add(mark);
    tile.userData.mark = mark;
    rig.setdataGroup.add(tile);
    return tile;
  });

  // The eye: an outline with a pupil that looks across the grid.
  rig.sdEye = new THREE.Group();
  const lid = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 28), rig.tintMat(SOLID_LIT));
  lid.scale.set(1, 0.5, 1);
  rig.sdPupil = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), rig.tintMat(SURFACE_GLOW));
  rig.sdEye.add(lid, rig.sdPupil);
  rig.sdEye.position.set(0.95, 2.0, 0.1);

  rig.setdataGroup.add(rig.sdFrame, rig.sdDoorA, rig.sdDoorB, rig.sdKeyA, rig.sdKeyB, rig.sdEye);

  const mainBadge = rig._registerBadge("SETDATA PERMISSION", "primary");
  mainBadge.sprite.position.set(0, -0.45, 0.4);
  const readBadge = rig._registerBadge("ANYONE CAN READ", "secondary");
  readBadge.sprite.position.set(0, -1.05, 0.3);
  rig.setdataGroup.add(mainBadge.sprite, readBadge.sprite);
  rig.setdataBadges = [
    { badge: mainBadge, defaultText: "SETDATA PERMISSION" },
    { badge: readBadge, defaultText: "ANYONE CAN READ" },
  ];
}

export const parts = [
  { name: "SetdataGate", group: "setdataGroup", build: buildSetdataGate },
];

export const entries = {
  SETDATA_GATE: {
    category: "lukso",
    summary: "A key carrying the SETDATA token passes a gate and rewrites a tile; a key without it is turned back; an eye reads the grid freely.",
    params: [
      `${BADGE_NOTE}. label: "SETDATA PERMISSION"; labels: "ANYONE CAN READ"`,
    ],
    update(rig, { u, t, params }) {
      rig.setdataGroup.visible = true;
      rig._applyBadgeOverrides(rig.setdataBadges, params);

      // Key A walks to the gate, the door lifts, it passes and the first tile is rewritten.
      const toGate = easeInOutCubic(u / 0.25);
      const through = easeInOutCubic((u - 0.35) / 0.2);
      const ax = u < 0.35 ? THREE.MathUtils.lerp(-1.75, GATE_X - 0.35, toGate) : THREE.MathUtils.lerp(GATE_X - 0.35, -0.1, through);
      rig.sdKeyA.position.set(ax, KEY_A_Y, 0.15);
      rig.sdKeyA.rotation.z = Math.sin(t * 2) * 0.05;
      const lift = easeInOutCubic((u - 0.25) / 0.1) - easeInOutCubic((u - 0.55) / 0.1);
      rig.sdDoorA.position.y = KEY_A_Y + 0.9 * lift;
      rig.sdDoorA.visible = lift < 0.95;

      const rewrite = clamp01((u - 0.55) / 0.12);
      const flash = Math.sin(Math.PI * rewrite);
      rig.sdTiles[0].userData.mark.scale.setScalar(1 + 0.8 * flash);
      rig.sdTiles[0].userData.mark.rotation.y = rewrite * Math.PI * 2;
      rig.sdTiles[0].scale.setScalar(1 + 0.08 * flash);

      // Key B arrives later, reaches the closed gate and is turned back.
      const bIn = easeInOutCubic((u - 0.6) / 0.2);
      const bBack = easeInOutCubic((u - 0.82) / 0.16);
      const bx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-1.75, GATE_X - 0.35, bIn), -1.75, bBack);
      rig.sdKeyB.position.set(bx, KEY_B_Y, 0.15);
      rig.sdKeyB.rotation.z = Math.sin(t * 2.5) * 0.05 + (bBack > 0 && bBack < 1 ? 0.25 * Math.sin(Math.PI * bBack) : 0);

      // The eye reads the grid the whole time, from outside the gate.
      rig.sdPupil.position.set(0.14 * Math.sin(t * 1.3), -0.02 + 0.03 * Math.cos(t * 1.3), 0.05);
    },
  },
};
