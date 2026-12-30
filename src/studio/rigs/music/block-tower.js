import * as THREE from "three";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// Blocks drop into place, row on row, until a tower stands with a flag on top.
const PLACES = [[-0.72, 0], [0, 0], [0.72, 0], [-0.36, 1], [0.36, 1], [-0.36, 2], [0.36, 2], [0, 3]];
const SIZE = 0.66;
// wide: a whole skyline, built row by row from the ground
const SKYLINE = [1, 2, 1, 3, 4, 3, 2, 3, 1];
const WIDE_PLACES = [0, 1, 2, 3].flatMap((row) => SKYLINE.flatMap((tall, i) => (tall > row ? [[(i - 4) * 0.76, row]] : [])));

function buildBlockTower(rig) {
  rig.towerGroup.visible = false;
  rig.tower = twoShapes(rig.towerGroup, (g, wide) => {
    g.position.y = wide ? 0.32 : 0.2; // clear of the caption
  const places = wide ? WIDE_PLACES : PLACES;
  const blocks = places.map(([x, row]) => {
    const block = new THREE.Group();
    const geo = new THREE.BoxGeometry(SIZE, SIZE, 0.4);
    const mesh = new THREE.Mesh(geo, rig.obsidianMat);
    mesh.add(rig.fatEdges(geo, { width: 6 }));
    const window_ = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), rig.tintMat(SURFACE_GLOW));
    window_.position.z = 0.22;
    block.add(mesh, window_);
    block.position.set(x, -1.25 + row * 0.7, 0);
    g.add(block);
    return { block, window_, x, y: -1.25 + row * 0.7 };
  });
  const flag = new THREE.Group();
  addPath(rig, flag, [[0, 0], [0, 0.72]], 6);
  addPath(rig, flag, [[0, 0.72], [0.48, 0.58], [0, 0.42]], 7);
  flag.position.set(0, 1.18, 0);
  g.add(flag);
  addPath(rig, g, [[wide ? -3.7 : -1.45, -1.62], [wide ? 3.7 : 1.45, -1.62]], 7);
  const spark = new THREE.Mesh(new THREE.CircleGeometry(0.12, 4), rig.tintMat(LIT_GLOW));
  g.add(spark);
  return { blocks, flag, spark };
  });
}

export const parts = [{ name: "BlockTower", group: "towerGroup", build: buildBlockTower }];

export const entries = {
  BLOCK_TOWER: {
    category: "music",
    summary: "Blocks drop one by one and stack into a tower, then a flag goes up on top. For builders, progress and putting something together.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.towerGroup.visible = true;
      const level = beatLevel(ctx);
      const { blocks, flag, spark } = shapeFor(rig, rig.tower);
      const done = 2 + clamp01(u / 0.75) * (blocks.length - 2);
      blocks.forEach(({ block, window_, x, y }, i) => {
        const p = clamp01(done - i);
        block.visible = p > 0;
        block.position.set(x, y + 1.4 * (1 - p) * (1 - p), 0);
        window_.scale.setScalar(0.7 + ((i + Math.floor(t * 3.5)) % 3 === 0 ? 0.8 * level : 0.2));
      });
      const up = clamp01((u - 0.75) / 0.12);
      flag.visible = up > 0;
      flag.scale.set(1, Math.max(0.001, up), 1);
      flag.rotation.y = 0.35 * Math.sin(t * 4);
      const top = blocks[Math.max(0, Math.min(blocks.length - 1, Math.ceil(done) - 1))];
      spark.position.set(top.x + 0.42, top.y + 0.42, 0.3);
      spark.rotation.z = t * 3;
      spark.scale.setScalar(0.5 + level);
    },
  },
};
