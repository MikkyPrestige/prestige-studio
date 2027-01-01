import * as THREE from "three";
import { moodRig, times } from "../mood-kit.js";
import { addPath, roundRect } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";

const rig = moodRig(
  "MORNING_WINDOW",
  "A window as the morning comes: the sun climbs behind it and light falls across the room.",
  (rig, g, wide) => {
    const x = wide ? -1.3 : -0.35;
    const room = new THREE.Group();
    room.position.x = x;
    g.add(room);
    addPath(rig, room, roundRect(0, 0.6, 1.55, 2.1, 0.06), 8);
    addPath(rig, room, [[0, -0.45], [0, 1.65]], 4);
    addPath(rig, room, [[-0.77, 0.6], [0.77, 0.6]], 4);
    addPath(rig, room, [[-1.0, -0.55], [1.0, -0.55]], 9);
    const sun = new THREE.Group();
    room.add(sun);
    addPath(rig, sun, ellipse(0, 0, 0.22), 6);
    times(8, (i) => {
      const a = (i / 8) * Math.PI * 2;
      addPath(rig, sun, [[Math.cos(a) * 0.3, Math.sin(a) * 0.3], [Math.cos(a) * 0.4, Math.sin(a) * 0.4]], 3);
    });
    const reach = wide ? 4.4 : 1.7;
    const light = times(4, (i) => addPath(rig, room, [[0.82, 1.5 - i * 0.6], [0.82 + reach, 1.05 - i * 0.7]], 3, i % 2 === 1));
    return { sun, light };
  },
  ({ sun, light }, { t, local }, level) => {
    sun.position.set(0.4, 0.75 + Math.min(1, local / 3) * 0.45, -0.2);
    sun.rotation.z = t * 0.3;
    sun.scale.setScalar(1 + 0.12 * level);
    light.forEach((line, i) => { line.visible = local > 0.4 + i * 0.3; });
  },
);

export const { parts, entries } = rig;
