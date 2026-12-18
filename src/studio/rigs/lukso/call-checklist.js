import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP20: the Key Manager checks the caller's permissions, allowed calls, value and calldata. One panel with four rows;
// each row has its own symbol on the left (key, list, coin, data bars) and a tick on the right that lights in turn.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const ROW_Y = [1.92, 1.67, 1.42, 1.17];
const TICK_AT = [0.32, 0.46, 0.6, 0.74];

function buildCallChecklist(rig) {
  rig.callChecklistGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);
  const dim = rig.tintMat(0.45);

  const panelGeo = new THREE.BoxGeometry(1.5, 1.2, 0.1);
  rig.ccPanel = new THREE.Mesh(panelGeo, rig.obsidianMat);
  rig.ccPanel.add(rig.bodyEdges(panelGeo));
  rig.ccPanel.position.set(0, 1.55, 0);

  // Symbols: a key, a list, a coin, data bars. Each is a different shape.
  const key = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 16), glow);
  const keyShaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.025), glow);
  keyShaft.position.set(0.1, 0, 0);
  key.add(keyShaft);
  const list = new THREE.Group();
  [0.05, 0, -0.05].forEach((y) => {
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.025), glow);
    dot.position.set(0, y, 0);
    list.add(dot);
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16), glow);
  coin.rotation.x = Math.PI / 2;
  const data = new THREE.Group();
  [[-0.07, 0.06], [0, 0.12], [0.07, 0.09]].forEach(([x, h]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, h, 0.03), glow);
    bar.position.set(x, -0.06 + h / 2, 0);
    data.add(bar);
  });
  rig.ccSymbols = [key, list, coin, data];
  rig.ccSymbols.forEach((s, i) => s.position.set(-0.5, ROW_Y[i], 0.08));

  // A dim bar for each row, and a tick on the right: two short bars forming a check mark.
  rig.ccBars = ROW_Y.map((y, i) => {
    const w = [0.62, 0.5, 0.36, 0.56][i];
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, 0.03), dim);
    bar.position.set(-0.18 + w / 2 - 0.0, y, 0.06);
    return bar;
  });
  rig.ccTicks = ROW_Y.map((y) => {
    const tick = new THREE.Group();
    const short = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.03), lit);
    short.position.set(-0.03, -0.02, 0);
    short.rotation.z = -Math.PI / 4;
    const long = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.03), lit);
    long.position.set(0.05, 0.01, 0);
    long.rotation.z = Math.PI / 4;
    tick.add(short, long);
    tick.position.set(0.58, y, 0.08);
    return tick;
  });

  rig.callChecklistGroup.add(rig.ccPanel, ...rig.ccSymbols, ...rig.ccBars, ...rig.ccTicks);

  const mainBadge = rig._registerBadge("PERMISSIONS, ALLOWED CALLS", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("VALUE, CALLDATA", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.callChecklistGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.callChecklistBadges = [
    { badge: mainBadge, defaultText: "PERMISSIONS, ALLOWED CALLS" },
    { badge: subBadge, defaultText: "VALUE, CALLDATA" },
  ];
}

export const parts = [
  { name: "CallChecklist", group: "callChecklistGroup", build: buildCallChecklist },
];

export const entries = {
  CALL_CHECKLIST: {
    category: "lukso",
    summary: "A Key Manager panel with four rows, each with its own symbol (key, list, coin, data bars) and a tick that lights in turn: permissions, allowed calls, value, calldata.",
    params: [
      `${BADGE_NOTE}. label: "PERMISSIONS, ALLOWED CALLS"; labels: "VALUE, CALLDATA"`,
    ],
    update(rig, { u, params }) {
      rig.callChecklistGroup.visible = true;
      rig._applyBadgeOverrides(rig.callChecklistBadges, params);

      rig.ccPanel.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.ccSymbols.forEach((s, i) => s.scale.setScalar(pop((u - 0.12 - i * 0.03) / 0.07)));
      rig.ccBars.forEach((b, i) => { b.scale.x = pop((u - 0.14 - i * 0.03) / 0.08); });
      rig.ccTicks.forEach((tk, i) => tk.scale.setScalar(pop((u - TICK_AT[i]) / 0.06)));
    },
  },
};
