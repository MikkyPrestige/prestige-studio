import * as THREE from "three";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// A chart that falls hard, holds at the bottom and climbs past where it began.
const PRICE = [0.62, 0.72, 0.66, 0.45, 0.52, 0.24, 0.1, 0.16, 0.08, 0.2, 0.34, 0.3, 0.56, 0.74, 0.92];
const xOf = (i, half) => -half + (i / (PRICE.length - 1)) * 2 * half;
const yOf = (v) => -1.0 + v * 2.6;


function buildDipClimb(rig) {
  rig.dipGroup.visible = false;
  rig.dip = twoShapes(rig.dipGroup, (g, wide) => {
  const [edge, half, body_] = wide ? [3.7, 3.45, 0.24] : [1.45, 1.3, 0.12];
  addPath(rig, g, [[-edge, 1.85], [-edge, -1.25], [edge, -1.25]], 5, true);
  for (let i = 1; i < 4; i++) addPath(rig, g, [[-edge, -1.25 + i * 0.75], [edge, -1.25 + i * 0.75]], 2, true, -0.1);
  const candles = PRICE.map((v, i) => {
    const before = PRICE[Math.max(0, i - 1)];
    const up = v >= before;
    const candle = new THREE.Group();
    const h = Math.max(0.1, Math.abs(v - before) * 2.6);
    const body = new THREE.Mesh(new THREE.PlaneGeometry(body_, h), up ? rig.tintMat(SURFACE_GLOW) : rig.obsidianMat);
    candle.add(body);
    addPath(rig, candle, [[-body_ / 2, -h / 2], [body_ / 2, -h / 2], [body_ / 2, h / 2], [-body_ / 2, h / 2], [-body_ / 2, -h / 2]], 4, !up, 0.01);
    addPath(rig, candle, [[0, -h / 2 - 0.12], [0, -h / 2]], 4, !up);
    addPath(rig, candle, [[0, h / 2], [0, h / 2 + 0.12]], 4, !up);
    candle.position.set(xOf(i, half), yOf((v + before) / 2), 0);
    g.add(candle);
    return candle;
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), rig.tintMat(LIT_GLOW));
  g.add(head);
  return { candles, head, half };
  });
}

export const parts = [{ name: "DipClimb", group: "dipGroup", build: buildDipClimb }];

export const entries = {
  DIP_CLIMB: {
    category: "music",
    summary: "A candle chart that drops hard, sits at the bottom and then climbs past where it started. For a rough patch that turned around.",
    params: [],
    update(rig, ctx) {
      const { u } = ctx;
      rig.dipGroup.visible = true;
      const level = beatLevel(ctx);
      const { candles, head, half } = shapeFor(rig, rig.dip);
      const shown = 1 + clamp01(u / 0.85) * (PRICE.length - 1);
      candles.forEach((candle, i) => {
        const p = clamp01(shown - i);
        candle.visible = p > 0;
        candle.scale.set(1, Math.max(0.001, p), 1);
      });
      const k = Math.min(PRICE.length - 2, Math.floor(shown - 1));
      const f = clamp01(shown - 1 - k);
      head.position.set(xOf(k, half) + (xOf(k + 1, half) - xOf(k, half)) * f, yOf(PRICE[k] + (PRICE[k + 1] - PRICE[k]) * f), 0.1);
      head.scale.setScalar(0.7 + 0.9 * level);
    },
  },
};
