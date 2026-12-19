import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP1 adds one function, universalReceiver(typeId, data), and it emits an event with what it was given.
// A socket block in the middle has a slot on each side. A diamond tag (the typeId) arrives from the left and a data
// crate from the right; once both are seated an event ring fires outward from the block.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const TAG = { from: -1.15, to: -0.55, win: [0.26, 0.42] };
const CRATE = { from: 1.15, to: 0.55, win: [0.4, 0.56] };
const RING = [0.62, 0.84];

function buildReceiverSocket(rig) {
  rig.receiverSocketGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.45);

  const blockGeo = new THREE.BoxGeometry(0.8, 0.8, 0.18);
  rig.rscBlock = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.rscBlock.add(rig.bodyEdges(blockGeo));
  rig.rscBlock.position.set(0, Y, 0);
  const core = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 20), glow);
  core.position.z = 0.13;
  rig.rscBlock.add(core);

  // The two slots: a ring on the left face (for the tag) and a square frame on the right face (for the crate).
  rig.rscSlotL = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16), dim);
  rig.rscSlotL.position.set(-0.4, Y, 0.1);
  rig.rscSlotR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.03), dim);
  rig.rscSlotR.position.set(0.4, Y, 0.1);

  // The typeId tag: a diamond. The data: a small cube.
  rig.rscTag = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lit);
  rig.rscTag.scale.set(1, 1.3, 0.5);
  rig.rscCrate = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.17), lit);

  // The event ring.
  rig.rscRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.011, 8, 40), glow);
  rig.rscRing.position.set(0, Y, 0.2);

  rig.receiverSocketGroup.add(rig.rscBlock, rig.rscSlotL, rig.rscSlotR, rig.rscTag, rig.rscCrate, rig.rscRing);

  const mainBadge = rig._registerBadge("UNIVERSALRECEIVER", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("TYPEID + DATA", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.receiverSocketGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.receiverSocketBadges = [
    { badge: mainBadge, defaultText: "UNIVERSALRECEIVER" },
    { badge: subBadge, defaultText: "TYPEID + DATA" },
  ];
}

export const parts = [
  { name: "ReceiverSocket", group: "receiverSocketGroup", build: buildReceiverSocket },
];

export const entries = {
  RECEIVER_SOCKET: {
    category: "lukso",
    summary: "A socket block with a slot on each side. A diamond tag (the typeId) arrives from the left, then a data crate from the right; once both are seated an event ring fires outward.",
    params: [
      `${BADGE_NOTE}. label: "UNIVERSALRECEIVER"; labels: "TYPEID + DATA"`,
    ],
    update(rig, { u, t, params }) {
      rig.receiverSocketGroup.visible = true;
      rig._applyBadgeOverrides(rig.receiverSocketBadges, params);

      rig.rscBlock.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.rscSlotL.scale.setScalar(pop((u - 0.12) / 0.08));
      rig.rscSlotR.scale.setScalar(pop((u - 0.14) / 0.08));

      const move = (mesh, spec) => {
        const k = clamp01((u - spec.win[0]) / (spec.win[1] - spec.win[0]));
        mesh.visible = u > spec.win[0] - 0.08;
        mesh.position.set(lerp(spec.from, spec.to, easeInOutCubic(k)), Y, 0.1);
      };
      move(rig.rscTag, TAG);
      move(rig.rscCrate, CRATE);
      rig.rscTag.rotation.y = t * 2;
      rig.rscCrate.rotation.y = t * 2;

      // The event ring fires once both are seated: it swells outward and settles.
      const r = clamp01((u - RING[0]) / (RING[1] - RING[0]));
      rig.rscRing.visible = u > RING[0];
      rig.rscRing.scale.setScalar(lerp(0.5, 1.6, easeInOutCubic(r)));
    },
  },
};
