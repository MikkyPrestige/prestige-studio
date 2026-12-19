import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Checking a token with LSP12: find its creator, then look for the token in that creator's list. A token (left)
// sends a packet to its creator profile, which pulses; a second packet runs on to the creator's list. The chip
// with the same shape mark as the token lights up and a tick follows. A second token with a different shape sits
// dim and unlinked, matches no chip, and never gets a packet, a ring or a tick.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const TOKEN_X = -1.15;
const CREATOR_X = -0.4;
const LIST_X = 0.85;
const Y = 1.75;
const B_Y = 1.0;
const CHIP_Y = [1.8, 1.55, 1.3];
const LIST_Y = CHIP_Y[1];
const MATCH = 1;
const RUN1 = [0.3, 0.44];
const RUN2 = [0.54, 0.68];
const RING_AT = 0.7;
const TICK_AT = 0.78;

function markGeo(kind, r) {
  if (kind === "torus") return new THREE.TorusGeometry(r * 0.75, r * 0.3, 8, 14);
  if (kind === "octahedron") return new THREE.OctahedronGeometry(r, 0);
  if (kind === "box") return new THREE.BoxGeometry(r * 1.4, r * 1.4, r * 1.4);
  return new THREE.TetrahedronGeometry(r, 0);
}
const CHIP_KINDS = ["torus", "octahedron", "box"];

