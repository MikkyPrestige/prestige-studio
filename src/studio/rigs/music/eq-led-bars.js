import * as THREE from "three";
import { SOLID_LIT } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.94;

// Classic LED equaliser: columns of segments that light up from the bottom.
const COLS = 10;
const WIDE_COLS = 20;
const ROWS = 8;
const GAP_X = 0.34;
const GAP_Y = 0.4;
export const LED_FILL = 1.5; // glow brightness of a filled segment (the peak segment uses SOLID_LIT)

function buildEqLedBars(rig) {
  rig.eqLedGroup.visible = false;
  rig.eqLedGroup.scale.setScalar(FIT);
  const geo = new THREE.BoxGeometry(0.26, 0.3, 0.2);
  const cols = [];
  for (let c = 0; c < WIDE_COLS; c++) {
    const segs = [];
    for (let r = 0; r < ROWS; r++) {
      const m = new THREE.Mesh(geo, rig.obsidianMat);
      m.add(rig.barEdges(geo));
      m.position.set((c - (COLS - 1) / 2) * GAP_X, (r - (ROWS - 1) / 2) * GAP_Y, 0);
      rig.eqLedGroup.add(m);
      segs.push(m);
    }
    cols.push(segs);
  }
  rig.eqLed = { cols: cols.slice(0, COLS), extra: cols.slice(COLS) };
}

export const parts = [{ name: "EqLedBars", group: "eqLedGroup", build: buildEqLedBars }];

export const entries = {
  EQ_LED_BARS: {
    category: "music",
    summary: "Ten columns of LED segments that fill from the bottom in a rich pink, each with a brighter peak segment that falls back slowly. With audio loaded they follow its loudness; without, they run a synthetic pattern.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.eqLedGroup.visible = true;
      const all = [...rig.eqLed.cols, ...rig.eqLed.extra];
      const count = rig.wide ? WIDE_COLS : COLS;
      all.forEach((segs, c) => segs.forEach((m) => {
        m.visible = c < count;
        m.position.x = (c - (count - 1) / 2) * GAP_X;
      }));
      const level = (c, tm) => {
        // one loudness for every column, so give each its own movement on top
        const sway = 0.55 + 0.45 * Math.abs(Math.sin(tm * (2.1 + c * 0.37) + c * 1.9));
        return energyAt
          ? Math.min(1, energyAt(tm - Math.abs(c - (count - 1) / 2) * 0.03) * 1.15 * sway)
          : Math.abs(Math.sin(tm * (2.6 + c * 0.41) + c * 0.9)) * sway;
      };
      all.slice(0, count).forEach((segs, c) => {
        const now = level(c, energyAt ? time : t);
        const lit = Math.round(now * ROWS);
        // peak: the highest recent level, dropping a little for each older sample
        let peak = now;
        for (let k = 1; k <= 8; k++) peak = Math.max(peak, level(c, (energyAt ? time : t) - k * 0.07) - k * 0.07);
        const peakRow = Math.min(ROWS - 1, Math.round(peak * ROWS));
        segs.forEach((m, r) => {
          // the peak segment stays the brightest; the filled ones are a richer, less washed-out pink
          m.material = r === peakRow ? rig.tintMat(SOLID_LIT) : r < lit ? rig.tintMat(LED_FILL) : rig.obsidianMat;
        });
      });
    },
  },
};
