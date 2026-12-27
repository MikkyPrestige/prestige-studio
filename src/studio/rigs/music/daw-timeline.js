import * as THREE from "three";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.95;

// A DAW arrangement view: four tracks of clips and a playhead that sweeps
// left to right, looping every four bars. Clips under the playhead light up.
const W = 3.0;
const LANE_H = 0.62;
const GAP = 0.1;
const LANES = 4;
const WIDE_W = 6.2; // wide video: twice the bars of music
// each clip is [start, length] as a fraction of the loop
const CLIPS = [
  [[0.02, 0.3], [0.38, 0.2], [0.66, 0.3]],
  [[0.0, 0.18], [0.24, 0.34], [0.64, 0.2]],
  [[0.1, 0.4], [0.58, 0.14], [0.76, 0.22]],
  [[0.0, 0.26], [0.32, 0.16], [0.54, 0.4]],
];

const laneY = (lane) => ((LANES - 1) / 2 - lane) * (LANE_H + GAP);
// the second half of each lane borrows the next lane's pattern
const WIDE_CLIPS = CLIPS.map((lane, i) => [
  ...lane.map(([s, l]) => [s / 2, l / 2]),
  ...CLIPS[(i + 1) % LANES].map(([s, l]) => [0.5 + s / 2, l / 2]),
]);

function buildDaw(rig) {
  rig.dawGroup.visible = false;
  rig.dawGroup.scale.setScalar(FIT);
  const g = rig.dawGroup;
  const clips = [];
  const rows = [];
  const wideClips = new THREE.Group();
  wideClips.visible = false;
  const long = [];
  for (let lane = 0; lane < LANES; lane++) {
    const laneGeo = new THREE.BoxGeometry(W, LANE_H, 0.06);
    const row = new THREE.Mesh(laneGeo, rig.obsidianMat);
    row.add(rig.fatEdges(laneGeo, { width: 2, muted: true }));
    row.position.set(0, laneY(lane), -0.05);
    g.add(row);
    rows.push(row);
    for (const [start, len] of WIDE_CLIPS[lane]) {
      const geo = new THREE.BoxGeometry(len * WIDE_W - 0.06, LANE_H - 0.14, 0.1);
      const clip = new THREE.Mesh(geo, rig.tintMat(0.8));
      clip.position.set(-WIDE_W / 2 + (start + len / 2) * WIDE_W, laneY(lane), 0.02);
      wideClips.add(clip);
      long.push({ clip, start, len, lane });
    }
    for (const [start, len] of CLIPS[lane]) {
      const geo = new THREE.BoxGeometry(len * W - 0.06, LANE_H - 0.14, 0.1);
      const clip = new THREE.Mesh(geo, rig.tintMat(0.8));
      clip.position.set(-W / 2 + (start + len / 2) * W, laneY(lane), 0.02);
      g.add(clip);
      clips.push({ clip, start, len, lane });
    }
  }
  const headH = LANES * (LANE_H + GAP) + 0.3;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.06, headH, 0.08), rig.tintMat(SURFACE_GLOW));
  head.position.z = 0.1;
  g.add(head);
  const capGeo = new THREE.BoxGeometry(0.22, 0.16, 0.08);
  const cap = new THREE.Mesh(capGeo, rig.tintMat(SOLID_LIT));
  cap.position.set(0, headH / 2, 0.1);
  head.add(cap);
  g.add(wideClips);
  rig.daw = { clips, head, headH, rows, wideClips, long };
}

export const parts = [{ name: "DawTimeline", group: "dawGroup", build: buildDaw }];

export const entries = {
  DAW_TIMELINE: {
    category: "music",
    summary: "A DAW arrangement view: four tracks of clips and a playhead that sweeps left to right, looping every four bars. Clips under the playhead light up and grow taller with the loudness.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.dawGroup.visible = true;
      const bpm = Math.min(200, Math.max(40, Number(params.bpm) || 96));
      const width = rig.wide ? WIDE_W : W;
      const pos = ((t * (bpm / 60)) / (rig.wide ? 32 : 16)) % 1; // one loop = 4 bars, 8 in wide
      for (const row of rig.daw.rows) row.scale.x = width / W;
      for (const { clip } of rig.daw.clips) clip.visible = !rig.wide;
      rig.daw.wideClips.visible = rig.wide;
      const gain = energyAt ? energyAt(time) : 0.5 + 0.3 * Math.sin(t * 2.3);
      rig.daw.head.position.x = -width / 2 + pos * width;
      for (const { clip, start, len } of rig.wide ? rig.daw.long : rig.daw.clips) {
        const under = pos >= start && pos <= start + len;
        clip.material = under ? rig.tintMat(SOLID_LIT) : rig.tintMat(0.8);
        clip.scale.y = under ? 1 + 0.18 * gain : 1;
      }
    },
  },
};
