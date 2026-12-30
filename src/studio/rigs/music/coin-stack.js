import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// Coins fall one at a time onto three stacks that keep getting taller.
const STACKS = [[-0.88, 5], [0, 9], [0.88, 7]];
const WIDE_STACKS = [[-2.85, 3], [-1.9, 5], [-0.95, 7], [0, 9], [0.95, 8], [1.9, 6], [2.85, 4]];
const STEP = 0.24;
const BASE = -1.3;

function buildCoinStack(rig) {
  rig.coinGroup.visible = false;
  rig.coins = twoShapes(rig.coinGroup, (g, wide) => {
    g.position.y = wide ? 0.22 : 0; // clear of the caption
  const coins = [];
  (wide ? WIDE_STACKS : STACKS).forEach(([x, count]) => {
    for (let i = 0; i < count; i++) {
      const coin = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), rig.tintMat(i === count - 1 ? SURFACE_GLOW : 0.55));
      top.scale.y = 0.38;
      coin.add(top);
      addPath(rig, coin, ellipse(0, 0, 0.36, 0.14), 4, false, 0.02);
      addPath(rig, coin, Array.from({ length: 25 }, (_, k) => {
        const a = Math.PI + (k / 24) * Math.PI;
        return [Math.cos(a) * 0.36, Math.sin(a) * 0.14 - 0.11];
      }), 4);
      coin.position.set(x, BASE + i * STEP, i * 0.01);
      g.add(coin);
      coins.push({ coin, x, y: BASE + i * STEP, order: i + x * 0.3 });
    }
  });
  coins.sort((a, b) => a.order - b.order);
  addPath(rig, g, [[wide ? -3.7 : -1.45, -1.62], [wide ? 3.7 : 1.45, -1.62]], 6, true);
  const spark = new THREE.Mesh(new THREE.CircleGeometry(0.13, 4), rig.tintMat(LIT_GLOW));
  g.add(spark);
  return { coins, spark };
  });
}

export const parts = [{ name: "CoinStack", group: "coinGroup", build: buildCoinStack }];

export const entries = {
  COIN_STACK: {
    category: "music",
    summary: "Coins drop one at a time onto three stacks that grow taller. For saving, building up and stacking what you can.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.coinGroup.visible = true;
      const level = beatLevel(ctx);
      const { coins, spark } = shapeFor(rig, rig.coins);
      const landed = 3 + clamp01(u / 0.85) * (coins.length - 3);
      let last = coins[0];
      coins.forEach((c, i) => {
        const p = clamp01(landed - i);
        c.coin.visible = p > 0;
        c.coin.position.y = c.y + 1.5 * (1 - p) * (1 - p);
        if (p > 0) last = c;
      });
      spark.position.set(last.x + 0.34, last.coin.position.y + 0.22, 0.3);
      spark.rotation.z = t * 3;
      spark.scale.setScalar(0.5 + level);
    },
  },
};
