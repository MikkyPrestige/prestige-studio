// Small helpers for the rigs that are built twice: one layout for a tall
// frame and one for a wide one.
import * as THREE from "three";
import { fatPath } from "./fat-path.js";

/** Builds `make(group, wide)` for both shapes and returns what each call returned. */
export function twoShapes(parent, make) {
  const [tall, wide] = [false, true].map((isWide) => {
    const group = new THREE.Group();
    parent.add(group);
    return { group, ...make(group, isWide) };
  });
  return { tall, wide };
}

/** The layout for this frame, with the other one hidden. */
export function shapeFor(rig, shapes) {
  shapes.tall.group.visible = !rig.wide;
  shapes.wide.group.visible = !!rig.wide;
  return rig.wide ? shapes.wide : shapes.tall;
}

export const ellipse = (cx, cy, rx, ry = rx, n = 64) =>
  Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry]);

export function addLine(rig, parent, points, width = 4, muted = false, z = 0) {
  const line = fatPath(rig, points, width, muted);
  line.position.z = z;
  parent.add(line);
  return line;
}

export function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export const bpmOf = (params) => Math.min(200, Math.max(40, Number(params.bpm) || 96));
export const mod = (v, m) => ((v % m) + m) % m;
