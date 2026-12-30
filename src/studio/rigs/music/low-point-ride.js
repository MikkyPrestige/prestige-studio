import * as THREE from "three";
import { addPath, beatLevel, roundRect } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

// A roller coaster car goes to the very bottom with its rider still in the seat.

function buildLowPointRide(rig) {
  rig.lowPointRideGroup.visible = false;
  rig.lowPointRide = twoShapes(rig.lowPointRideGroup, (g, wide) => {
    const half = wide ? 3.7 : 1.45;
    const yAt = (x) => -0.85 + 2.2 * Math.pow(Math.abs(x) / half, 1.7);
    const track = Array.from({ length: 61 }, (_, i) => {
      const x = -half + (i / 60) * 2 * half;
      return [x, yAt(x)];
    });
    addPath(rig, g, track, 8);
    addPath(rig, g, track.map(([x, y]) => [x, y - 0.14]), 3, true);
    for (let i = 1; i < (wide ? 16 : 7); i++) {
      const x = -half + (i / (wide ? 16 : 7)) * 2 * half;
      addPath(rig, g, [[x, yAt(x) - 0.14], [x, -1.35]], 3, true, -0.1);
    }
    addPath(rig, g, [[-half, -1.35], [half, -1.35]], 5);
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.34), rig.tintMat(0.55));
    body.position.y = 0.3;
    car.add(body);
    addPath(rig, car, roundRect(0, 0.3, 0.92, 0.4, 0.12), 6, false, 0.02);
    for (const x of [-0.26, 0.26]) addPath(rig, car, ellipse(x, 0.09, 0.09), 6, false, 0.03);
    const riderHead = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), rig.tintMat(LIT_GLOW));
    riderHead.position.set(0, 0.79, 0.02);
    car.add(riderHead);
    const arms = [-1, 1].map((side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.1, 0.56, 0);
      addPath(rig, arm, [[0, 0], [side * 0.22, 0.3]], 7);
      car.add(arm);
      return { arm, side };
    });
    car.scale.setScalar(wide ? 1.15 : 1);
    g.add(car);
    return { car, arms, half, yAt };
  });
}

export const parts = [{ name: "LowPointRide", group: "lowPointRideGroup", build: buildLowPointRide }];

export const entries = {
  LOW_POINT_RIDE: {
    category: "music",
    summary: "A roller coaster car drops to the bottom of the track and climbs again, with the rider still in it. For hard times sat through.",
    params: [],
    update(rig, ctx) {
      rig.lowPointRideGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.lowPointRide);
      const { u, t } = ctx;
      const { car, arms, half, yAt } = s;
      // down fast, linger at the bottom, then start up the other side
      const f = u < 0.35 ? -0.8 * Math.pow(1 - u / 0.35, 2) : u < 0.65 ? 0 : 0.6 * Math.pow((u - 0.65) / 0.35, 1.5);
      const x = f * half;
      car.position.set(x, yAt(x), 0.1);
      car.rotation.z = Math.atan2(yAt(x + 0.05) - yAt(x - 0.05), 0.1);
      arms.forEach(({ arm, side }) => { arm.rotation.z = u > 0.6 ? side * (0.2 + 0.25 * Math.sin(t * 9)) * (0.4 + level) : -side * 0.9; });
    },
  },
};
