import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP23: the setup data carries what the new profile starts with. Three items wait above it: a profile card (name,
// avatar), a receiver plug, and a key with permission switches. They go into the profile one after another, and each
// one lights a mark on it.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const PROFILE = [0, 1.05];
const START = [[-1.0, 2.15], [0, 2.3], [1.0, 2.15]];
const ARRIVE = [0.38, 0.58, 0.78];
const MARK_X = [-0.2, 0, 0.2];

function buildSetupBundle(rig) {
  rig.setupBundleGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const pGeo = new THREE.BoxGeometry(0.9, 0.7, 0.16);
  rig.sbProfile = new THREE.Mesh(pGeo, rig.obsidianMat);
  rig.sbProfile.add(rig.bodyEdges(pGeo));
  rig.sbProfile.position.set(PROFILE[0], PROFILE[1], 0);

  // The marks on the profile, dark until the item arrives.
  rig.sbMarks = MARK_X.map((x) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.05), lit);
    m.position.set(x, PROFILE[1], 0.12);
    return m;
  });

  // Item 1: profile card, a plate with an avatar disc and a name bar.
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.05), glow);
  const avatar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14), lit);
  avatar.rotation.x = Math.PI / 2;
  avatar.position.set(-0.14, 0.02, 0.04);
  const nameBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.03), lit);
  nameBar.position.set(0.1, 0.04, 0.04);
  card.add(avatar, nameBar);

  // Item 2: receiver plug, a body with two prongs.
  const plug = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.08), glow);
  [-0.07, 0.07].forEach((x) => {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), lit);
    prong.position.set(x, 0.2, 0);
    plug.add(prong);
  });
  const cord = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.04), lit);
  cord.position.set(0, -0.2, 0);
  plug.add(cord);

  // Item 3: a key with permission switches.
  const key = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20), glow);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), glow);
  shaft.position.set(0.25, 0, 0);
  key.add(shaft);
  [0.2, 0.3].forEach((x) => {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.04), glow);
    tooth.position.set(x, -0.07, 0);
    key.add(tooth);
  });
  [-0.05, 0.05].forEach((y, i) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.03), i ? lit : glow);
    sw.position.set(0.12 + i * 0.1, 0.12, 0);
    key.add(sw);
  });
  rig.sbItems = [card, plug, key];

  rig.setupBundleGroup.add(rig.sbProfile, ...rig.sbMarks, ...rig.sbItems);

  const mainBadge = rig._registerBadge("SETUP DATA", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("PROFILE, RECEIVER, CONTROLLER", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.setupBundleGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.setupBundleBadges = [
    { badge: mainBadge, defaultText: "SETUP DATA" },
    { badge: subBadge, defaultText: "PROFILE, RECEIVER, CONTROLLER" },
  ];
}

export const parts = [
  { name: "SetupBundle", group: "setupBundleGroup", build: buildSetupBundle },
];

export const entries = {
  SETUP_BUNDLE: {
    category: "lukso",
    summary: "Three items wait above a profile block: a profile card, a receiver plug and a key with permission switches. They go into the profile one after another, each lighting one mark on it.",
    params: [
      `${BADGE_NOTE}. label: "SETUP DATA"; labels: "PROFILE, RECEIVER, CONTROLLER"`,
    ],
    update(rig, { u, t, params }) {
      rig.setupBundleGroup.visible = true;
      rig._applyBadgeOverrides(rig.setupBundleBadges, params);

      rig.sbProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.sbItems.forEach((item, i) => {
        const arrive = ARRIVE[i];
        const appear = pop((u - 0.1 - i * 0.05) / 0.07);
        const go = easeInOutCubic(clamp01((u - (arrive - 0.14)) / 0.14));
        const gone = 1 - easeInOutCubic(clamp01((u - arrive) / 0.04));
        item.scale.setScalar(Math.max(0.001, Math.min(appear, gone)));
        item.position.set(lerp(START[i][0], PROFILE[0], go), lerp(START[i][1], PROFILE[1], go), 0.1);
        item.rotation.y = 0;
      });
      rig.sbMarks.forEach((m, i) => m.scale.setScalar(pop((u - ARRIVE[i]) / 0.05)));
    },
  },
};
