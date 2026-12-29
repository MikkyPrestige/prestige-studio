import * as THREE from "three";
import { addPath, beatLevel, clamp01, makeConfetti, roundRect } from "../party-kit.js";
import { fatPath, pathPositions } from "../fat-path.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// A runner's lap: a bright trail goes once round a track, and a cup rises in the
// middle as the lap is completed.
const W = 2.7;
const H = 3.5;
const TRAIL = 40;

// a point on the track, s from 0 to 1, starting at the bottom middle
function onTrack(s) {
  const r = W / 2;
  const straight = H - W;
  const arc = Math.PI * r;
  const total = 2 * straight + 2 * arc;
  let d = ((((s % 1) + 1) % 1) * total + arc / 2) % total;
  const cy = 0.1;
  if (d < arc) { const a = Math.PI + (d / arc) * Math.PI; return [Math.cos(a) * r, cy - straight / 2 + Math.sin(a) * r]; }
  d -= arc;
  if (d < straight) return [r, cy - straight / 2 + d];
  d -= straight;
  if (d < arc) { const a = (d / arc) * Math.PI; return [Math.cos(a) * r, cy + straight / 2 + Math.sin(a) * r]; }
  d -= arc;
  return [-r, cy + straight / 2 - d];
}

const trail = (head) => Array.from({ length: TRAIL + 1 }, (_, i) => onTrack(head - 0.22 + (i / TRAIL) * 0.22));

function buildVictoryLap(rig) {
  rig.lapGroup.visible = false;
  const g = rig.lapGroup;
  addPath(rig, g, Array.from({ length: 121 }, (_, i) => onTrack(i / 120)), 3, true);
  const tail = fatPath(rig, trail(0), 11);
  g.add(tail);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 12), rig.tintMat(LIT_GLOW));
  g.add(head);
  const cup = new THREE.Group();
  const bowl = [[-0.55, 0.6], [-0.5, 0.1], [-0.32, -0.2], [-0.09, -0.33], [-0.09, -0.62], [-0.36, -0.72], [-0.36, -0.86], [0.36, -0.86], [0.36, -0.72], [0.09, -0.62], [0.09, -0.33], [0.32, -0.2], [0.5, 0.1], [0.55, 0.6], [-0.55, 0.6]];
  addPath(rig, cup, bowl, 6);
  for (const side of [-1, 1]) addPath(rig, cup, [[side * 0.54, 0.46], [side * 0.82, 0.42], [side * 0.76, 0.08], [side * 0.45, -0.02]], 5);
  const shine = new THREE.Mesh(new THREE.CircleGeometry(0.17, 5), rig.tintMat(SURFACE_GLOW));
  shine.position.set(0, 0.2, 0.02);
  cup.add(shine);
  g.add(cup);
  rig.lap = { tail, head, cup, shine, confetti: makeConfetti(rig, g, 34, 1.2) };
}

export const parts = [{ name: "VictoryLap", group: "lapGroup", build: buildVictoryLap }];

export const entries = {
  VICTORY_LAP: {
    category: "music",
    summary: "A bright trail runs one lap of a track while a cup rises in the middle, and paper falls when the lap is done. For a win, a milestone or a finished year.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.lapGroup.visible = true;
      const level = beatLevel(ctx);
      const { tail, head, cup, shine, confetti } = rig.lap;
      const s = clamp01(u / 0.72);
      tail.geometry.setPositions(pathPositions(trail(s)));
      head.position.set(...onTrack(s), 0.05);
      head.scale.setScalar(0.85 + 0.5 * level);
      const up = clamp01((u - 0.15) / 0.55);
      cup.position.y = -0.45 + 0.55 * up;
      cup.scale.setScalar(0.75 + 0.35 * up + 0.05 * level);
      shine.rotation.z = t * 1.5;
      confetti(t, clamp01((u - 0.62) / 0.15));
    },
  },
};
