import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP5 removal: send the whole balance of a token and its entry leaves the list. Every chip carries three balance
// segments. Three packets rise out of the profile one after another, each draining one segment of the middle chip,
// rightmost first. At zero a ring "0" shows where the balance was, then the chip shrinks away. The other chips stay
// as they are, and the list does not close up: the docs do not say how the indexes move.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const PROFILE_X = -0.95;
const LIST_X = 0.7;
const ROW_Y = [1.75, 1.4, 1.05];
const MID_Y = ROW_Y[1];
const TARGET = 1;
const SEG_X = [0.06, 0.15, 0.24];
const RUN = [[0.3, 0.42], [0.42, 0.54], [0.54, 0.66]];
const ZERO = RUN[2][0] + 0.04;
const GONE = [0.74, 0.86];
const TOP_Y = 2.05;

function buildEntryRemoved(rig) {
  rig.entryRemovedGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.62, 0.66, 0.16);
  rig.ermProfile = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.ermProfile.add(rig.bodyEdges(blockGeo));
  const core = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow);
  core.position.z = 0.12;
  rig.ermProfile.add(core);
  rig.ermProfile.position.set(PROFILE_X, MID_Y, 0);

  const frameGeo = new THREE.BoxGeometry(0.86, ROW_Y[0] - ROW_Y[2] + 0.4, 0.05);
  rig.ermFrame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  rig.ermFrame.add(rig.bodyEdges(frameGeo));
  rig.ermFrame.position.set(LIST_X, MID_Y, -0.05);

  const x0 = PROFILE_X + 0.36;
  const x1 = LIST_X - 0.46;
  rig.ermRail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lit);
  rig.ermRail.scale.x = x1 - x0;
  rig.ermRail.position.set((x0 + x1) / 2, MID_Y, -0.02);

  const chipGeo = new THREE.BoxGeometry(0.66, 0.2, 0.05);
  rig.ermChips = ROW_Y.map((y, i) => {
    const chip = new THREE.Mesh(chipGeo, rig.obsidianMat);
    chip.add(rig.bodyEdges(chipGeo));
    const mark = i === 1
      ? new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lit)
      : new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 14), lit);
    mark.position.set(-0.24, 0, 0.04);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.03), lit);
    bar.position.set(-0.07, 0, 0.04);
    chip.add(mark, bar);
    chip.userData.segs = SEG_X.map((x) => {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.03), lit);
      seg.position.set(x, 0, 0.04);
      chip.add(seg);
      return seg;
    });
    chip.position.set(LIST_X, y, 0.02);
    return chip;
  });
  // The zero: a ring where the balance segments were.
  rig.ermZero = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 8, 16), lit);
  rig.ermZero.position.set(0.15, 0, 0.05);
  rig.ermChips[TARGET].add(rig.ermZero);

  rig.ermPackets = RUN.map(() => new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), lit));

  rig.entryRemovedGroup.add(rig.ermProfile, rig.ermFrame, rig.ermRail, ...rig.ermChips, ...rig.ermPackets);

  const mainBadge = rig._registerBadge("BALANCE ZERO", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("ENTRY REMOVED", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.entryRemovedGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.entryRemovedBadges = [
    { badge: mainBadge, defaultText: "BALANCE ZERO" },
    { badge: subBadge, defaultText: "ENTRY REMOVED" },
  ];
}

export const parts = [
  { name: "EntryRemoved", group: "entryRemovedGroup", build: buildEntryRemoved },
];

export const entries = {
  ENTRY_REMOVED: {
    category: "lukso",
    summary: "A profile block linked to a list of three chips, each with three balance segments. Three packets rise out of the profile one after another, each draining one segment of the middle chip. A ring zero shows, then that chip shrinks away while the other two stay put.",
    params: [
      `${BADGE_NOTE}. label: "BALANCE ZERO"; labels: "ENTRY REMOVED"`,
    ],
    update(rig, { u, t, params }) {
      rig.entryRemovedGroup.visible = true;
      rig._applyBadgeOverrides(rig.entryRemovedBadges, params);

      rig.ermProfile.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.ermFrame.scale.setScalar(pop((u - 0.08) / 0.1));
      rig.ermRail.scale.y = pop((u - 0.16) / 0.08);

      const away = 1 - easeInOutCubic(clamp01((u - GONE[0]) / (GONE[1] - GONE[0])));
      rig.ermChips.forEach((chip, i) => {
        const appear = pop((u - (0.12 + i * 0.04)) / 0.08);
        const gone = i === TARGET && u >= GONE[1];
        chip.visible = !gone;
        chip.scale.setScalar(i === TARGET ? Math.max(0.001, appear * away) : appear);
        chip.userData.segs.forEach((seg, s) => {
          // Rightmost segment drains first, as the first packet leaves.
          const drainedAt = RUN[SEG_X.length - 1 - s][0] + 0.04;
          seg.visible = i !== TARGET || u < drainedAt;
        });
      });
      rig.ermZero.visible = u >= ZERO;
      rig.ermZero.scale.setScalar(pop((u - ZERO) / 0.06));

      RUN.forEach(([a, b], k) => {
        const p = rig.ermPackets[k];
        const f = (u - a) / (b - a);
        p.visible = f > 0 && f < 1;
        if (p.visible) {
          p.position.set(PROFILE_X, lerp(MID_Y + 0.38, TOP_Y, easeInOutCubic(f)), 0.1);
          p.rotation.y = t * 4;
        }
      });
    },
  },
};
