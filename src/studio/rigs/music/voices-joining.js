import * as THREE from "three";
import { moodRig, reshape, frac, times } from "../mood-kit.js";
import { addPath } from "../party-kit.js";
import { addMesh, ellipse } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

const rig = moodRig(
  "VOICES_JOINING",
  "Many separate voices running together into one strong wave. For community, a choir or a shared chorus.",
  (rig, g, wide) => {
    const w = wide ? 3.7 : 1.5;
    const join = -w * 0.15;
    const feeds = times(5, (i) => {
      const y = 1.55 - i * 0.5;
      addPath(rig, g, ellipse(-w, y, 0.09), 5);
      addPath(rig, g, times(17, (k) => {
        const f = k / 16;
        return [-w + 0.09 + (join + w - 0.09) * f, y + (0.55 - y) * f * f * (3 - 2 * f)];
      }), 3, true);
      return { y, dot: addMesh(g, new THREE.SphereGeometry(0.07, 12, 10), rig.tintMat(LIT_GLOW)) };
    });
    const wave = addPath(rig, g, times(49, (k) => [join + ((w - join) * k) / 48, 0.55]), 7);
    return { feeds, wave, join, w };
  },
  ({ feeds, wave, join, w }, { t }, level) => {
    feeds.forEach(({ y, dot }, i) => {
      const f = frac(t * 0.55 + i * 0.23);
      dot.position.set(-w + (join + w) * f, y + (0.55 - y) * f * f * (3 - 2 * f), 0.05);
    });
    reshape(wave, times(49, (k) => [join + ((w - join) * k) / 48, 0.55 + Math.sin(k * 1.15 - t * 9) * Math.sin((Math.PI * k) / 48) * (0.2 + 0.75 * level)]));
  },
);

export const { parts, entries } = rig;
