import * as THREE from "three";
import { addPath, beatLevel } from "../party-kit.js";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// Sparklers drawing loops of light, the way people wave them on the last night.

function buildSparklerTrails(rig) {
  rig.sparklerTrailsGroup.visible = false;
  rig.sparklerTrails = twoShapes(rig.sparklerTrailsGroup, (g, wide) => {
    const half = wide ? 3.4 : 1.2;
    const paths = (wide ? [[-2.3, 0.3, 0.95, 1.0, 0], [0, 0.15, 1.05, 1.15, 2.1], [2.3, 0.3, 0.95, 1.0, 4.2]] : [[0, 0.75, 1.15, 0.75, 0], [0, -0.55, 1.15, 0.65, 3.1]])
      .map(([cx, cy, rx, ry, phase]) => {
        const at = (a) => [cx + Math.sin(a + phase) * rx, cy + Math.sin(2 * (a + phase)) * ry * 0.55];
        const dots = Array.from({ length: 30 }, (_, i) => {
          const dot = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), rig.tintMat(i < 6 ? LIT_GLOW : SURFACE_GLOW));
          g.add(dot);
          return dot;
        });
        const star = new THREE.Group();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          addPath(rig, star, [[Math.cos(a) * 0.14, Math.sin(a) * 0.14], [Math.cos(a) * (i % 2 ? 0.3 : 0.44), Math.sin(a) * (i % 2 ? 0.3 : 0.44)]], 5);
        }
        g.add(star);
        return { at, dots, star, phase };
      });
    const stars = Array.from({ length: wide ? 16 : 9 }, (_, i) => {
      const star = new THREE.Mesh(new THREE.CircleGeometry(0.06, 4), rig.tintMat(SURFACE_GLOW));
      star.position.set(((i * 0.618) % 1 * 2 - 1) * (half + 0.2), -1.1 + ((i * 0.377) % 1) * 2.8, -0.3);
      g.add(star);
      return star;
    });
    return { paths, stars };
  });
}

export const parts = [{ name: "SparklerTrails", group: "sparklerTrailsGroup", build: buildSparklerTrails }];

export const entries = {
  SPARKLER_TRAILS: {
    category: "music",
    summary: "Sparklers trace loops of light across the frame and throw sparks from their tips. For new year, night parties and outros.",
    params: [],
    update(rig, ctx) {
      rig.sparklerTrailsGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.sparklerTrails);
      const { t } = ctx;
      s.paths.forEach(({ at, dots, star, phase }) => {
        const head = t * 3.1;
        dots.forEach((dot, i) => {
          dot.position.set(...at(head - i * 0.075), 0);
          dot.scale.setScalar(Math.max(0.08, (1 - i / dots.length) * (1 + 0.5 * level)));
        });
        star.position.set(...at(head), 0.1);
        star.rotation.z = t * 7 + phase;
        star.scale.setScalar(0.7 + 0.6 * level + 0.15 * Math.sin(t * 23 + phase));
      });
      s.stars.forEach((star, i) => star.scale.setScalar(0.5 + Math.abs(Math.sin(t * 3 + i * 1.9)) * (0.8 + level)));
    },
  },
};
