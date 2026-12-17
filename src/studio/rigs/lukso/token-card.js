import * as THREE from "three";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP4: a token card whose name and creators sit onchain, with an image link that points off to a file.
const CARD_X = -0.5;
const CARD_Y = 0.9;
const FILE_X = 1.3;

function buildTokenCard(rig) {
  rig.tokenCardGroup.visible = false;

  const cardGeo = new THREE.BoxGeometry(1.6, 1.7, 0.1);
  const card = new THREE.Mesh(cardGeo, rig.obsidianMat);
  card.add(rig.bodyEdges(cardGeo));
  card.position.set(CARD_X, CARD_Y, 0);
  rig.tokenCardGroup.add(card);

  // Three fields: name (long bar), creators (two dots), image link (bar with a pointer).
  const nameGeo = new THREE.BoxGeometry(1.2, 0.2, 0.06);
  rig.tcName = new THREE.Mesh(nameGeo, rig.tintMat(SURFACE_GLOW));
  rig.tcName.position.set(CARD_X, CARD_Y + 0.5, 0.08);

  rig.tcCreators = [-0.12, 0.12].map((dx) => {
    const dot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), rig.tintMat(SOLID_LIT));
    dot.position.set(CARD_X - 0.4 + dx * 1.2 + 0.2, CARD_Y + 0.08, 0.08);
    return dot;
  });

  const linkGeo = new THREE.BoxGeometry(1.2, 0.2, 0.06);
  rig.tcLink = new THREE.Mesh(linkGeo, rig.tintMat(SURFACE_GLOW));
  rig.tcLink.position.set(CARD_X, CARD_Y - 0.5, 0.08);

  // The file the link points to: outside the card, so the image is not in the token itself.
  const fileGeo = new THREE.BoxGeometry(0.75, 0.75, 0.06);
  rig.tcFile = new THREE.Mesh(fileGeo, rig.obsidianMat);
  rig.tcFile.add(rig.bodyEdges(fileGeo));
  rig.tcFile.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), rig.tintMat(SOLID_LIT)));
  rig.tcFile.position.set(FILE_X, CARD_Y - 0.5, 0);

  // A line from the link bar to the file, and a packet that travels along it.
  const run = FILE_X - 0.375 - (CARD_X + 0.6);
  rig.tcPointer = new THREE.Mesh(new THREE.BoxGeometry(run, 0.06, 0.06), rig.tintMat(SOLID_LIT));
  rig.tcPointer.position.set(CARD_X + 0.6 + run / 2, CARD_Y - 0.5, 0.08);
  rig.tcRun = run;
  rig.tcPacket = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), rig.tintMat(SOLID_LIT));

  rig.tokenCardGroup.add(rig.tcName, ...rig.tcCreators, rig.tcLink, rig.tcFile, rig.tcPointer, rig.tcPacket);

  const mainBadge = rig._registerBadge("LSP4: TOKEN DETAILS", "primary");
  mainBadge.sprite.position.set(0, -0.35, 0.4);
  const onchainBadge = rig._registerBadge("NAME + CREATORS ONCHAIN", "secondary");
  onchainBadge.sprite.position.set(0, -0.95, 0.3);
  const fileBadge = rig._registerBadge("IMAGE: LINKED FILE", "secondary");
  fileBadge.sprite.position.set(0, 2.15, 0.3);
  rig.tokenCardGroup.add(mainBadge.sprite, onchainBadge.sprite, fileBadge.sprite);
  rig.tokenCardBadges = [
    { badge: mainBadge, defaultText: "LSP4: TOKEN DETAILS" },
    { badge: onchainBadge, defaultText: "NAME + CREATORS ONCHAIN" },
    { badge: fileBadge, defaultText: "IMAGE: LINKED FILE" },
  ];
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, clamp01(x));

export const parts = [
  { name: "TokenCard", group: "tokenCardGroup", build: buildTokenCard },
];

export const entries = {
  TOKEN_CARD: {
    category: "lukso",
    summary: "A token card fills in its name, creators and an image link; the link points off to a separate file.",
    params: [
      `${BADGE_NOTE}. label: "LSP4: TOKEN DETAILS"; labels: "NAME + CREATORS ONCHAIN", "IMAGE: LINKED FILE"`,
    ],
    update(rig, { u, t, params }) {
      rig.tokenCardGroup.visible = true;
      rig._applyBadgeOverrides(rig.tokenCardBadges, params);

      // Fields appear one after another: name, creators, then the link and its file.
      rig.tcName.scale.x = pop(u / 0.2);
      rig.tcName.position.x = CARD_X - 0.6 * (1 - rig.tcName.scale.x);
      rig.tcCreators.forEach((dot, i) => dot.scale.setScalar(pop((u - 0.22 - i * 0.07) / 0.1)));
      const link = clamp01((u - 0.45) / 0.15);
      rig.tcLink.scale.x = pop(link);
      rig.tcLink.position.x = CARD_X - 0.6 * (1 - rig.tcLink.scale.x);
      const point = clamp01((u - 0.6) / 0.15);
      rig.tcPointer.scale.x = pop(point);
      rig.tcPointer.position.x = CARD_X + 0.6 + (rig.tcRun * rig.tcPointer.scale.x) / 2;
      rig.tcFile.scale.setScalar(pop((u - 0.72) / 0.15));
      rig.tcFile.rotation.y = Math.sin(t * 0.8) * 0.25;

      // After the pointer lands, a packet keeps travelling card -> file.
      const live = u > 0.78;
      rig.tcPacket.visible = live;
      const f = (t * 0.9) % 1;
      rig.tcPacket.position.set(CARD_X + 0.6 + rig.tcRun * f, CARD_Y - 0.5, 0.14);
      rig.tcPacket.scale.setScalar(Math.sin(Math.PI * f) + 0.001);
      rig.tcPacket.rotation.y = t * 3;
    },
  },
};
