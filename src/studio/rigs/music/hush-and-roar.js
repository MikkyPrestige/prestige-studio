import * as THREE from "three";
import { addPath, beatLevel } from "../party-kit.js";
import { shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// A moon keeps watch over low bars, a sun over tall ones, taking turns.

function buildHushAndRoar(rig) {
  rig.hushAndRoarGroup.visible = false;
  rig.hushAndRoar = twoShapes(rig.hushAndRoarGroup, (g, wide) => {
    const half = wide ? 3.6 : 1.35;
    const count = wide ? 29 : 11;
    const bars = Array.from({ length: count }, (_, i) => {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry((half * 2 / count) * 0.62, 1), rig.tintMat(SURFACE_GLOW));
      bar.position.x = -half + (i + 0.5) * (half * 2 / count);
      g.add(bar);
      return bar;
    });
    addPath(rig, g, [[-half, -1.22], [half, -1.22]], 5);
    const sky = wide ? 2.3 : 0.75;
    const moon = new THREE.Group();
    const arc = (cx, r, a0, a1) => Array.from({ length: 33 }, (_, i) => {
      const a = a0 + (i / 32) * (a1 - a0);
      return [cx + Math.cos(a) * r, Math.sin(a) * r];
    });
    addPath(rig, moon, [...arc(0, 0.38, 1.05, 5.23), ...arc(0.3, 0.33, 4.43, 1.85)], 7);
    moon.position.set(-sky, 1.35, 0);
    const sun = new THREE.Group();
    sun.add(new THREE.Mesh(new THREE.CircleGeometry(0.26, 32), rig.tintMat(LIT_GLOW)));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addPath(rig, sun, [[Math.cos(a) * 0.38, Math.sin(a) * 0.38], [Math.cos(a) * 0.54, Math.sin(a) * 0.54]], 7);
    }
    sun.position.set(sky, 1.35, 0);
    g.add(moon, sun);
    return { bars, moon, sun };
  });
}

export const parts = [{ name: "HushAndRoar", group: "hushAndRoarGroup", build: buildHushAndRoar }];

export const entries = {
  HUSH_AND_ROAR: {
    category: "music",
    summary: "Sound bars that sit low under a moon and then jump high under a sun, taking turns. For quiet days and loud days, or any steady routine with highs and lows.",
    params: [],
    update(rig, ctx) {
      rig.hushAndRoarGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.hushAndRoar);
      const { t, local } = ctx;
      const loud = Math.floor(local / 1.12) % 2 === 1;
      s.bars.forEach((bar, i) => {
        const wave = Math.abs(Math.sin(t * 6 + i * 0.9) * Math.cos(t * 2.3 + i * 0.37));
        const h = loud ? 0.4 + wave * (1.1 + 0.6 * level) : 0.1 + wave * (0.22 + 0.2 * level);
        bar.scale.y = h;
        bar.position.y = -1.14 + h / 2;
      });
      s.moon.scale.setScalar(loud ? 0.7 : 1.25);
      s.moon.rotation.z = 0.12 * Math.sin(t * 2);
      s.sun.scale.setScalar(loud ? 1.25 + 0.15 * level : 0.7);
      s.sun.rotation.z = t * 0.8;
    },
  },
};
