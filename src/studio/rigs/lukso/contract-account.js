import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A Universal Profile is a smart contract: an account that runs code, next to a bare key that only holds an address.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const LINES = [0.9, 0.6, 1.0, 0.45, 0.75];

function buildContractAccount(rig) {
  rig.contractGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The bare key: a ring, a shaft and a short address tag.
  rig.caKey = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 18), lit);
  ring.position.set(0, 0.2, 0);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), lit);
  shaft.position.set(0, -0.15, 0);
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.07), lit);
  tooth.position.set(0.1, -0.32, 0);
  const tagGeo = new THREE.BoxGeometry(0.5, 0.14, 0.05);
  const tag = new THREE.Mesh(tagGeo, rig.obsidianMat);
  tag.add(rig.bodyEdges(tagGeo));
  tag.position.set(0, -0.62, 0);
  rig.caKey.add(ring, shaft, tooth, tag);
  rig.caKey.position.set(-1.25, 1.25, 0);

  // The contract: a box holding lines of code, and a highlight that runs down them.
  const boxGeo = new THREE.BoxGeometry(1.85, 1.6, 0.1);
  rig.caBox = new THREE.Mesh(boxGeo, rig.obsidianMat);
  rig.caBox.add(rig.bodyEdges(boxGeo));
  rig.caBox.position.set(0.55, 1.0, 0);
  rig.caLines = LINES.map((w, i) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.06), glow);
    line.position.set(-0.8 + w / 2 + (i === 1 || i === 3 ? 0.2 : 0), 0.55 - i * 0.28, 0.08);
    line.userData.w = w;
    rig.caBox.add(line);
    return line;
  });
  rig.caRun = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.05), lit);
  rig.caRun.position.set(0, 0.55, 0.05);
  rig.caBox.add(rig.caRun);

  rig.contractGroup.add(rig.caKey, rig.caBox);

  const mainBadge = rig._registerBadge("SMART CONTRACT", "primary");
  mainBadge.sprite.position.set(0, -0.35, 0.4);
  const keyBadge = rig._registerBadge("CODE, NOT JUST A KEY", "secondary");
  keyBadge.sprite.position.set(0, -0.95, 0.3);
  rig.contractGroup.add(mainBadge.sprite, keyBadge.sprite);
  rig.contractBadges = [
    { badge: mainBadge, defaultText: "SMART CONTRACT" },
    { badge: keyBadge, defaultText: "CODE, NOT JUST A KEY" },
  ];
}

export const parts = [
  { name: "ContractAccount", group: "contractGroup", build: buildContractAccount },
];

export const entries = {
  CONTRACT_ACCOUNT: {
    category: "lukso",
    summary: "A bare key with an address tag, and beside it a contract box whose lines of code are scanned by a running highlight.",
    params: [
      `${BADGE_NOTE}. label: "SMART CONTRACT"; labels: "CODE, NOT JUST A KEY"`,
    ],
    update(rig, { u, t, params }) {
      rig.contractGroup.visible = true;
      rig._applyBadgeOverrides(rig.contractBadges, params);

      rig.caKey.scale.setScalar(pop(u / 0.2));
      rig.caKey.rotation.y = Math.sin(t * 1.1) * 0.3;
      rig.caBox.scale.setScalar(pop((u - 0.2) / 0.2));
      rig.caLines.forEach((line, i) => { line.scale.x = pop((u - 0.4 - i * 0.07) / 0.1); });

      // Once the code is on screen, a highlight steps down the lines, over and over: the contract running.
      const running = u > 0.78;
      rig.caRun.visible = running;
      const row = Math.floor((t * 2.2) % LINES.length);
      rig.caRun.position.y = 0.55 - row * 0.28;
    },
  },
};
