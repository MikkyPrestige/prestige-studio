import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";

/** Segment start/end pairs (x,y,z each) joining [x, y] points in order. */
export function pathPositions(points) {
  const pos = new Float32Array(Math.max(0, points.length - 1) * 6);
  for (let i = 0; i + 1 < points.length; i++) pos.set([points[i][0], points[i][1], 0, points[i + 1][0], points[i + 1][1], 0], i * 6);
  return pos;
}

/**
 * A thick line through `points`. To move it, call
 * line.geometry.setPositions(pathPositions(next)) with the same number of points.
 */
export function fatPath(rig, points, width = 4, muted = false) {
  const line = new LineSegments2(new LineSegmentsGeometry().setPositions(pathPositions(points)), rig.fatMaterial(width, muted));
  line.frustumCulled = false;
  return line;
}
