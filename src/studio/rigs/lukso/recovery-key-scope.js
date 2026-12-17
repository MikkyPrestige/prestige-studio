import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// The recovery contract is a key with one job. It sleeps beside the profile; of its five permission switches
// only the two that swap controllers are on, and it only wakes up for that.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const ROWS = 5;
const ON_ROWS = [0, 1];
const ROW_Y = (i) => 0.56 - i * 0.28;
const PANEL = new THREE.Vector3(0.75, 1.05, 0);

function buildRecoveryKeyScope(rig) {
  rig.recoveryScopeGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The sleeping key: an outlined ring, shaft and teeth, with one small light on the ring.
  rig.rkKey = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(0.22, 0.06, 6, 20);
  const ring = new THREE.Mesh(ringGeo, rig.obsidianMat);
  ring.add(rig.bodyEdges(ringGeo));
  ring.position.set(0, 0.4, 0);
  const shaftGeo = new THREE.BoxGeometry(0.1, 0.8, 0.1);
  const shaft = new THREE.Mesh(shaftGeo, rig.obsidianMat);
  shaft.add(rig.bodyEdges(shaftGeo));
  shaft.position.set(0, -0.2, 0);
  const toothGeo = new THREE.BoxGeometry(0.2, 0.1, 0.1);
  const tooth = new THREE.Mesh(toothGeo, rig.obsidianMat);
  tooth.add(rig.bodyEdges(toothGeo));
  tooth.position.set(0.15, -0.45, 0);
  rig.rkSpark = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), lit);
  rig.rkSpark.position.set(0, 0.4, 0.07);
  rig.rkKey.add(ring, shaft, tooth, rig.rkSpark);
  rig.rkKey.position.set(-1.2, 1.1, 0);

  // The panel of switches.
  const panelGeo = new THREE.BoxGeometry(1.75, 1.6, 0.08);
  const panel = new THREE.Mesh(panelGeo, rig.obsidianMat);
  panel.add(rig.bodyEdges(panelGeo));
  panel.position.copy(PANEL);

  rig.rkRows = Array.from({ length: ROWS }, (_, i) => {
    const on = ON_ROWS.includes(i);
    const row = new THREE.Group();
    // a name bar and a track with a knob; "on" rows are lit with the knob to the right, "off" rows are dark and left
    const nameGeo = new THREE.BoxGeometry(0.62, 0.09, 0.05);
    const name = new THREE.Mesh(nameGeo, on ? glow : rig.obsidianMat);
    name.add(rig.bodyEdges(nameGeo)); // outlined, so a dark switch is still visible
    name.position.set(-0.4, 0, 0.06);
    const trackGeo = new THREE.BoxGeometry(0.5, 0.15, 0.05);
    const track = new THREE.Mesh(trackGeo, rig.obsidianMat);
    track.add(rig.bodyEdges(trackGeo));
    track.position.set(0.45, 0, 0.06);
    const knob = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), on ? lit : rig.obsidianMat);
    knob.position.set(on ? 0.6 : 0.3, 0, 0.12);
    row.add(name, track, knob);
    row.position.set(PANEL.x, PANEL.y + ROW_Y(i) - 0.04, 0);
    row.userData = { on, knob, name, track };
    return row;
  });

  // A pair of opposite arrows beside the two lit rows: swap.
  rig.rkArrows = ON_ROWS.map((i) => {
    const g = new THREE.Group();
    const up = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), lit);
    up.rotation.z = -Math.PI / 2;
    up.position.set(0.05, 0.04, 0);
    const down = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), lit);
    down.rotation.z = Math.PI / 2;
    down.position.set(-0.05, -0.04, 0);
    g.add(up, down);
    g.position.set(PANEL.x - 0.0, PANEL.y + ROW_Y(i) - 0.04, 0.14);
    g.userData.row = i;
    return g;
  });

  rig.recoveryScopeGroup.add(rig.rkKey, panel, ...rig.rkRows, ...rig.rkArrows);

  const mainBadge = rig._registerBadge("RECOVERY CONTRACT", "primary");
  mainBadge.sprite.position.set(0, -0.3, 0.4);
  const jobBadge = rig._registerBadge("SWAP CONTROLLERS ONLY", "secondary");
  jobBadge.sprite.position.set(0, -0.9, 0.3);
  rig.recoveryScopeGroup.add(mainBadge.sprite, jobBadge.sprite);
  rig.recoveryScopeBadges = [
    { badge: mainBadge, defaultText: "RECOVERY CONTRACT" },
    { badge: jobBadge, defaultText: "SWAP CONTROLLERS ONLY" },
  ];
}

export const parts = [
  { name: "RecoveryKeyScope", group: "recoveryScopeGroup", build: buildRecoveryKeyScope },
];

export const entries = {
  RECOVERY_KEY_SCOPE: {
    category: "lukso",
    summary: "A dark, sleeping key beside a panel of five permission switches; only the two that swap controllers are on.",
    params: [
      `${BADGE_NOTE}. label: "RECOVERY CONTRACT"; labels: "SWAP CONTROLLERS ONLY"`,
    ],
    update(rig, { u, t, params }) {
      rig.recoveryScopeGroup.visible = true;
      rig._applyBadgeOverrides(rig.recoveryScopeBadges, params);

      rig.rkKey.scale.setScalar(pop(u / 0.18));
      // It sleeps: a slow breath on the spark, no other movement.
      rig.rkSpark.scale.setScalar(0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.6)));

      // The switches come in one by one, all dark; the two swap switches then flip on, last.
      rig.rkRows.forEach((row, i) => {
        row.scale.setScalar(pop((u - 0.2 - i * 0.07) / 0.1));
        const { on, knob } = row.userData;
        const flip = on ? easeInOutCubic((u - 0.62 - i * 0.08) / 0.12) : 0;
        knob.position.x = THREE.MathUtils.lerp(0.3, 0.6, flip);
        knob.material = flip > 0.5 ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        row.userData.name.material = flip > 0.5 ? rig.tintMat(SURFACE_GLOW) : rig.obsidianMat;
      });
      rig.rkArrows.forEach((a, k) => {
        a.scale.setScalar(pop((u - 0.78 - k * 0.06) / 0.1));
        a.rotation.z = 0;
      });
    },
  },
};
