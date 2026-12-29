import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { fatPath, pathPositions } from "../fat-path.js";
import { LIT_GLOW, SOLID_LIT } from "../../stage-constants.js";

// Seven days tick past in a ring, then the arrow comes round to the start: one
// week gone, and right back again.
const R = 1.2;
const at = (f, r = R) => [Math.sin(f * Math.PI * 2) * r, 0.15 + Math.cos(f * Math.PI * 2) * r];
const sweep = (to) => Array.from({ length: 49 }, (_, i) => at((i / 48) * to, 0.72));

function buildWeekLoop(rig) {
  rig.weekGroup.visible = false;
  const g = rig.weekGroup;
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new THREE.Group();
    day.position.set(...at(i / 7), 0);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), rig.obsidianMat);
    day.add(fill);
    addPath(rig, day, roundRect(0, 0, 0.54, 0.54, 0.12), 4, false, 0.02);
    g.add(day);
    return { day, fill };
  });
  const arc = fatPath(rig, sweep(0.01), 9);
  const tip = new THREE.Group();
  addPath(rig, tip, [[-0.24, 0.17], [0, 0], [-0.24, -0.17]], 9);
  const centre = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), rig.tintMat(LIT_GLOW));
  centre.position.set(0, 0.15, 0);
  g.add(arc, tip, centre);
  rig.week = { days, arc, tip, centre };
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
      const { days, arc, tip, centre } = rig.week;
      // one full week, then a fast second start
      const f = u < 0.72 ? u / 0.72 : ((u - 0.72) / 0.28) * 0.45;
      const to = Math.max(0.01, Math.min(1, f));
      arc.geometry.setPositions(pathPositions(sweep(to)));
      tip.position.set(...at(to, 0.72), 0.02);
      tip.rotation.z = -to * Math.PI * 2;
      days.forEach(({ day, fill }, i) => {
        const lit = to * 7 >= i + 0.2;
        fill.material = lit ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        day.scale.setScalar(1 + (lit ? 0.3 * clamp01(1 - (to * 7 - i - 0.2)) : 0));
      });
      centre.scale.setScalar(0.8 + 0.9 * level);
    },
  },
};
