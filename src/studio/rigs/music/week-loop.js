import * as THREE from "three";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { fatPath, pathPositions } from "../fat-path.js";
import { LIT_GLOW, SOLID_LIT } from "../../stage-constants.js";

// Seven days tick past in a ring, then the arrow comes round to the start: one
// week gone, and right back again.
const R = 1.2;
const at = (f, r = R) => [Math.sin(f * Math.PI * 2) * r, 0.15 + Math.cos(f * Math.PI * 2) * r];
const sweep = (to) => Array.from({ length: 49 }, (_, i) => at((i / 48) * to, 0.72));

// wide: the week is a row, and the arrow runs a long loop round it
const LOOP = [...roundRect(0, 0.2, 7.3, 1.9, 0.9, 12)].reverse();
const LENGTHS = LOOP.slice(1).map((p, i) => Math.hypot(p[0] - LOOP[i][0], p[1] - LOOP[i][1]));
const TOTAL = LENGTHS.reduce((a, b) => a + b, 0);
function onLoop(f) {
  let d = f * TOTAL;
  let i = 0;
  while (i < LENGTHS.length - 1 && d > LENGTHS[i]) d -= LENGTHS[i++];
  const k = Math.min(1, d / (LENGTHS[i] || 1));
  const [a, b] = [LOOP[i], LOOP[i + 1]];
  return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
const run = (to) => Array.from({ length: 97 }, (_, i) => onLoop((i / 96) * to).at);

function buildWeekLoop(rig) {
  rig.weekGroup.visible = false;
  rig.week = twoShapes(rig.weekGroup, (g, wide) => {
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new THREE.Group();
    day.position.set(...(wide ? [(i - 3) * 0.95, 0.2] : at(i / 7)), 0);
    day.userData.size = wide ? 1.35 : 1;
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), rig.obsidianMat);
    day.add(fill);
    addPath(rig, day, roundRect(0, 0, 0.54, 0.54, 0.12), 4, false, 0.02);
    g.add(day);
    return { day, fill };
  });
  const arc = fatPath(rig, wide ? run(0.01) : sweep(0.01), 9);
  const tip = new THREE.Group();
  addPath(rig, tip, [[-0.24, 0.17], [0, 0], [-0.24, -0.17]], 9);
  const centre = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), rig.tintMat(LIT_GLOW));
  centre.position.set(0, wide ? 1.65 : 0.15, 0);
  g.add(arc, tip, centre);
  return { days, arc, tip, centre, wide };
  });
}

export const parts = [{ name: "WeekLoop", group: "weekGroup", build: buildWeekLoop }];

export const entries = {
  WEEK_LOOP: {
    category: "music",
    summary: "Seven days in a ring light up one by one while an arrow sweeps round and comes back to the start, then it all goes again. For a week passing, a comeback or a habit.",
    params: [],
    update(rig, ctx) {
      const { u } = ctx;
      rig.weekGroup.visible = true;
      const level = beatLevel(ctx);
      const { days, arc, tip, centre, wide } = shapeFor(rig, rig.week);
      // one full week, then a fast second start
      const f = u < 0.72 ? u / 0.72 : ((u - 0.72) / 0.28) * 0.45;
      const to = Math.max(0.01, Math.min(1, f));
      arc.geometry.setPositions(pathPositions(wide ? run(to) : sweep(to)));
      const end = wide ? onLoop(to) : { at: at(to, 0.72), angle: -to * Math.PI * 2 };
      tip.position.set(...end.at, 0.02);
      tip.rotation.z = end.angle;
      days.forEach(({ day, fill }, i) => {
        const lit = to * 7 >= i + 0.2;
        fill.material = lit ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        day.scale.setScalar(day.userData.size * (1 + (lit ? 0.3 * clamp01(1 - (to * 7 - i - 0.2)) : 0)));
      });
      centre.scale.setScalar(0.8 + 0.9 * level);
    },
  },
};
