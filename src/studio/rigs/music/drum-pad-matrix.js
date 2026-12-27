import * as THREE from "three";
import { SOLID_LIT } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.95;

// A 4x4 drum machine. A playhead steps through the pads; armed pads pop when it lands.
const N = 4;
const WIDE_COLS = N * 2; // wide video: a second block beside the first
const GAP = 0.82;
const DECAY = 1; // how fast a hit fades, per step
export const ARMED_REST = 0.6; // glow brightness of an armed pad at rest
const ARMED = [0, 3, 4, 7, 8, 10, 12, 13, 15]; // the pattern (pad index, row by row from the top)

function buildDrumPadMatrix(rig) {
  rig.drumGroup.visible = false;
  rig.drumGroup.scale.setScalar(FIT);
  const geo = new THREE.BoxGeometry(0.7, 0.7, 0.2);
  const pads = [];
  for (let i = 0; i < N * N * 2; i++) {
    const armed = ARMED.includes(i % (N * N)); // the second block repeats the pattern
    const m = new THREE.Mesh(geo, rig.obsidianMat);
    m.add(rig.bodyEdges(geo, !armed));
    rig.drumGroup.add(m);
    pads.push({ m, armed });
  }
  rig.drum = { pads: pads.slice(0, N * N), extra: pads.slice(N * N) };
}

export const parts = [{ name: "DrumPadMatrix", group: "drumGroup", build: buildDrumPadMatrix }];

export const entries = {
  DRUM_PAD_MATRIX: {
    category: "music",
    summary: "A 4x4 drum machine: a playhead steps through sixteen pads. The nine armed pads keep a dim fill so the pattern reads, and light up and pop when the playhead lands. With audio loaded, harder hits pop higher.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.drumGroup.visible = true;
      const bpm = Math.min(200, Math.max(40, Number(params.bpm) || 96));
      const steps = t * (bpm / 60) * 4; // sixteenth notes
      const cols = rig.wide ? WIDE_COLS : N;
      const total = cols * N;
      const head = Math.floor(steps) % total;
      const gain = energyAt ? 0.6 + 0.8 * energyAt(time) : 1;
      [...rig.drum.pads, ...rig.drum.extra].forEach(({ m, armed }, n) => {
        const block = Math.floor(n / (N * N));
        const row = Math.floor((n % (N * N)) / N);
        const col = (n % N) + block * N;
        m.visible = col < cols;
        m.position.x = (col - (cols - 1) / 2) * GAP;
        m.position.y = ((N - 1) / 2 - row) * GAP;
        const i = row * cols + col; // the pad's place in the playhead's path
        // steps since the playhead was last here
        const since = (((head - i) % total) + total) % total + (steps % 1);
        const hit = armed ? Math.exp(-since * DECAY) * gain : 0;
        const onHead = i === head;
        // an armed pad keeps a dim fill so the whole pattern can be read; the hit lights it fully
        m.material = armed ? (hit > 0.35 || onHead ? rig.tintMat(SOLID_LIT) : rig.tintMat(ARMED_REST)) : rig.obsidianMat;
        m.scale.z = 1 + hit * 1.6;
        m.position.z = hit * 0.18 + (onHead ? 0.04 : 0);
      });
    },
  },
};
