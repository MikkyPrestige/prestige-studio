import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// The end of year table seen from above: a place filled for each friend.

function buildLongTable(rig) {
  rig.longTableGroup.visible = false;
  rig.longTable = twoShapes(rig.longTableGroup, (g, wide) => {
    const [w, h, seats] = wide ? [5.6, 1.15, 6] : [1.3, 2.9, 4];
    const table = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), rig.obsidianMat);
    table.position.set(0, 0.15, -0.06);
    g.add(table);
    addPath(rig, g, roundRect(0, 0.15, w, h, 0.28), 8);
    const places = [-1, 1].flatMap((side) => Array.from({ length: seats }, (_, i) => {
      const along = ((i + 0.5) / seats - 0.5) * ((wide ? w : h) - 0.25);
      const at = wide ? [along, 0.15 + side * 0.25] : [side * 0.33, 0.15 + along];
      const out = wide ? [along, 0.15 + side * 1.05] : [side * 1.12, 0.15 + along];
      const person = new THREE.Group();
      person.add(new THREE.Mesh(new THREE.CircleGeometry(0.21, 28), rig.tintMat(SURFACE_GLOW)));
      addPath(rig, person, ellipse(0, 0, 0.3), 5);
      person.position.set(...out, 0);
      const plate = new THREE.Group();
      addPath(rig, plate, ellipse(0, 0, 0.19), 5);
      addPath(rig, plate, ellipse(0, 0, 0.1), 3, true);
      plate.position.set(...at, 0.02);
      g.add(person, plate);
      return { person, plate, order: i * 2 + (side > 0 ? 1 : 0) };
    }));
    const candles = (wide ? [-1.9, 0, 1.9] : [-0.8, 0.8]).map((v) => {
      const flame = new THREE.Mesh(new THREE.CircleGeometry(0.09, 4), rig.tintMat(LIT_GLOW));
      flame.position.set(wide ? v : 0, wide ? 0.15 : 0.15 + v, 0.04);
      g.add(flame);
      return flame;
    });
    return { places, candles };
  });
}

export const parts = [{ name: "LongTable", group: "longTableGroup", build: buildLongTable }];

export const entries = {
  LONG_TABLE: {
    category: "music",
    summary: "A long table seen from above fills with plates, glasses and people round it. For dinners, gatherings and good people near.",
    params: [],
    update(rig, ctx) {
      rig.longTableGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.longTable);
      const { u, t } = ctx;
      const seated = 2 + clamp01(u / 0.65) * s.places.length;
      s.places.forEach(({ person, plate, order }) => {
        const p = clamp01(seated - order);
        person.visible = p > 0;
        person.scale.setScalar(Math.max(0.001, p * (1 + 0.25 * Math.sin(p * Math.PI)) + (order % 3 === Math.floor(t * 3.5) % 3 ? 0.14 * level : 0)));
        plate.visible = p > 0.5;
      });
      s.candles.forEach((flame, i) => {
        flame.scale.set(0.8 + 0.6 * level, 1.1 + 0.7 * level + 0.2 * Math.sin(t * 11 + i * 2), 1);
        flame.rotation.z = 0.12 * Math.sin(t * 7 + i);
      });
    },
  },
};
