import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig, ACTION_REGISTRY } from "../src/studio/actions.js";

const IDS = Object.keys(ACTION_REGISTRY);
const TIMES = [2.0, 2.5, 3.3, 4.0, 5.1, 5.9];
const START = 2;
const END = 6;

function makeRig() {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  return { scene, rig, camera };
}

// Only what a viewer can see: the camera plus every visible object's world matrix.
function visibleState({ scene, camera }) {
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const round = (m) => m.elements.map((v) => +v.toFixed(6)).join(",");
  const out = [`camera:${round(camera.matrixWorld)}`];
  scene.traverseVisible((o) => out.push(`${o.type}:${round(o.matrixWorld)}`));
  return out.join("|");
}

function render(ctx, action, t, params = {}) {
  const u = Math.max(0, Math.min(1, (t - START) / (END - START)));
  const cue = { action, start: START, end: END, params };
  ctx.rig.applyCue(cue, u, t, ctx.camera);
  return visibleState(ctx);
}

describe("rig determinism", () => {
  it("registers all 31 rigs", () => {
    expect(IDS).toHaveLength(31);
  });

  // The core guarantee: a frame depends only on (cue, time), never on what was
  // rendered before it. This is what makes scrubbing, preview and export agree.
  it.each(IDS)("%s renders identically on a fresh and a dirty rig", (id) => {
    const dirty = makeRig();
    for (const t of TIMES) {
      const clean = render(makeRig(), id, t);

      // Dirty the shared rig with every other action, in scrambled order.
      for (const other of [...IDS].reverse()) render(dirty, other, 9.7 - t);

      expect(render(dirty, id, t), `${id} at t=${t}`).toBe(clean);
    }
  });

  it("renders the same frame twice in a row", () => {
    const ctx = makeRig();
    for (const id of IDS) {
      expect(render(ctx, id, 3.3)).toBe(render(ctx, id, 3.3));
    }
  });
});

describe("shared params", () => {
  it("speed changes continuous motion", () => {
    const ctx = makeRig();
    expect(render(ctx, "PENDULUM_SWING", 3.0, { speed: 2 })).not.toBe(
      render(ctx, "PENDULUM_SWING", 3.0),
    );
  });

  it("scale changes the rig size", () => {
    const ctx = makeRig();
    expect(render(ctx, "MONOLITH_RISE", 5.0, { scale: 2 })).not.toBe(
      render(ctx, "MONOLITH_RISE", 5.0),
    );
  });

  it("ignores invalid speed and scale instead of breaking the frame", () => {
    const ctx = makeRig();
    const base = render(ctx, "PENDULUM_SWING", 3.0);
    for (const bad of [0, -1, NaN, "abc", null]) {
      expect(render(ctx, "PENDULUM_SWING", 3.0, { speed: bad, scale: bad })).toBe(
        base,
      );
    }
  });
});
