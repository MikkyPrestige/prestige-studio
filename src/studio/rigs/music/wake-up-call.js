import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { ellipse, shapeFor, twoShapes } from "../stage-kit.js";
import { LIT_GLOW } from "../../stage-constants.js";

// The morning alarm: a ringing clock, and the phone that gets picked up after it.

function buildWakeUpCall(rig) {
  rig.wakeUpCallGroup.visible = false;
  rig.wakeUpCall = twoShapes(rig.wakeUpCallGroup, (g, wide) => {
    const clock = new THREE.Group();
    clock.add(new THREE.Mesh(new THREE.CircleGeometry(0.72, 48), rig.obsidianMat));
    addPath(rig, clock, ellipse(0, 0, 0.74), 8);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      addPath(rig, clock, [[Math.cos(a) * 0.56, Math.sin(a) * 0.56], [Math.cos(a) * 0.63, Math.sin(a) * 0.63]], 4, false, 0.02);
    }
    for (const side of [-1, 1]) {
      addPath(rig, clock, Array.from({ length: 13 }, (_, i) => {
        const a = Math.PI * 0.5 - side * 0.75 + (i / 12 - 0.5) * 1.1;
        return [Math.cos(a) * 0.98, Math.sin(a) * 0.98];
      }), 10);
      addPath(rig, clock, [[side * 0.4, -0.62], [side * 0.6, -0.95]], 9);
    }
    const hands = [[0.34, 9], [0.52, 6]].map(([len, width]) => {
      const hand = new THREE.Group();
      addPath(rig, hand, [[0, 0], [0, len]], width, false, 0.04);
      clock.add(hand);
      return hand;
    });
    const phone = new THREE.Group();
    const [w, h] = wide ? [1.55, 2.75] : [1.15, 2.1];
    phone.add(new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.1), rig.obsidianMat));
    addPath(rig, phone, roundRect(0, 0, w, h, 0.2), 7);
    const notes = Array.from({ length: wide ? 4 : 3 }, (_, i) => {
      const note = new THREE.Group();
      addPath(rig, note, roundRect(0, 0, w - 0.3, 0.42, 0.12), 4, false, 0.02);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), rig.tintMat(LIT_GLOW));
      dot.position.set(-w / 2 + 0.36, 0, 0.02);
      note.add(dot);
      addPath(rig, note, [[-w / 2 + 0.56, 0.05], [w / 2 - 0.3, 0.05]], 5, false, 0.02);
      note.position.y = h / 2 - 0.5 - i * 0.52;
      phone.add(note);
      return note;
    });
    g.add(clock, phone);
    clock.position.set(wide ? -1.9 : -0.55, wide ? 0.25 : 0.95, 0);
    clock.scale.setScalar(wide ? 1.15 : 0.85);
    phone.position.set(wide ? 1.9 : 0.6, wide ? 0.2 : -0.6, 0.1);
    return { clock, hands, phone, notes };
  });
}

export const parts = [{ name: "WakeUpCall", group: "wakeUpCallGroup", build: buildWakeUpCall }];

export const entries = {
  WAKE_UP_CALL: {
    category: "music",
    summary: "An alarm clock rings and shakes while a phone beside it lights up with new messages. For mornings, routines and showing up every day.",
    params: [],
    update(rig, ctx) {
      rig.wakeUpCallGroup.visible = true;
      const level = beatLevel(ctx);
      const s = shapeFor(rig, rig.wakeUpCall);
      const { u, t } = ctx;
      s.clock.rotation.z = 0.1 * Math.sin(t * 34) * (u < 0.6 ? 1 : 0.25) * (0.5 + level);
      s.hands[0].rotation.z = -2.1 - u * 0.4;
      s.hands[1].rotation.z = -t * 3;
      s.notes.forEach((note, i) => {
        const p = clamp01((u - 0.2 - i * 0.16) / 0.12);
        note.visible = p > 0;
        note.scale.setScalar(Math.max(0.001, p * (1 + 0.25 * Math.sin(p * Math.PI))));
        note.children[1].scale.setScalar(0.7 + 0.7 * level);
      });
      s.phone.rotation.z = 0.03 * Math.sin(t * 3);
    },
  },
};
