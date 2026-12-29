// Small shapes and timing shared by the rigs that tell a song's story (the
// bell, the group chat, the calendar and so on). Pure geometry, no state.
import * as THREE from "three";
import { fatPath } from "./fat-path.js";

export const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** A closed rounded rectangle centred on (cx, cy), as points for a thick line. */
export function roundRect(cx, cy, w, h, r = 0.1, n = 5) {
  const k = Math.min(r, w / 2, h / 2);
  const corner = (x, y, from) => Array.from({ length: n + 1 }, (_, i) => {
    const a = from + (i / n) * (Math.PI / 2);
    return [x + Math.cos(a) * k, y + Math.sin(a) * k];
  });
  const x = w / 2 - k;
  const y = h / 2 - k;
  const pts = [...corner(cx + x, cy + y, 0), ...corner(cx - x, cy + y, Math.PI / 2), ...corner(cx - x, cy - y, Math.PI), ...corner(cx + x, cy - y, Math.PI * 1.5)];
  return [...pts, pts[0]];
}

/** How hard the song hits now: the audio's loudness, or a steady beat without it. */
export function beatLevel({ t, time, energyAt }) {
  return energyAt ? clamp01(energyAt(time) * 1.2) : 0.3 + 0.5 * Math.pow(Math.abs(Math.sin(t * Math.PI * 1.75)), 4);
}

/** Paper pieces that fall forever, spread over `half` each side of the middle. */
export function makeConfetti(rig, parent, count, half = 1.45) {
  const geo = new THREE.PlaneGeometry(0.07, 0.14);
  const rnd = (i, k) => (Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1;
  const pieces = Array.from({ length: count }, (_, i) => {
    const mesh = new THREE.Mesh(geo, rig.tintMat(i % 3 === 0 ? 1.8 : 1.0));
    parent.add(mesh);
    return { mesh, x: (Math.abs(rnd(i, 1)) * 2 - 1) * half, phase: Math.abs(rnd(i, 2)), speed: 0.16 + 0.14 * Math.abs(rnd(i, 3)), turn: 2 + 4 * Math.abs(rnd(i, 4)) };
  });
  return (t, amount = 1) => pieces.forEach(({ mesh, x, phase, speed, turn }, i) => {
    const f = (phase + t * speed) % 1;
    mesh.visible = i < count * amount;
    mesh.position.set(x + 0.12 * Math.sin(t * turn + i), 2.3 - f * 4.1, -0.3);
    mesh.rotation.set(t * turn * 0.7, 0, t * turn + i);
  });
}

export const addPath = (rig, parent, points, width = 4, muted = false, z = 0) => {
  const line = fatPath(rig, points, width, muted);
  line.position.z = z;
  parent.add(line);
  return line;
};