function buildCrossLink(rig) {
  rig.crossLinkGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.4);

  // Token A: an octahedron in a frame; it matches the middle chip.
  const holderGeo = new THREE.BoxGeometry(0.34, 0.34, 0.08);
  rig.crlTokenA = new THREE.Mesh(holderGeo, rig.obsidianMat);
  rig.crlTokenA.add(rig.bodyEdges(holderGeo));
  const bodyA = new THREE.Mesh(markGeo("octahedron", 0.09), glow);
  bodyA.position.z = 0.07;
  rig.crlTokenA.add(bodyA);
  rig.crlTokenA.position.set(TOKEN_X, Y, 0);

  // Token B: a tetrahedron, dim, with no link to anything.
  rig.crlTokenB = new THREE.Mesh(holderGeo, rig.obsidianMat);
  rig.crlTokenB.add(rig.bodyEdges(holderGeo));
  const bodyB = new THREE.Mesh(markGeo("tetrahedron", 0.1), dim);
  bodyB.position.z = 0.07;
  rig.crlTokenB.add(bodyB);
  rig.crlTokenB.position.set(TOKEN_X, B_Y, 0);

  const creatorGeo = new THREE.BoxGeometry(0.46, 0.5, 0.16);
  rig.crlCreator = new THREE.Mesh(creatorGeo, rig.obsidianMat);
  rig.crlCreator.add(rig.bodyEdges(creatorGeo));
  const core = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 8, 20), glow);
  core.position.z = 0.12;
  rig.crlCreator.add(core);
  rig.crlCreator.position.set(CREATOR_X, Y, 0);

  const r1a = TOKEN_X + 0.2;
  const r1b = CREATOR_X - 0.26;
  rig.crlRail1 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
  rig.crlRail1.scale.x = r1b - r1a;
  rig.crlRail1.position.set((r1a + r1b) / 2, Y, -0.02);
  rig.crlRun1 = [r1a, r1b];

  const frameGeo = new THREE.BoxGeometry(0.76, CHIP_Y[0] - CHIP_Y[2] + 0.4, 0.05);
  rig.crlFrame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  rig.crlFrame.add(rig.bodyEdges(frameGeo));
  rig.crlFrame.position.set(LIST_X, LIST_Y, -0.05);

  const r2a = CREATOR_X + 0.26;
  const r2b = LIST_X - 0.42;
  rig.crlRail2 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
  rig.crlRail2.scale.x = r2b - r2a;
  rig.crlRail2.position.set((r2a + r2b) / 2, LIST_Y, -0.02);
  rig.crlRun2 = [new THREE.Vector3(r2a, Y, 0.1), new THREE.Vector3(r2b, LIST_Y, 0.1)];

  const chipGeo = new THREE.BoxGeometry(0.54, 0.2, 0.05);
  rig.crlChips = CHIP_Y.map((y, i) => {
    const chip = new THREE.Mesh(chipGeo, rig.obsidianMat);
    chip.add(rig.bodyEdges(chipGeo));
    const mark = new THREE.Mesh(markGeo(CHIP_KINDS[i], 0.055), lit);
    mark.position.set(-0.18, 0, 0.04);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.03), lit);
    bar.position.set(0.08, 0, 0.04);
    chip.add(mark, bar);
    chip.position.set(LIST_X, y, 0.02);
    return chip;
  });

  // The highlight: a thin lit frame around the matching chip, and a tick beside it.
  rig.crlRing = new THREE.Group();
  const W = 0.62;
  const H = 0.27;
  const T = 0.025;
  [[0, H / 2, W, T], [0, -H / 2, W, T], [-W / 2, 0, T, H], [W / 2, 0, T, H]].forEach(([x, y, w, h]) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), lit);
    side.position.set(x, y, 0.05);
    rig.crlRing.add(side);
  });
  rig.crlRing.position.set(LIST_X, CHIP_Y[MATCH], 0.02);

  rig.crlTick = new THREE.Group();
  const short = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.03), lit);
  short.position.set(-0.03, -0.015, 0);
  short.rotation.z = Math.PI / 4;
  const long = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.03), lit);
  long.position.set(0.03, 0.015, 0);
  long.rotation.z = -Math.PI / 4;
  rig.crlTick.add(short, long);
  rig.crlTick.position.set(LIST_X + 0.48, CHIP_Y[MATCH], 0.1);

  rig.crlPacket1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lit);
  rig.crlPacket2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lit);

  rig.crossLinkGroup.add(rig.crlTokenA, rig.crlTokenB, rig.crlCreator, rig.crlRail1, rig.crlFrame, rig.crlRail2, ...rig.crlChips, rig.crlRing, rig.crlTick, rig.crlPacket1, rig.crlPacket2);

  const mainBadge = rig._registerBadge("TOKEN > CREATOR > LIST", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("CHECK THE CROSS-LINK", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.crossLinkGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.crossLinkBadges = [
    { badge: mainBadge, defaultText: "TOKEN > CREATOR > LIST" },
    { badge: subBadge, defaultText: "CHECK THE CROSS-LINK" },
  ];
}

export const parts = [
  { name: "CrossLink", group: "crossLinkGroup", build: buildCrossLink },
];

export const entries = {
  CROSS_LINK: {
    category: "lukso",
    summary: "A token (octahedron) sends a packet to its creator profile, which pulses; a second packet runs on to the creator's list of three chips. The chip with the same shape mark lights with a frame and a tick. A second, dim token of a different shape sits unlinked and never lights.",
    params: [
      `${BADGE_NOTE}. label: "TOKEN > CREATOR > LIST"; labels: "CHECK THE CROSS-LINK"`,
    ],
    update(rig, { u, t, params }) {
      rig.crossLinkGroup.visible = true;
      rig._applyBadgeOverrides(rig.crossLinkBadges, params);

      rig.crlTokenA.scale.setScalar(pop((u - 0.06) / 0.1));
      rig.crlFrame.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.crlChips.forEach((chip, i) => chip.scale.setScalar(pop((u - (0.12 + i * 0.04)) / 0.08)));
      rig.crlRail1.scale.y = pop((u - 0.18) / 0.08);
      rig.crlRail2.scale.y = pop((u - 0.2) / 0.08);
      rig.crlTokenB.scale.setScalar(pop((u - 0.22) / 0.1));

      // Step 1: the token's packet reaches its creator, which pulses.
      const k1 = (u - RUN1[0]) / (RUN1[1] - RUN1[0]);
      rig.crlPacket1.visible = k1 > 0 && k1 < 1;
      if (rig.crlPacket1.visible) {
        rig.crlPacket1.position.set(lerp(rig.crlRun1[0], rig.crlRun1[1], easeInOutCubic(k1)), Y, 0.1);
        rig.crlPacket1.rotation.y = t * 4;
      }
      const swell = Math.sin(Math.PI * clamp01((u - RUN1[1]) / 0.08));
      rig.crlCreator.scale.setScalar(pop((u - 0.04) / 0.1) * (1 + 0.3 * swell));

      // Step 2: a packet runs on to the creator's list.
      const k2 = (u - RUN2[0]) / (RUN2[1] - RUN2[0]);
      rig.crlPacket2.visible = k2 > 0 && k2 < 1;
      if (rig.crlPacket2.visible) {
        rig.crlPacket2.position.lerpVectors(rig.crlRun2[0], rig.crlRun2[1], easeInOutCubic(k2));
        rig.crlPacket2.position.z = 0.1;
        rig.crlPacket2.rotation.y = t * 4;
      }

      // The match: a frame round the chip with the same shape, then the tick.
      rig.crlRing.visible = u > RING_AT;
      rig.crlRing.scale.setScalar(pop((u - RING_AT) / 0.06));
      rig.crlTick.visible = u > TICK_AT;
      rig.crlTick.scale.setScalar(pop((u - TICK_AT) / 0.08));
    },
  },
};
