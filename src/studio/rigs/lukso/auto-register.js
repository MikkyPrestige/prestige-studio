import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// When a token arrives, the LSP1 delegate adds it to the list automatically: the owner makes no call. A token rises
// into the profile (left), the profile's socket pulses, a call packet is passed to a delegate module, the module
// pulses, and a write packet runs from the module to the list (right), where a third chip appears in the empty slot.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const PROFILE_X = -0.95;
const DELEGATE_X = -0.1;
const LIST_X = 0.95;
const Y = 1.45;
const ROW_Y = [1.8, 1.45, 1.1];
const TOKEN = [0.2, 0.34];
const CALL = [0.38, 0.5];
const WRITE = [0.58, 0.72];

function buildAutoRegister(rig) {
  rig.autoRegisterGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.62, 0.66, 0.16);
  rig.atrProfile = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.atrProfile.add(rig.bodyEdges(blockGeo));
  const core = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow);
  core.position.z = 0.12;
  rig.atrProfile.add(core);
  rig.atrProfile.position.set(PROFILE_X, Y, 0);
  rig.atrSocket = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 20), lit);
  rig.atrSocket.position.set(PROFILE_X + 0.33, Y, 0.1);

  // The delegate: a small dodecahedron in a frame.
  const dFrame = new THREE.BoxGeometry(0.34, 0.34, 0.08);
  rig.atrDelegate = new THREE.Mesh(dFrame, rig.obsidianMat);
  rig.atrDelegate.add(rig.bodyEdges(dFrame));
  const dCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), glow);
  dCore.position.z = 0.07;
  rig.atrDelegate.add(dCore);
  rig.atrDelegate.position.set(DELEGATE_X, Y, 0);

  const r1a = PROFILE_X + 0.4;
  const r1b = DELEGATE_X - 0.22;
  rig.atrRail1 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
  rig.atrRail1.scale.x = r1b - r1a;
  rig.atrRail1.position.set((r1a + r1b) / 2, Y, -0.02);
  rig.atrCallX = [r1a, r1b];

  // The list: a frame with three slots; two chips are already in it.
  const frameGeo = new THREE.BoxGeometry(0.86, 1.1, 0.05);
  rig.atrFrame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  rig.atrFrame.add(rig.bodyEdges(frameGeo));
  rig.atrFrame.position.set(LIST_X, Y, -0.05);
  const chipGeo = new THREE.BoxGeometry(0.62, 0.2, 0.05);
  rig.atrChips = ROW_Y.map((y, i) => {
    const chip = new THREE.Mesh(chipGeo, rig.obsidianMat);
    chip.add(rig.bodyEdges(chipGeo));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.03), lit);
    bar.position.set(0.09, 0, 0.04);
    const m = i === 1
      ? new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lit)
      : new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 14), lit);
    m.position.set(-0.2, 0, 0.04);
    chip.add(bar, m);
    chip.position.set(LIST_X, y, 0.02);
    return chip;
  });
  // An empty-slot outline for the third row.
  // Outline only, so it reads as empty next to the filled chips.
  const slotGeo = new THREE.BoxGeometry(0.62, 0.2, 0.02);
  rig.atrSlot = new THREE.Mesh(slotGeo, rig.obsidianMat);
  rig.atrSlot.add(rig.bodyEdges(slotGeo));
  rig.atrSlot.position.set(LIST_X, ROW_Y[2], 0.0);

  rig.atrToken = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), lit);
  rig.atrCall = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lit);
  rig.atrWrite = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), lit);
  rig.atrWriteA = new THREE.Vector3(DELEGATE_X + 0.22, Y, 0.1);
  rig.atrWriteB = new THREE.Vector3(LIST_X - 0.42, ROW_Y[2], 0.1);

  rig.autoRegisterGroup.add(rig.atrProfile, rig.atrSocket, rig.atrDelegate, rig.atrRail1, rig.atrFrame, ...rig.atrChips, rig.atrSlot, rig.atrToken, rig.atrCall, rig.atrWrite);

  const mainBadge = rig._registerBadge("LSP1 DELEGATE", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("ADDS THE ENTRY", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.autoRegisterGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.autoRegisterBadges = [
    { badge: mainBadge, defaultText: "LSP1 DELEGATE" },
    { badge: subBadge, defaultText: "ADDS THE ENTRY" },
  ];
}

export const parts = [
  { name: "AutoRegister", group: "autoRegisterGroup", build: buildAutoRegister },
];

export const entries = {
  AUTO_REGISTER: {
    category: "lukso",
    summary: "A token rises into a profile block; its socket pulses and a call is passed to a delegate module, which pulses. A write packet runs from the module to a list frame with two chips, and a third chip appears in the empty slot. The owner makes no call.",
    params: [
      `${BADGE_NOTE}. label: "LSP1 DELEGATE"; labels: "ADDS THE ENTRY"`,
    ],
    update(rig, { u, t, params }) {
      rig.autoRegisterGroup.visible = true;
      rig._applyBadgeOverrides(rig.autoRegisterBadges, params);

      rig.atrProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.atrDelegate.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.atrFrame.scale.setScalar(pop((u - 0.06) / 0.1));
      rig.atrRail1.scale.y = pop((u - 0.14) / 0.08);
      rig.atrChips[0].scale.setScalar(pop((u - 0.1) / 0.08));
      rig.atrChips[1].scale.setScalar(pop((u - 0.14) / 0.08));
      rig.atrSlot.scale.setScalar(pop((u - 0.16) / 0.06));

      // The token rises into the profile from below.
      const kt = (u - TOKEN[0]) / (TOKEN[1] - TOKEN[0]);
      rig.atrToken.visible = kt > 0 && kt < 1;
      if (rig.atrToken.visible) {
        rig.atrToken.position.set(PROFILE_X, lerp(0.65, 1.0, easeInOutCubic(kt)), 0.1);
        rig.atrToken.rotation.y = t * 4;
      }
      // The socket pulses as the token lands, then the call is passed to the delegate.
      const swell = Math.sin(Math.PI * clamp01((u - TOKEN[1]) / 0.08));
      rig.atrSocket.scale.setScalar(pop((u - 0.12) / 0.08) * (1 + 0.4 * swell));
      const kc = (u - CALL[0]) / (CALL[1] - CALL[0]);
      rig.atrCall.visible = kc > 0 && kc < 1;
      if (rig.atrCall.visible) {
        rig.atrCall.position.set(lerp(rig.atrCallX[0], rig.atrCallX[1], easeInOutCubic(kc)), Y, 0.1);
        rig.atrCall.rotation.y = t * 4;
      }
      // The delegate pulses when the call lands, and the write packet runs to the empty slot.
      const dswell = Math.sin(Math.PI * clamp01((u - CALL[1]) / 0.08));
      rig.atrDelegate.scale.setScalar(pop((u - 0.08) / 0.1) * (1 + 0.3 * dswell));
      const kw = (u - WRITE[0]) / (WRITE[1] - WRITE[0]);
      rig.atrWrite.visible = kw > 0 && kw < 1;
      if (rig.atrWrite.visible) {
        rig.atrWrite.position.lerpVectors(rig.atrWriteA, rig.atrWriteB, easeInOutCubic(kw));
        rig.atrWrite.position.z = 0.1;
      }
      // Last: the third chip appears in the empty slot.
      rig.atrChips[2].visible = u > WRITE[1];
      rig.atrChips[2].scale.setScalar(pop((u - WRITE[1]) / 0.08));
      rig.atrSlot.visible = u <= WRITE[1];
    },
  },
};
