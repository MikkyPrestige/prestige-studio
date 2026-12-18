import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP23: one call to the factory creates the profile and its Key Manager and links them. A single call packet drops
// into the factory block at the top; the profile (left) and the Key Manager (right) come out of it together, and the
// link between them closes with a lit seal in the middle.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const FACTORY = [0, 2.0];
const CHILD_Y = 1.1;
const CHILD_X = 0.78;

function buildLinkedDeploy(rig) {
  rig.linkedDeployGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const facGeo = new THREE.BoxGeometry(0.9, 0.5, 0.18);
  rig.ldFactory = new THREE.Mesh(facGeo, rig.obsidianMat);
  rig.ldFactory.add(rig.bodyEdges(facGeo));
  [0.07, -0.07].forEach((y) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.04), glow);
    r.position.set(0, y, 0.11);
    rig.ldFactory.add(r);
  });
  rig.ldFactory.position.set(FACTORY[0], FACTORY[1], 0);

  const childGeo = new THREE.BoxGeometry(0.7, 0.7, 0.16);
  const child = (core) => {
    const c = new THREE.Mesh(childGeo, rig.obsidianMat);
    c.add(rig.bodyEdges(childGeo));
    core.position.z = 0.12;
    c.add(core);
    return c;
  };
  rig.ldProfile = child(new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), glow));
  rig.ldManager = child(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), glow));

  // The link between the two, and the seal that closes it.
  rig.ldLink = new THREE.Mesh(new THREE.BoxGeometry(2 * CHILD_X - 0.7, 0.04, 0.03), glow);
  rig.ldLink.position.set(0, CHILD_Y, 0.0);
  rig.ldSeal = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lit);
  rig.ldSeal.position.set(0, CHILD_Y, 0.06);

  // One call packet, dropping into the factory from above.
  rig.ldCall = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);

  rig.linkedDeployGroup.add(rig.ldFactory, rig.ldProfile, rig.ldManager, rig.ldLink, rig.ldSeal, rig.ldCall);

  const mainBadge = rig._registerBadge("LSP23 FACTORY", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("ONE CALL, TWO CONTRACTS", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.linkedDeployGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.linkedDeployBadges = [
    { badge: mainBadge, defaultText: "LSP23 FACTORY" },
    { badge: subBadge, defaultText: "ONE CALL, TWO CONTRACTS" },
  ];
}

export const parts = [
  { name: "LinkedDeploy", group: "linkedDeployGroup", build: buildLinkedDeploy },
];

export const entries = {
  LINKED_DEPLOY: {
    category: "lukso",
    summary: "One call packet drops into a factory block; the profile and the Key Manager come out of it together, side by side, and a link between them closes with a lit seal.",
    params: [
      `${BADGE_NOTE}. label: "LSP23 FACTORY"; labels: "ONE CALL, TWO CONTRACTS"`,
    ],
    update(rig, { u, t, params }) {
      rig.linkedDeployGroup.visible = true;
      rig._applyBadgeOverrides(rig.linkedDeployBadges, params);

      rig.ldFactory.scale.setScalar(pop((u - 0.04) / 0.1));

      // The call drops in once, from above the factory.
      const k = (u - 0.2) / 0.14;
      rig.ldCall.visible = k > 0 && k < 1;
      if (rig.ldCall.visible) {
        const e = easeInOutCubic(k);
        rig.ldCall.position.set(FACTORY[0], lerp(FACTORY[1] + 0.7, FACTORY[1], e), 0.14);
        rig.ldCall.rotation.y = t * 4;
      }

      // Both contracts come out of the factory at the same moment.
      const out = easeInOutCubic((u - 0.4) / 0.16);
      rig.ldProfile.position.set(lerp(FACTORY[0], -CHILD_X, out), lerp(FACTORY[1] - 0.2, CHILD_Y, out), 0);
      rig.ldManager.position.set(lerp(FACTORY[0], CHILD_X, out), lerp(FACTORY[1] - 0.2, CHILD_Y, out), 0);
      const born = pop((u - 0.4) / 0.1);
      rig.ldProfile.scale.setScalar(born);
      rig.ldManager.scale.setScalar(born);

      // Then the link closes between them.
      rig.ldLink.scale.x = pop((u - 0.62) / 0.12);
      rig.ldSeal.scale.setScalar(pop((u - 0.76) / 0.08));
      rig.ldSeal.rotation.y = t * 1.5;
    },
  },
};
