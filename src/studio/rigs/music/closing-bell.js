import * as THREE from "three";
import { addPath, beatLevel, makeConfetti } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// The bell that closes the day, or the year: it swings, rings spread from it on
// the beat and paper falls around it.
function buildClosingBell(rig) {
  rig.bellGroup.visible = false;
  rig.bell = twoShapes(rig.bellGroup, (g, wide) => {
  const swing = new THREE.Group();
  swing.position.y = 1.55;
  g.add(swing);
  // the bell's side profile, turned into a solid
  const profile = [[0.86, -2.0], [0.8, -1.9], [0.62, -1.74], [0.52, -1.35], [0.46, -0.85], [0.36, -0.55], [0.2, -0.4], [0, -0.36]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 32), rig.obsidianMat);
  swing.add(body);
  const half = profile.map(([x, y]) => [x, y]);
  const outline = [...half.map(([x, y]) => [-x, y]), ...[...half].reverse().map(([x, y]) => [x, y])];
  addPath(rig, swing, outline, 7, false, 0.9);
  addPath(rig, swing, ellipse(0, -2.0, 0.86, 0.12), 5, false, 0.9);
  addPath(rig, swing, [[-0.56, -1.5], [0.56, -1.5]], 3, true, 0.9);
  addPath(rig, swing, ellipse(0, -0.22, 0.16), 5, false, 0);
  addPath(rig, swing, [[0, -0.06], [0, 0]], 5);
  const clapper = new THREE.Group();
  clapper.position.y = -0.9;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12), rig.tintMat(LIT_GLOW));
  ball.position.y = -1.3;
  clapper.add(ball);
  swing.add(clapper);
  addPath(rig, g, [[-0.7, 1.55], [0.7, 1.55]], 8);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 10), rig.tintMat(SURFACE_GLOW));
  boss.position.y = 1.55;
  g.add(boss);
  // sound leaving the mouth of the bell, both sides
  const rings = Array.from({ length: 3 }, () => [-1, 1].map((side) => addPath(rig, g,
    Array.from({ length: 17 }, (_, i) => {
      const a = -0.62 + (i / 16) * 1.24;
      return [side * Math.cos(a), Math.sin(a)];
    }), 4)));
  const sides = !wide ? [] : [-1, 1].map((side) => {
    const copy = swing.clone();
    copy.position.set(side * 2.75, 1.25, -0.2);
    copy.scale.setScalar(0.62);
    g.add(copy);
    addPath(rig, g, [[side * 2.75 - 0.45, 1.25], [side * 2.75 + 0.45, 1.25]], 6);
    return { copy, side };
  });
  return { swing, clapper, rings, sides, wide, confetti: makeConfetti(rig, g, wide ? 90 : 46, wide ? 3.8 : 1.45) };
  });
}

export const parts = [{ name: "ClosingBell", group: "bellGroup", build: buildClosingBell }];

export const entries = {
  CLOSING_BELL: {
    category: "music",
    summary: "A big bell swinging from its bar, with sound spreading from both sides of it and paper falling around it. It swings harder when the song is loud. For an ending, a launch or the close of a year.",
    params: [],
    update(rig, ctx) {
      const { t, local } = ctx;
      rig.bellGroup.visible = true;
      const level = beatLevel(ctx);
      const { swing, clapper, rings, sides, wide, confetti } = shapeFor(rig, rig.bell);
      const angle = Math.sin(local * 4.4) * (0.16 + 0.16 * level);
      swing.rotation.z = angle;
      clapper.rotation.z = -angle * 1.3;
      sides.forEach(({ copy, side }) => { copy.rotation.z = -angle * 1.2 * side; });
      rings.forEach((pair, i) => {
        const phase = (local * 0.9 + i / 3) % 1;
        pair.forEach((arc) => {
          arc.scale.set(wide ? 1.1 + 0.9 * phase : 0.95 + 0.5 * phase, 0.8 + 0.6 * phase, 1);
          arc.position.y = -0.3;
          arc.visible = phase < 0.85;
        });
      });
      confetti(t, Math.min(1, 0.45 + level));
    },
  },
};
