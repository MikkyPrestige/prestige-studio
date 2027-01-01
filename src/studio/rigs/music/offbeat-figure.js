import * as THREE from "three";
import { moodRig, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";

const rig = moodRig(
  "OFFBEAT_FIGURE",
  "A head and shoulders with two echoes slipping out of step behind it, and torn lines beside them.",
  (rig, g, wide) => {
    const figure = (muted, width, z) => {
      const one = new THREE.Group();
      addPath(rig, one, ellipse(0, 0.95, 0.42, 0.48), width, muted);
      addPath(rig, one, times(17, (i) => [Math.cos(Math.PI * (1 - i / 16)) * 0.9, -1.05 + Math.sin(Math.PI * (i / 16)) * 1.35]), width, muted);
      one.position.z = z;
      g.add(one);
      return one;
    };
    const echoes = [figure(true, 3, -0.4), figure(true, 4, -0.2)];
    figure(false, 7, 0);
    const reach = wide ? 3.2 : 1.35;
    const tears = times(wide ? 10 : 6, (i) => {
      const side = i % 2 ? 1 : -1;
      const y = 1.5 - Math.floor(i / 2) * (wide ? 0.55 : 0.9);
      return addPath(rig, g, [[side * reach * 0.72, y], [side * reach, y]], 6, i % 3 === 0);
    });
    return { echoes, tears, spread: wide ? 1.3 : 0.45 };
  },
  ({ echoes, tears, spread }, { t }, level) => {
    echoes.forEach((e, i) => { e.position.x = (i ? 1 : -1) * spread * (0.4 + 0.6 * level) * (0.7 + 0.3 * Math.sin(t * 4 + i * 2)); });
    tears.forEach((line, i) => { line.visible = frac(t * 1.6 + i * 0.41) < 0.55; });
  },
);

export const { parts, entries } = rig;
