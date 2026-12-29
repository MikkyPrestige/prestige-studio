import * as THREE from "three";
import { addPath, beatLevel, clamp01, makeConfetti, roundRect } from "../party-kit.js";
import { SOLID_LIT } from "../../stage-constants.js";

// A year on one page: twelve months fill in, each with its tick, until none is
// left empty.
function buildYearCalendar(rig) {
  rig.yearGroup.visible = false;
  const g = rig.yearGroup;
  addPath(rig, g, roundRect(0, 0.1, 2.8, 3.6, 0.2), 6);
  addPath(rig, g, [[-1.4, 1.35], [1.4, 1.35]], 5);
  for (const x of [-0.8, 0.8]) addPath(rig, g, [[x, 2.12], [x, 1.68]], 9);
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = new THREE.Group();
    month.position.set(-0.86 + (i % 3) * 0.86, 0.86 - Math.floor(i / 3) * 0.66, 0);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.5), rig.obsidianMat);
    month.add(fill);
    addPath(rig, month, roundRect(0, 0, 0.72, 0.56, 0.08), 3, false, 0.02);
    const tick = new THREE.Group();
    addPath(rig, tick, [[-0.17, 0.01], [-0.05, -0.12], [0.19, 0.14]], 7);
    tick.position.z = 0.04;
    month.add(tick);
    g.add(month);
    return { month, fill, tick };
  });
  rig.year = { months, confetti: makeConfetti(rig, g, 30) };
}

export const parts = [{ name: "YearCalendar", group: "yearGroup", build: buildYearCalendar }];

export const entries = {
  YEAR_CALENDAR: {
    category: "music",
    summary: "A calendar page of twelve months that light up and get ticked one after another until the year is full, then paper falls. For a year in review.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.yearGroup.visible = true;
      const level = beatLevel(ctx);
      const { months, confetti } = rig.year;
      const done = clamp01(u / 0.75) * 12;
      months.forEach(({ month, fill, tick }, i) => {
        const p = clamp01(done - i);
        const lit = p >= 1;
        fill.material = lit ? rig.tintMat(i === Math.floor(t * 4) % 12 ? SOLID_LIT : 0.55) : rig.obsidianMat;
        tick.visible = p > 0.3;
        month.scale.setScalar(1 + 0.18 * Math.sin(p * Math.PI) + (lit ? 0.03 * level : 0));
      });
      confetti(t, clamp01((u - 0.75) / 0.1));
    },
  },
};
