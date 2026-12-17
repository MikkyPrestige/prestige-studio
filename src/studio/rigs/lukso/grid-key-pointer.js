import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP28 storage: one key on the profile holds a tag (hash + link) that points to the JSON file with the layout.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const KEY_X = -1.2;
const TAG_X = 0;
const FILE_X = 1.2;
const Y = 1.55;
const KEY_SCALE = 0.75; // the key is drawn about 0.9 long; this keeps it clear of the frame edge
const KEY_REACH = 0.4; // from the key's centre to the end of its teeth, after scaling

function buildGridKeyPointer(rig) {
  rig.gridKeyGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The key: a ring with a shaft and two teeth.
  rig.gkKey = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 20), lit);
  ring.position.set(-0.22, 0, 0);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), lit);
  shaft.position.set(0.22, 0, 0);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), lit);
  t1.position.set(0.38, -0.12, 0);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.08), lit);
  t2.position.set(0.25, -0.1, 0);
  rig.gkKey.add(ring, shaft, t1, t2);
  rig.gkKey.position.set(KEY_X, Y, 0);
  rig.gkKey.scale.setScalar(KEY_SCALE);

  // The tag: a short bar for the hash and a longer one for the link.
  const tagGeo = new THREE.BoxGeometry(0.9, 0.62, 0.08);
  rig.gkTag = new THREE.Mesh(tagGeo, rig.obsidianMat);
  rig.gkTag.add(rig.bodyEdges(tagGeo));
  const hash = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.06), glow);
  hash.position.set(-0.17, 0.13, 0.07);
  const link = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.06), glow);
  link.position.set(0, -0.08, 0.07);
  rig.gkTag.add(hash, link);
  rig.gkTag.position.set(TAG_X, Y, 0);

  // The file: a document with three lines.
  const fileGeo = new THREE.BoxGeometry(0.75, 0.95, 0.08);
  rig.gkFile = new THREE.Mesh(fileGeo, rig.obsidianMat);
  rig.gkFile.add(rig.bodyEdges(fileGeo));
  [0.25, 0.05, -0.15].forEach((y, i) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.5 - i * 0.08, 0.08, 0.06), glow);
    l.position.set(-0.04 * i, y, 0.07);
    rig.gkFile.add(l);
  });
  rig.gkFile.position.set(FILE_X, Y, 0);

  // Two pointers, drawn from left to right, and a packet that keeps travelling along them.
  const run = TAG_X - 0.45 - (KEY_X + KEY_REACH);
  rig.gkRun = run;
  rig.gkArrow1 = new THREE.Mesh(new THREE.BoxGeometry(run, 0.06, 0.06), lit);
  rig.gkArrow2 = new THREE.Mesh(new THREE.BoxGeometry(FILE_X - 0.375 - (TAG_X + 0.45), 0.06, 0.06), lit);
  rig.gkRun2 = FILE_X - 0.375 - (TAG_X + 0.45);
  rig.gkPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lit);

  rig.gridKeyGroup.add(rig.gkKey, rig.gkTag, rig.gkFile, rig.gkArrow1, rig.gkArrow2, rig.gkPacket);

  const keyBadge = rig._registerBadge("LSP28 KEY", "primary");
  keyBadge.sprite.position.set(0, 0.5, 0.4);
  const tagBadge = rig._registerBadge("HASH + LINK", "secondary");
  tagBadge.sprite.position.set(0, -0.05, 0.3);
  const fileBadge = rig._registerBadge("JSON FILE", "secondary");
  fileBadge.sprite.position.set(0, -0.6, 0.3);
  rig.gridKeyGroup.add(keyBadge.sprite, tagBadge.sprite, fileBadge.sprite);
  rig.gridKeyBadges = [
    { badge: keyBadge, defaultText: "LSP28 KEY" },
    { badge: tagBadge, defaultText: "HASH + LINK" },
    { badge: fileBadge, defaultText: "JSON FILE" },
  ];
}

export const parts = [
  { name: "GridKeyPointer", group: "gridKeyGroup", build: buildGridKeyPointer },
];

export const entries = {
  GRID_KEY_POINTER: {
    category: "lukso",
    summary: "One key leads to a hash-and-link tag, which leads to the JSON file that holds the layout.",
    params: [
      `${BADGE_NOTE}. label: "LSP28 KEY"; labels: "HASH + LINK", "JSON FILE"`,
    ],
    update(rig, { u, t, params }) {
      rig.gridKeyGroup.visible = true;
      rig._applyBadgeOverrides(rig.gridKeyBadges, params);

      rig.gkKey.scale.setScalar(KEY_SCALE * pop(u / 0.18));
      rig.gkKey.rotation.z = Math.sin(t * 1.2) * 0.08;
      const a1 = clamp01((u - 0.2) / 0.18);
      rig.gkArrow1.scale.x = pop(a1);
      rig.gkArrow1.position.set(KEY_X + KEY_REACH + (rig.gkRun * rig.gkArrow1.scale.x) / 2, Y, 0.05);
      rig.gkTag.scale.setScalar(pop((u - 0.36) / 0.15));
      const a2 = clamp01((u - 0.52) / 0.18);
      rig.gkArrow2.scale.x = pop(a2);
      rig.gkArrow2.position.set(TAG_X + 0.45 + (rig.gkRun2 * rig.gkArrow2.scale.x) / 2, Y, 0.05);
      rig.gkFile.scale.setScalar(pop((u - 0.68) / 0.15));
      rig.gkFile.rotation.y = Math.sin(t * 0.8) * 0.2;

      // Once the chain is complete a packet runs key -> tag -> file.
      const live = u > 0.86;
      rig.gkPacket.visible = live;
      const f = (t * 0.5) % 1;
      const x0 = KEY_X + KEY_REACH;
      const x1 = FILE_X - 0.375;
      rig.gkPacket.position.set(x0 + (x1 - x0) * f, Y, 0.12);
      rig.gkPacket.scale.setScalar(Math.sin(Math.PI * f) + 0.001);
      rig.gkPacket.rotation.y = t * 3;
    },
  },
};
