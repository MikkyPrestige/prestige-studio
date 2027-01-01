import * as THREE from "three";
import { moodRig, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";

const rig = moodRig(
  "TILTING_ROOM",
  "A room of frames that leans one way and snaps back on the beat, further in loud parts. For a hard verse or a drop.",
  (rig, g, wide) => {
    const w = wide ? 3.4 : 1.35;
    const room = new THREE.Group();
    room.position.y = 0.52;
    g.add(room);
    const frames = times(4, (i) => {
      const s = 1 - i * 0.22;
      const frame = new THREE.Group();
      addPath(rig, frame, [[-w * s, 1.18 * s], [w * s, 1.18 * s], [w * s, -1.18 * s], [-w * s, -1.18 * s], [-w * s, 1.18 * s]], 6 - i, i > 1, -i * 0.25);
      room.add(frame);
      return frame;
    });
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) addPath(rig, room, [[x * w, y * 1.18], [x * w * 0.34, y * 1.18 * 0.34]], 2, true, -0.4);
    return { frames };
  },
  ({ frames }, { local }, level) => {
    const lean = Math.sin(local * 2.6) * (0.08 + 0.2 * level);
    frames.forEach((f, i) => { f.rotation.z = lean * (1 + i * 0.6); });
  },
);

export const { parts, entries } = rig;
