import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.86;

// A scope screen with a graticule and a live trace. The trace is drawn fresh
// from the time on every frame, so scrubbing and export match the preview.
const W = 3.3;
const H = 2.6;
const POINTS = 96;

function segments(rig, positions, width, muted) {
  const lines = new LineSegments2(new LineSegmentsGeometry().setPositions(positions), rig.fatMaterial(width, muted));
  lines.frustumCulled = false;
  return lines;
}

function buildOscilloscope(rig) {
  rig.scopeGroup.visible = false;
  rig.scopeGroup.scale.setScalar(FIT);
  const frameGeo = new THREE.BoxGeometry(W + 0.3, H + 0.3, 0.12);
  const frame = new THREE.Mesh(frameGeo, rig.obsidianMat);
  frame.add(rig.bodyEdges(frameGeo));
  frame.position.z = -0.1;
  // graticule: 8 x 6 divisions, drawn grey
  const grid = [];
  for (let i = 0; i <= 8; i++) grid.push(-W / 2 + (i * W) / 8, -H / 2, 0, -W / 2 + (i * W) / 8, H / 2, 0);
  for (let j = 0; j <= 6; j++) grid.push(-W / 2, -H / 2 + (j * H) / 6, 0, W / 2, -H / 2 + (j * H) / 6, 0);
  const graticule = segments(rig, new Float32Array(grid), 2, true);
  const trace = segments(rig, new Float32Array((POINTS - 1) * 6), 4, false);
  trace.position.z = 0.03;
  rig.scopeGroup.add(frame, graticule, trace);
  rig.scope = { trace };
}

/** The trace's points for a moment in time: an array of x,y,z start/end pairs. */
export function scopeTrace(t, time, energyAt) {
  const pos = new Float32Array((POINTS - 1) * 6);
  const pts = [];
  for (let i = 0; i < POINTS; i++) {
    const f = i / (POINTS - 1);
    const x = -W / 2 + f * W;
    // the left of the screen shows older audio, the right the newest
    const amp = energyAt ? Math.min(1, energyAt(time - (1 - f) * 0.35) * 1.3) : 0.55 + 0.25 * Math.sin(t * 1.3);
    const wave = (Math.sin(f * 22 + t * 7) + 0.5 * Math.sin(f * 47 - t * 11)) / 1.5;
    pts.push([x, wave * amp * (H / 2 - 0.1)]);
  }
  for (let i = 0; i < POINTS - 1; i++) {
    pos.set([pts[i][0], pts[i][1], 0, pts[i + 1][0], pts[i + 1][1], 0], i * 6);
  }
  return pos;
}

export const parts = [{ name: "Oscilloscope", group: "scopeGroup", build: buildOscilloscope }];

export const entries = {
  OSCILLOSCOPE: {
    category: "music",
    summary: "A scope screen with a grey graticule and a thick live trace. The trace gets taller with the loudness (older audio to the left, the newest on the right); without audio it is a steady synthetic wave.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.scopeGroup.visible = true;
      rig.scope.trace.geometry.setPositions(scopeTrace(t, time, energyAt));
    },
  },
};
