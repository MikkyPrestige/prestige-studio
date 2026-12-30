import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// The money bag flies off; the plan stays pinned where it was.

function buildBagAndPlan(rig) {
  rig.bagAndPlanGroup.visible = false;
  rig.bagAndPlan = twoShapes(rig.bagAndPlanGroup, (g, wide) => {
    const [w, h] = wide ? [3.9, 2.7] : [2.5, 2.2];
    const plan = new THREE.Group();
    plan.add(new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), rig.obsidianMat));
    addPath(rig, plan, roundRect(0, 0, w, h, 0.1), 7);
    const pin = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), rig.tintMat(LIT_GLOW));
    pin.position.set(0, h / 2, 0.05);
    plan.add(pin);
    const route = [[-0.38, -0.3], [-0.18, -0.02], [0.02, -0.16], [0.14, 0.14], [0.36, 0.26]].map(([x, y]) => [x * w, y * h]);
    const legs = route.slice(1).map((p, i) => addPath(rig, plan, [route[i], p], 8, false, 0.02));
    const stops = route.map(([x, y]) => {
      const stop = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), rig.tintMat(SURFACE_GLOW));
      stop.position.set(x, y, 0.03);
      plan.add(stop);
      return stop;
    });
    const [fx, fy] = route[route.length - 1];
    addPath(rig, plan, [[fx, fy], [fx, fy + 0.42], [fx + 0.28, fy + 0.32], [fx, fy + 0.22]], 6, false, 0.03);
    for (let i = 1; i < 4; i++) addPath(rig, plan, [[-w / 2 + 0.15, -h / 2 + (i / 4) * h], [w / 2 - 0.15, -h / 2 + (i / 4) * h]], 2, true, 0.01);
    plan.position.set(wide ? -1.3 : 0, wide ? 0.15 : -0.3, 0);
    const bag = new THREE.Group();
    addPath(rig, bag, [[-0.14, 0.34], [-0.45, -0.02], [-0.52, -0.38], [-0.34, -0.56], [0.34, -0.56], [0.52, -0.38], [0.45, -0.02], [0.14, 0.34], [-0.14, 0.34]], 7);
    addPath(rig, bag, [[-0.26, 0.56], [-0.12, 0.34], [0.12, 0.34], [0.26, 0.56], [0, 0.48], [-0.26, 0.56]], 6);
    const sack = new THREE.Shape([[-0.14, 0.34], [-0.45, -0.02], [-0.52, -0.38], [-0.34, -0.56], [0.34, -0.56], [0.52, -0.38], [0.45, -0.02], [0.14, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)));
    const fill = new THREE.Mesh(new THREE.ShapeGeometry(sack), rig.tintMat(0.6));
    fill.position.z = -0.02;
    bag.add(fill);
    addPath(rig, bag, [[0, 0.1], [0.19, -0.16], [0, -0.42], [-0.19, -0.16], [0, 0.1]], 7, false, 0.02);
    g.add(plan, bag);
    return { plan, bag, legs, stops, home: wide ? -1.3 : 0, from: wide ? [1.7, -0.2] : [0.55, -0.6], to: wide ? [3.5, 1.5] : [1.05, 1.55] };
  });
}

export const parts = [{ name: "BagAndPlan", group: "bagAndPlanGroup", build: buildBagAndPlan }];

export const entries = {
  BAG_AND_PLAN: {
    category: "music",
    summary: "A bag of money flies away while a pinned plan stays put and draws its route again. For losing money but not the idea.",
    params: [],
    update(rig, ctx) {
      rig.bagAndPlanGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.bagAndPlan);
      const { u, t } = ctx;
      const fly = clamp01((u - 0.12) / 0.5);
      const { from, to } = s;
      s.bag.position.set(from[0] + (to[0] - from[0]) * fly, from[1] + (to[1] - from[1]) * fly * fly, 0.3);
      s.bag.rotation.z = -fly * 1.1 + 0.08 * Math.sin(t * 9);
      s.bag.scale.setScalar(1.45 - 0.55 * fly);
      s.bag.visible = fly < 1;
      const drawn = clamp01((u - 0.3) / 0.55) * s.legs.length;
      s.legs.forEach((leg, i) => { leg.visible = drawn >= i + 0.5; });
      s.stops.forEach((stop, i) => stop.scale.setScalar(drawn >= i ? 1 + 0.5 * level * (i === Math.floor(drawn) ? 1 : 0.3) : 0.5));
      // with the bag gone, the plan takes the middle
      const settle = clamp01((u - 0.6) / 0.25);
      s.plan.position.x = s.home * (1 - settle * settle * (3 - 2 * settle));
      s.plan.rotation.z = 0.015 * Math.sin(t * 2.4);
    },
  },
};
