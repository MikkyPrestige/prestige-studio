import * as THREE from "three";
import { addPath, beatLevel, roundRect } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// A theatre sign with bulbs chasing round it and a play button in the middle.

function buildMarqueeSign(rig) {
  rig.marqueeSignGroup.visible = false;
  rig.marqueeSign = twoShapes(rig.marqueeSignGroup, (g, wide) => {
    const [w, h] = wide ? [5.8, 2.6] : [2.7, 2.8];
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, h - 0.3), rig.obsidianMat);
    face.position.set(0, 0.2, -0.06);
    g.add(face);
    addPath(rig, g, roundRect(0, 0.2, w, h, 0.3), 7);
    addPath(rig, g, roundRect(0, 0.2, w - 0.56, h - 0.56, 0.18), 4);
    const nx = wide ? 17 : 8;
    const ny = wide ? 6 : 8;
    const x = w / 2 - 0.14;
    const y = h / 2 - 0.14;
    const spots = [
      ...Array.from({ length: nx }, (_, i) => [-x + (i / nx) * 2 * x, y]),
      ...Array.from({ length: ny }, (_, i) => [x, y - (i / ny) * 2 * y]),
      ...Array.from({ length: nx }, (_, i) => [x - (i / nx) * 2 * x, -y]),
      ...Array.from({ length: ny }, (_, i) => [-x, -y + (i / ny) * 2 * y]),
    ];
    const bulbs = spots.map(([bx, by]) => {
      const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), rig.tintMat(LIT_GLOW));
      bulb.position.set(bx, 0.2 + by, 0.02);
      g.add(bulb);
      return bulb;
    });
    const play = new THREE.Group();
    const tri = new THREE.Shape([[-0.3, 0.46], [0.5, 0], [-0.3, -0.46]].map(([px, py]) => new THREE.Vector2(px, py)));
    play.add(new THREE.Mesh(new THREE.ShapeGeometry(tri), rig.tintMat(SURFACE_GLOW)));
    addPath(rig, play, ellipse(0.02, 0, 0.82), 7);
    play.position.set(0, 0.2, 0.02);
    g.add(play);
    const notes = (wide ? [-1.9, 1.9] : []).map((nxp) => {
      const note = new THREE.Group();
      addPath(rig, note, ellipse(-0.14, -0.34, 0.18, 0.13), 8);
      addPath(rig, note, [[0.04, -0.34], [0.04, 0.45], [0.34, 0.24]], 8);
      note.position.set(nxp, 0.2, 0.02);
      g.add(note);
      return note;
    });
    return { bulbs, play, notes };
  });
}

export const parts = [{ name: "MarqueeSign", group: "marqueeSignGroup", build: buildMarqueeSign }];

export const entries = {
  MARQUEE_SIGN: {
    category: "music",
    summary: "A theatre sign with bulbs chasing round its edge and a big play button in the middle. For out now, premieres and links.",
    params: [],
    update(rig, ctx) {
      rig.marqueeSignGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.marqueeSign);
      const { t } = ctx;
      const step = Math.floor(t * 9);
      s.bulbs.forEach((bulb, i) => bulb.scale.setScalar((i + step) % 3 === 0 ? 1.25 + 0.3 * level : 0.6));
      s.play.scale.setScalar(0.92 + 0.14 * level);
      s.notes.forEach((note, i) => {
        note.position.y = 0.2 + 0.12 * Math.sin(t * 4 + i * 3);
        note.rotation.z = 0.15 * Math.sin(t * 3 + i * 3);
      });
    },
  },
};
