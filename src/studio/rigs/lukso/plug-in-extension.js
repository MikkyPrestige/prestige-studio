import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP17: adding an extension needs two permissions (ADDEXTENSIONS and CHANGEEXTENSIONS). A key on the left shows two
// switches; they light one after the other. Only then does the extension module (below the key) move up and plug
// into the empty socket on the profile's face. Once it is seated, the socket is lit.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const KEY = [-1.15, 1.6];
const SWITCH_POS = [[-0.7, 1.85], [-0.7, 1.55]];
const BLOCK = [0.6, 1.6];
const SOCKET = [BLOCK[0] - 0.4, 1.45];
const MOD_START = [-0.4, 1.05];
const MOD_END = [SOCKET[0] + 0.02, SOCKET[1]];

function buildPlugIn(rig) {
  rig.plugInExtensionGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The key: a ring on top of a shaft with a tooth.
  rig.peKey = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(0.15, 0.04, 8, 20);
  const ring = new THREE.Mesh(ringGeo, rig.obsidianMat);
  ring.position.y = 0.32;
  const shaftGeo = new THREE.BoxGeometry(0.07, 0.5, 0.06);
  const shaft = new THREE.Mesh(shaftGeo, rig.obsidianMat);
  shaft.add(rig.bodyEdges(shaftGeo));
  shaft.position.y = -0.02;
  const toothGeo = new THREE.BoxGeometry(0.16, 0.06, 0.06);
  const tooth = new THREE.Mesh(toothGeo, rig.obsidianMat);
  tooth.add(rig.bodyEdges(toothGeo));
  tooth.position.set(0.08, -0.2, 0);
  ring.add(rig.bodyEdges(ringGeo));
  rig.peKey.add(ring, shaft, tooth);
  rig.peKey.position.set(KEY[0], KEY[1], 0);

  // Two switches beside the key: dark until their permission is shown.
  const swGeo = new THREE.BoxGeometry(0.2, 0.18, 0.06);
  rig.peSwitches = SWITCH_POS.map(([x, y]) => {
    const s = new THREE.Mesh(swGeo, rig.obsidianMat);
    s.add(rig.bodyEdges(swGeo));
    s.position.set(x, y, 0);
    return s;
  });

  // The profile, with a socket recessed into its left face.
  const blockGeo = new THREE.BoxGeometry(0.8, 1.1, 0.2);
  rig.peBlock = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.peBlock.add(rig.bodyEdges(blockGeo));
  rig.peBlock.position.set(BLOCK[0], BLOCK[1], 0);
  const socketGeo = new THREE.BoxGeometry(0.2, 0.3, 0.06);
  rig.peSocket = new THREE.Mesh(socketGeo, rig.obsidianMat);
  rig.peSocket.add(rig.bodyEdges(socketGeo));
  rig.peSocket.position.set(SOCKET[0] + 0.1, SOCKET[1], 0.12);

  // The extension module: a small block with two prongs on its right.
  rig.peModule = new THREE.Group();
  const modGeo = new THREE.BoxGeometry(0.26, 0.28, 0.14);
  const mod = new THREE.Mesh(modGeo, rig.obsidianMat);
  mod.add(rig.bodyEdges(modGeo));
  rig.peModule.add(mod);
  [0.06, -0.06].forEach((y) => {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.04), glow);
    prong.position.set(0.18, y, 0);
    rig.peModule.add(prong);
  });
  rig.peModule.position.set(MOD_START[0], MOD_START[1], 0.1);

  rig.plugInExtensionGroup.add(rig.peKey, ...rig.peSwitches, rig.peBlock, rig.peSocket, rig.peModule);

  const mainBadge = rig._registerBadge("ADDEXTENSIONS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("CHANGEEXTENSIONS", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.plugInExtensionGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.plugInExtensionBadges = [
    { badge: mainBadge, defaultText: "ADDEXTENSIONS" },
    { badge: subBadge, defaultText: "CHANGEEXTENSIONS" },
  ];
}

export const parts = [
  { name: "PlugInExtension", group: "plugInExtensionGroup", build: buildPlugIn },
];

export const entries = {
  PLUG_IN_EXTENSION: {
    category: "lukso",
    summary: "A key with two permission switches (ADDEXTENSIONS, CHANGEEXTENSIONS). The switches light one after the other; only then does the extension module move up and plug into the profile's socket, which lights once it is seated.",
    params: [
      `${BADGE_NOTE}. label: "ADDEXTENSIONS"; labels: "CHANGEEXTENSIONS"`,
    ],
    update(rig, { u, t, params }) {
      rig.plugInExtensionGroup.visible = true;
      rig._applyBadgeOverrides(rig.plugInExtensionBadges, params);

      rig.peKey.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.peBlock.scale.setScalar(pop((u - 0.06) / 0.1));
      rig.peSocket.scale.setScalar(pop((u - 0.12) / 0.06));
      rig.peModule.scale.setScalar(pop((u - 0.14) / 0.08));
      rig.peSwitches.forEach((s, i) => s.scale.setScalar(pop((u - 0.14 - i * 0.04) / 0.06)));

      // The switches light in turn.
      rig.peSwitches[0].material = u > 0.3 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
      rig.peSwitches[1].material = u > 0.42 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;

      // The module only moves once both are lit.
      const go = easeInOutCubic((u - 0.54) / 0.24);
      rig.peModule.position.set(lerp(MOD_START[0], MOD_END[0], go), lerp(MOD_START[1], MOD_END[1], go), 0.12);
      rig.peSocket.material = u > 0.8 ? rig.tintMat(SURFACE_GLOW) : rig.obsidianMat;
      rig.peKey.rotation.y = 0.25 * Math.sin(t * 1.2);
    },
  },
};
