import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

// Doubt circles a gem: question marks orbit it and drop away one by one as it
// starts to shine.
const MARKS = 5;

function buildTasteGem(rig) {
  rig.gemGroup.visible = false;
  rig.gem = twoShapes(rig.gemGroup, (g, wide) => {
  const gem = new THREE.Group();
  gem.position.y = 0.1;
  const geo = new THREE.OctahedronGeometry(0.82, 0);
  geo.scale(1, 1.3, 1);
  const body = new THREE.Mesh(geo, rig.tintMat(0.4));
  body.add(rig.fatEdges(geo, { width: 7 }));
  gem.add(body);
  g.add(gem);
  const marks = Array.from({ length: wide ? 9 : MARKS }, () => {
    const mark = new THREE.Group();
    addPath(rig, mark, [[-0.14, 0.14], [-0.09, 0.26], [0.05, 0.29], [0.15, 0.19], [0.13, 0.08], [0, -0.01], [0, -0.11]], 6);
    addPath(rig, mark, ellipse(0, -0.25, 0.03), 6);
    g.add(mark);
    return mark;
  });
  const rays = Array.from({ length: 12 }, (_, i) => {
    const ray = new THREE.Group();
    ray.position.y = 0.1;
    ray.rotation.z = (i / 12) * Math.PI * 2;
    addPath(rig, ray, [[0, 1.3], [0, i % 2 ? 1.52 : 1.72]], 6);
    g.add(ray);
    return ray;
  });
  const spark = new THREE.Mesh(new THREE.CircleGeometry(0.12, 4), rig.tintMat(LIT_GLOW));
  g.add(spark);
  const sides = !wide ? [] : [-2.45, 2.45].map((x) => {
    const copy = gem.clone();
    copy.position.x = x;
    g.add(copy);
    return copy;
  });
  return { gem, marks, rays, spark, sides, orbit: wide ? [3.4, 1.4, 0.075 * 5 / 9] : [1.3, 1.55, 0.07] };
  });
}

export const parts = [{ name: "TasteGem", group: "gemGroup", build: buildTasteGem }];

export const entries = {
  TASTE_GEM: {
    category: "music",
    summary: "Question marks circle a turning gem and drop away one by one, then the gem throws light. For being doubted and being right about it.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.gemGroup.visible = true;
      const level = beatLevel(ctx);
      const { gem, marks, rays, spark, sides, orbit: [rx, ry, step] } = shapeFor(rig, rig.gem);
      gem.rotation.y = Math.sin(t * 1.3) * 0.7;
      gem.scale.setScalar(0.92 + 0.14 * level + 0.1 * clamp01((u - 0.55) / 0.2));
      marks.forEach((mark, i) => {
        const a = t * 0.8 + (i / marks.length) * Math.PI * 2;
        const gone = clamp01((u - 0.3 - i * step) / 0.12);
        mark.position.set(Math.cos(a) * rx, 0.1 + Math.sin(a) * ry - gone * 0.6, 0.2);
        mark.scale.setScalar(Math.max(0.001, 1 - gone));
        mark.visible = gone < 1;
      });
      const lit = clamp01((u - 0.55) / 0.15);
      rays.forEach((ray, i) => {
        ray.visible = lit > 0;
        ray.scale.setScalar(0.85 + 0.15 * lit + (i % 2 ? 0.06 : 0.12) * level);
      });
      sides.forEach((copy, i) => {
        copy.visible = lit > 0;
        copy.rotation.y = -gem.rotation.y;
        copy.scale.setScalar(Math.max(0.001, lit * (0.48 + 0.1 * level + 0.03 * Math.sin(t * 3 + i * 3))));
      });
      spark.position.set(0.55 * Math.cos(t * 2), 0.1 + 0.8 * Math.sin(t * 2), 0.95);
      spark.scale.setScalar(0.4 + level);
    },
  },
};
