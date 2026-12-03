import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig, ACTION_REGISTRY } from "../src/studio/actions.js";

// Every label a rig shows must sit inside the 9:16 frame for the whole cue, with a
// small margin, so nothing is cut off at an edge. This projects each visible
// badge through the real camera pose the rig asks for.

const IDS = Object.keys(ACTION_REGISTRY);
const START = 0;
const END = 6;
const SAMPLES = 25;
const SETTLE = 0.3; // share of the cue to skip: labels may slide in from off-screen on purpose
const SETTLE_BY_RIG = { ONCHAIN_REGISTRY: 0.85 }; // slabs rise from below the frame one after another
const MARGIN = 0.03; // of the half-frame, so a label may not touch the edge
const PAD = 14 / 640; // transparent border inside each badge texture, per side

function visibleChain(o) {
  for (let n = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}

export function badgeOverflows(id, params = {}) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const tanH = tanV * camera.aspect;
  const found = [];
  for (let i = 0; i < SAMPLES; i++) {
    const t = START + ((END - START) * i) / (SAMPLES - 1);
    const u = (t - START) / (END - START);
    if (u < (SETTLE_BY_RIG[id] ?? SETTLE)) continue;
    rig.applyCue({ action: id, start: START, end: END, params }, u, t, camera, null);
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const inv = camera.matrixWorldInverse;
    for (const b of rig.badges) {
      const s = b.sprite;
      if (!visibleChain(s) || s.material.opacity < 0.05) continue;
      const p = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld).applyMatrix4(inv);
      if (p.z >= -0.1) continue; // behind the camera
      const halfW = (s.scale.x * (1 - 2 * PAD)) / 2;
      const halfH = (s.scale.y * (1 - 2 * PAD * (640 / 136))) / 2;
      const dx = (Math.abs(p.x) + halfW) / (-p.z * tanH);
      const dy = (Math.abs(p.y) + halfH) / (-p.z * tanV);
      const worst = Math.max(dx, dy);
      if (worst > 1 - MARGIN) found.push({ t: +t.toFixed(2), label: b.text, over: +worst.toFixed(2), side: dx >= dy ? "side" : "top/bottom" });
    }
  }
  return found;
}

describe("labels stay inside the frame", () => {
  it.each(IDS)("%s", (id) => {
    const bad = badgeOverflows(id);
    const worst = bad.reduce((m, b) => (b.over > m.over ? b : m), { over: 0 });
    expect(bad.length, `${id}: "${worst.label}" reaches ${worst.over} of the half-frame (${worst.side}) at t=${worst.t}`).toBe(0);
  });
});
