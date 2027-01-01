import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { addMesh, ellipse } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "LINKED_GLOBE",
  "A turning globe with points on it joining up. For a worldwide release or a community reaching out.",
  (rig, g, wide) => {
    const globe = new THREE.Group();
    globe.position.y = 0.5;
    g.add(globe);
    const r = 1.25;
    addPath(rig, globe, ellipse(0, 0, r), 7);
    for (const y of [-0.6, 0, 0.6]) addPath(rig, globe, [[-Math.sqrt(r * r - y * y), y], [Math.sqrt(r * r - y * y), y]], 2, true);
    const meridians = times(4, () => addPath(rig, globe, ellipse(0, 0, r), 2, true));
    const spots = [[-0.6, 0.7], [0.5, 0.55], [0.85, -0.25], [-0.1, -0.15], [-0.75, -0.45], [0.15, -0.85]];
    spots.forEach(([x, y]) => addMesh(globe, new THREE.SphereGeometry(0.075, 12, 10), rig.tintMat(LIT_GLOW), x, y, 0.1));
    const links = spots.map(([x, y], i) => {
      const [bx, by] = spots[(i + 1) % spots.length];
      return addPath(rig, globe, [[x, y], [(x + bx) * 0.56, (y + by) * 0.56 + 0.08], [bx, by]], 4, false, 0.1);
    });
    const orbit = !wide ? [] : times(3, (i) => addPath(rig, globe, ellipse(0, 0, 1.9 + i * 0.7, 0.45 + i * 0.16), 3, true));
    return { meridians, links, orbit };
  },
  ({ meridians, links, orbit }, { t, local }, level) => {
    meridians.forEach((m, i) => { m.scale.x = Math.abs(Math.cos(t * 0.6 + (i * Math.PI) / 4)) * 0.98 + 0.02; });
    links.forEach((line, i) => { line.visible = local > i * 0.3 && frac(t * 0.4 + i * 0.17) < 0.6 + 0.4 * level; });
    orbit.forEach((o, i) => { o.rotation.z = Math.sin(t * 0.5 + i) * 0.12; });
  },
);

export const { parts, entries } = rig;
