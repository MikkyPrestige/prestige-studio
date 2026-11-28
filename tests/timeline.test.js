import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  ACTION_REGISTRY,
  ActionRig,
  DEFAULT_CAMERA,
  cuePose,
} from "../src/studio/actions.js";
import { getActiveCue } from "../src/studio/cues.js";
import {
  blendPose,
  buildTimeline,
  resolveTransition,
} from "../src/studio/timeline.js";

// ---- helpers --------------------------------------------------------------

const pose = (pos, look = [0, 0, 0]) => ({ pos, look });

// Camera on a circle of radius r around the origin, `deg` degrees round from +z.
const onCircle = (deg, r = 10, y = 1) => {
  const a = (deg * Math.PI) / 180;
  return pose([r * Math.sin(a), y, r * Math.cos(a)]);
};

const dist = (a, b) => Math.hypot(...a.pos.map((v, i) => v - b.pos[i]));
const horizontal = (p) => Math.hypot(p.pos[0] - p.look[0], p.pos[2] - p.look[2]);
const near = (a, b, eps = 1e-6) => dist(a, b) < eps;

// Cues with a fixed camera each, so the timeline logic is tested on its own
// without any real rig.
const A = onCircle(0);
const B = onCircle(90);
const C = onCircle(180);
const poseOf = (cue) => cue.pose;
const cue = (start, end, pose, params) => ({ start, end, action: "X", pose, params });
const timeline = (cues, defaultTransition) =>
  buildTimeline(cues, { poseOf, defaultTransition });

// ---- blendPose ------------------------------------------------------------

describe("blendPose", () => {
  it("returns exactly a at k=0 and exactly b at k=1, and copes with k outside 0..1", () => {
    expect(blendPose(A, B, 0)).toEqual(A);
    expect(blendPose(A, B, 1)).toEqual(B);
    expect(blendPose(A, B, -5)).toEqual(A);
    expect(blendPose(A, B, 5)).toEqual(B);
    expect(blendPose(A, B, NaN)).toEqual(A);
  });

  it("sweeps along an arc: distance to the subject never dips", () => {
    for (let i = 1; i < 20; i++) {
      const p = blendPose(A, B, i / 20);
      expect(horizontal(p)).toBeCloseTo(10, 9);
    }
    // A straight line between the same two points would pass 7.07 from the
    // subject at its midpoint. This is the dip the arc avoids.
    const straightMid = Math.hypot((A.pos[0] + B.pos[0]) / 2, (A.pos[2] + B.pos[2]) / 2);
    expect(straightMid).toBeCloseTo(7.071, 2);
  });

  it("blends distance and height linearly around the arc", () => {
    const near = pose([0, 1, 10]);
    const far = onCircle(90, 6, 3);
    const mid = blendPose(near, far, 0.5);
    expect(horizontal(mid)).toBeCloseTo(8, 9);
    expect(mid.pos[1]).toBeCloseTo(2, 9);
  });

  it("takes the short way round", () => {
    const mid = blendPose(onCircle(170), onCircle(-170), 0.5);
    // Short way crosses 180 degrees (behind the subject, z < 0), not 0 degrees.
    expect(mid.pos[2]).toBeLessThan(-9.9);
    expect(Math.abs(mid.pos[0])).toBeLessThan(1e-6);
  });

  it("moves the look target in a straight line and keeps the position relative to it", () => {
    const a = pose([0, 1, 10], [0, 0, 0]);
    const b = pose([4, 1, 14], [4, 0, 4]); // same offset (0,1,10) from its own target
    const mid = blendPose(a, b, 0.5);
    expect(mid.look).toEqual([2, 0, 2]);
    expect(mid.pos[0]).toBeCloseTo(2, 9);
    expect(mid.pos[2]).toBeCloseTo(12, 9);
  });

  it("does not produce NaN when the camera is directly above its target", () => {
    const above = pose([0, 5, 0]);
    const p = blendPose(above, B, 0.5);
    expect(p.pos.every(Number.isFinite) && p.look.every(Number.isFinite)).toBe(true);
    const q = blendPose(above, above, 0.5);
    expect(q.pos.every(Number.isFinite)).toBe(true);
  });

  it("returns copies, never the caller's arrays", () => {
    const out = blendPose(A, B, 0);
    out.pos[0] = 999;
    expect(A.pos[0]).not.toBe(999);
    const end = blendPose(A, B, 1);
    end.pos[0] = 999;
    expect(B.pos[0]).not.toBe(999);
  });
});

// ---- resolveTransition ----------------------------------------------------

describe("resolveTransition", () => {
  it("prefers the cue's param, then the sheet default, then 0.5", () => {
    expect(resolveTransition({ params: { transition: 1.2 } }, 0.8)).toBe(1.2);
    expect(resolveTransition({ params: {} }, 0.8)).toBe(0.8);
    expect(resolveTransition({ params: {} }, undefined)).toBe(0.5);
    expect(resolveTransition({}, undefined)).toBe(0.5);
    expect(resolveTransition(null, undefined)).toBe(0.5);
  });

  it("honours 0 (a hard cut) at either level", () => {
    expect(resolveTransition({ params: { transition: 0 } }, 0.8)).toBe(0);
    expect(resolveTransition({ params: {} }, 0)).toBe(0);
  });

  it("clamps to 0..3 and ignores values that are not numbers", () => {
    expect(resolveTransition({ params: { transition: 99 } })).toBe(3);
    expect(resolveTransition({ params: { transition: -2 } })).toBe(0);
    expect(resolveTransition({ params: { transition: "slow" } }, 0.7)).toBe(0.7);
    expect(resolveTransition({ params: { transition: NaN } }, 0.7)).toBe(0.7);
    expect(resolveTransition({ params: {} }, 50)).toBe(3);
  });
});

// ---- segmentation ---------------------------------------------------------

describe("shots", () => {
  const shots = (tl) => tl.segments.map((s) => [s.from, s.to, s.cue]);

  it("back-to-back cues become two shots", () => {
    const a = cue(0, 3, A);
    const b = cue(3, 6, B);
    expect(shots(timeline([a, b]))).toEqual([[0, 3, a], [3, 6, b]]);
  });

  it("gaps, including a leading one, become empty shots", () => {
    const a = cue(1, 2, A);
    const b = cue(4, 5, B);
    expect(shots(timeline([a, b]))).toEqual([
      [0, 1, null], [1, 2, a], [2, 4, null], [4, 5, b],
    ]);
  });

  it("an overlap hands over where the displayed cue changes, not where the later cue starts", () => {
    const a = cue(0, 4, A);
    const b = cue(2, 6, B);
    expect(shots(timeline([a, b]))).toEqual([[0, 4, a], [4, 6, b]]);
    // Listed the other way round, the cue listed first wins the overlap.
    expect(shots(timeline([b, a]))).toEqual([[0, 2, a], [2, 6, b]]);
  });

  it("a cue nested inside another that is listed later is never shown, so no shot", () => {
    const outer = cue(0, 6, A);
    const inner = cue(2, 3, B);
    expect(shots(timeline([outer, inner]))).toEqual([[0, 6, outer]]);
  });

  it("always agrees with getActiveCue about which cue is on screen", () => {
    const cues = [cue(0, 2.5, A), cue(2, 5, B), cue(6, 8, C), cue(7.5, 9, A)];
    const tl = timeline(cues);
    for (let i = 0; i <= 900; i++) {
      const t = i / 100;
      const seg = [...tl.segments].reverse().find((s) => s.from <= t + 1e-9);
      expect(seg?.cue ?? null, `t=${t}`).toBe(getActiveCue(cues, t));
      expect(tl.cueAt(t)).toBe(getActiveCue(cues, t));
    }
  });
});

// ---- camera behaviour -----------------------------------------------------

describe("cameraAt", () => {
  const two = (params = {}, sheetDefault) =>
    timeline([cue(0, 3, A), cue(3, 6, B, params)], sheetDefault);

  it("the first cue has nothing to ease from: it sits on its own shot from t=0", () => {
    const tl = two();
    expect(near(tl.cameraAt(0), A)).toBe(true);
    expect(near(tl.cameraAt(1.5), A)).toBe(true);
  });

  it("holds the old shot up to the boundary, then eases away from it with no jump", () => {
    const tl = two();
    expect(near(tl.cameraAt(3 - 1e-9), A)).toBe(true);
    expect(near(tl.cameraAt(3), A)).toBe(true); // exact boundary frame: no pop
    expect(dist(tl.cameraAt(3.1), A)).toBeGreaterThan(0.01);
  });

  it("lands exactly on the new shot after `transition` seconds and stays there", () => {
    const tl = two({ transition: 0.8 });
    expect(near(tl.cameraAt(3.8), B)).toBe(true);
    expect(near(tl.cameraAt(4.5), B)).toBe(true);
    expect(near(tl.cameraAt(6), B)).toBe(true);
    expect(near(tl.cameraAt(3.6), B, 1e-3)).toBe(false); // 75% of the way: still clearly moving
  });

  it("is slow in, slow out", () => {
    const tl = two({ transition: 1 });
    const total = dist(A, B);
    const moved = (t) => dist(tl.cameraAt(t), A) / total;
    expect(moved(3.1)).toBeLessThan(0.02); // barely started after 10%
    expect(moved(3.5)).toBeCloseTo(0.5, 1); // about halfway at the midpoint
    expect(moved(3.9)).toBeGreaterThan(0.97); // nearly there after 90%
  });

  it("sweeps monotonically round the arc without dipping towards the subject", () => {
    const tl = two({ transition: 1 });
    let lastAngle = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const p = tl.cameraAt(3 + i / 100);
      expect(horizontal(p)).toBeCloseTo(10, 6);
      const angle = Math.atan2(p.pos[0], p.pos[2]);
      expect(angle).toBeGreaterThanOrEqual(lastAngle - 1e-12);
      lastAngle = angle;
    }
  });

  it("transition 0 is a hard cut, exactly on the boundary frame", () => {
    const tl = two({ transition: 0 });
    expect(near(tl.cameraAt(3 - 1e-6), A)).toBe(true);
    expect(near(tl.cameraAt(3), B)).toBe(true);
  });

  it("uses the sheet default, and a cue's own transition overrides it", () => {
    expect(near(two({}, 0.2).cameraAt(3.2), B)).toBe(true); // default 0.2
    expect(near(two({}, 0.2).cameraAt(3.1), B, 1e-3)).toBe(false);
    expect(near(two({ transition: 0.4 }, 0.2).cameraAt(3.3), B, 1e-3)).toBe(false); // own 0.4 wins
    expect(near(two({ transition: 0.4 }, 0.2).cameraAt(3.4), B)).toBe(true);
    expect(near(two({}, 0).cameraAt(3), B)).toBe(true); // default 0 = cut
  });

  it("built-in default is 0.5 seconds", () => {
    const tl = two();
    expect(near(tl.cameraAt(3.5), B)).toBe(true);
    expect(near(tl.cameraAt(3.3), B, 1e-3)).toBe(false);
  });

  it("a transition longer than its cue never makes the camera jump at the next boundary", () => {
    // B lasts 1s but wants 3s to ease in, so it is still mid-move when C takes over.
    const tl = timeline([cue(0, 3, A), cue(3, 4, B, { transition: 3 }), cue(4, 8, C, { transition: 0.5 })]);
    const atB = tl.cameraAt(4 - 1e-9);
    expect(dist(atB, A)).toBeGreaterThan(0.01); // started moving
    expect(near(atB, B, 1e-3)).toBe(false); // but has not arrived
    expect(near(tl.cameraAt(4), atB, 1e-6)).toBe(true); // C eases from exactly here
    expect(near(tl.cameraAt(4.5), C)).toBe(true);
  });

  it("holds still through a gap, then eases into the next cue from where it was left", () => {
    const tl = timeline([cue(0, 2, A), cue(4, 6, B)]);
    for (const t of [2, 2.5, 3, 3.99]) expect(near(tl.cameraAt(t), A), `t=${t}`).toBe(true);
    expect(near(tl.cameraAt(4), A)).toBe(true);
    expect(dist(tl.cameraAt(4.2), A)).toBeGreaterThan(0.01);
    expect(near(tl.cameraAt(4.5), B)).toBe(true);
  });

  it("a leading gap rests on the first shot, so nothing pops when it starts", () => {
    const tl = timeline([cue(2, 5, A)]);
    expect(near(tl.cameraAt(0), A)).toBe(true);
    expect(near(tl.cameraAt(1.9), A)).toBe(true);
    expect(near(tl.cameraAt(2), A)).toBe(true);
  });

  it("with overlapping cues the move happens when the displayed cue changes", () => {
    const tl = timeline([cue(0, 4, A), cue(2, 6, B)]);
    expect(near(tl.cameraAt(2.5), A)).toBe(true); // B has started but A is still shown
    expect(near(tl.cameraAt(4), A)).toBe(true);
    expect(dist(tl.cameraAt(4.2), A)).toBeGreaterThan(0.01);
    expect(near(tl.cameraAt(4.5), B)).toBe(true);
  });

  it("is safe past the end, before the start, and for bad input", () => {
    const tl = two();
    expect(near(tl.cameraAt(100), B)).toBe(true);
    expect(near(tl.cameraAt(6), B)).toBe(true);
    expect(near(tl.cameraAt(-5), A)).toBe(true);
    for (const t of [NaN, undefined, Infinity, "x", null]) {
      const p = tl.cameraAt(t);
      expect(p.pos.every(Number.isFinite), String(t)).toBe(true);
    }
  });

  it("past the last shot, a camera that moves during its cue stops at its final pose", () => {
    const drifting = (c, t) => pose([t, 1, 10]); // slides along x as time passes
    const tl = buildTimeline([cue(0, 3, A), cue(3, 6, B, { transition: 0 })], { poseOf: drifting });
    expect(tl.cameraAt(6).pos[0]).toBeCloseTo(6, 9);
    expect(tl.cameraAt(60).pos[0]).toBeCloseTo(6, 9);
  });

  it("an empty cue list gives the default camera", () => {
    expect(buildTimeline([]).cameraAt(1)).toEqual(DEFAULT_CAMERA);
    expect(buildTimeline(undefined).cameraAt(1)).toEqual(DEFAULT_CAMERA);
  });

  it("is a pure function of time: order of calls and rebuilding change nothing", () => {
    const cues = [cue(0, 3, A), cue(3, 4, B, { transition: 2 }), cue(5, 9, C)];
    const times = Array.from({ length: 300 }, (_, i) => i / 30);
    const forward = timeline(cues).cameraAt;
    const expected = times.map((t) => JSON.stringify(forward(t)));

    const shuffled = [...times.keys()].sort((a, b) => ((a * 7919) % 301) - ((b * 7919) % 301));
    const other = timeline(cues).cameraAt; // an independent timeline
    for (const i of shuffled) expect(JSON.stringify(other(times[i])), `t=${times[i]}`).toBe(expected[i]);
    for (const i of shuffled) expect(JSON.stringify(forward(times[i]))).toBe(expected[i]);
  });
});

// ---- crossfade ------------------------------------------------------------

describe("blendAt", () => {
  const a = cue(0, 3, A);
  const b = cue(3, 6, B, { transition: 1 });
  const c = cue(8, 10, C);

  it("is null while a cue is on its own, including the whole first cue", () => {
    const tl = timeline([a, b]);
    for (const t of [0, 1.5, 2.99, 4.01, 5, 6, 100]) expect(tl.blendAt(t), `t=${t}`).toBeNull();
  });

  it("starts fully on the outgoing cue at the boundary frame, so nothing pops", () => {
    const f = timeline([a, b]).blendAt(3);
    expect(f.from).toBe(a);
    expect(f.k).toBe(0);
  });

  it("runs 0..1 over `transition` seconds with the same easing as the camera", () => {
    const tl = timeline([a, b]);
    expect(tl.blendAt(3.5).k).toBeCloseTo(0.5, 9);
    expect(tl.blendAt(3.25).k).toBeCloseTo(4 * 0.25 ** 3, 9); // ease-in cubic
    let last = -1;
    for (let i = 0; i < 100; i++) {
      const f = tl.blendAt(3 + i / 100);
      expect(f.k).toBeGreaterThanOrEqual(last);
      last = f.k;
    }
    expect(tl.blendAt(3.999)).not.toBeNull();
    expect(tl.blendAt(4)).toBeNull(); // done: the new rig is alone
  });

  it("agrees with cameraAt: the fade and the camera finish together", () => {
    const tl = timeline([a, b]);
    for (let i = 0; i <= 120; i++) {
      const t = 2.5 + i / 60;
      const f = tl.blendAt(t);
      const cameraDone = near(tl.cameraAt(t), B);
      expect(f === null, `t=${t}`).toBe(cameraDone || t < 3 || t >= 4);
    }
  });

  it("transition 0 is a hard cut for the rigs too", () => {
    const tl = timeline([a, cue(3, 6, B, { transition: 0 })]);
    expect(tl.blendAt(3)).toBeNull();
    expect(tl.blendAt(3.1)).toBeNull();
    expect(timeline([a, cue(3, 6, B)], 0).blendAt(3)).toBeNull(); // sheet default 0
  });

  it("uses the sheet default and the per-cue override", () => {
    expect(timeline([a, cue(3, 6, B)], 2).blendAt(4.5).k).toBeCloseTo(1 - 0.5 ** 3 / 2, 9); // 75% in
    expect(timeline([a, cue(3, 6, B)], 2).blendAt(4.9)).not.toBeNull();
    expect(timeline([a, cue(3, 6, B)], 2).blendAt(5.1)).toBeNull();
    expect(timeline([a, cue(3, 6, B, { transition: 0.2 })], 2).blendAt(3.3)).toBeNull();
  });

  it("a cue after a gap fades in from an empty stage", () => {
    const tl = timeline([a, c]); // gap 3..8
    expect(tl.blendAt(5)).toBeNull(); // inside the gap: nothing to fade
    const f = tl.blendAt(8.25);
    expect(f.from).toBeNull();
    expect(f.k).toBeGreaterThan(0);
    expect(f.k).toBeLessThan(1);
    expect(tl.blendAt(8.5)).toBeNull();
  });

  it("a cue that follows a leading gap fades in from empty; one at t=0 does not", () => {
    expect(timeline([cue(2, 5, A)]).blendAt(2.25).from).toBeNull();
    expect(timeline([cue(0, 5, A)]).blendAt(0.1)).toBeNull();
  });

  it("a cue followed by a gap cuts to the empty stage", () => {
    const tl = timeline([a, c]);
    expect(tl.blendAt(3)).toBeNull();
    expect(tl.blendAt(3.1)).toBeNull();
  });

  it("with overlaps, fades between the cues actually displayed", () => {
    const tl = timeline([cue(0, 4, A), cue(2, 6, B)]);
    expect(tl.blendAt(2.5)).toBeNull(); // B has started, A is still displayed
    expect(tl.blendAt(4.25).from.pose).toBe(A);
  });

  it("past the end, a last cue shorter than its fade holds its final state, like the camera", () => {
    const tl = timeline([a, cue(3, 3.4, B, { transition: 1 })]);
    const end = tl.blendAt(3.4);
    expect(end).not.toBeNull();
    expect(tl.blendAt(100)).toEqual(end);
    expect(near(tl.cameraAt(100), tl.cameraAt(3.4))).toBe(true);
  });

  it("is safe past the end, before the start, for bad input and empty sheets", () => {
    const tl = timeline([a, b]);
    expect(tl.blendAt(100)).toBeNull();
    expect(tl.blendAt(-3)).toBeNull();
    for (const t of [NaN, undefined, "x", null, Infinity]) expect(() => tl.blendAt(t)).not.toThrow();
    expect(buildTimeline([]).blendAt(1)).toBeNull();
  });

  it("is a pure function of time", () => {
    const cues = [a, b, c];
    const one = timeline(cues);
    const two = timeline(cues);
    const times = Array.from({ length: 330 }, (_, i) => i / 30);
    const want = times.map((t) => JSON.stringify(one.blendAt(t), (k, v) => (k === "from" ? v?.start : v)));
    for (const i of [...times.keys()].reverse()) {
      expect(JSON.stringify(two.blendAt(times[i]), (k, v) => (k === "from" ? v?.start : v))).toBe(want[i]);
    }
  });
});

// ---- real rigs ------------------------------------------------------------

describe("rig camera shots", () => {
  const at = (action, u) => cuePose({ action, start: 0, end: 1, params: {} }, u);

  it("keeps the shots the rigs had before transitions existed", () => {
    const orbit0 = at("CAMERA_ORBIT_PUSH", 0);
    expect(orbit0.pos[0]).toBeCloseTo(Math.sin(-0.65) * 9.2, 9);
    expect(orbit0.pos[1]).toBeCloseTo(1.4, 9);
    expect(orbit0.pos[2]).toBeCloseTo(Math.cos(0.65) * 9.2, 9);
    expect(orbit0.look).toEqual([0, 0.1, 0]);
    const orbit1 = at("CAMERA_ORBIT_PUSH", 1);
    expect(orbit1.pos[0]).toBeCloseTo(Math.sin(0.65) * 6.4, 9);
    expect(orbit1.pos[1]).toBeCloseTo(0.6, 9);

    expect(at("CARTOGRAPHY_TRACE", 0)).toEqual({ pos: [-1.4, 1.9, 9.0], look: [0, -0.7, -0.4] });
    const carto1 = at("CARTOGRAPHY_TRACE", 1);
    expect(carto1.pos[0]).toBeCloseTo(1.4, 9);
    expect(carto1.pos[2]).toBeCloseTo(7.2, 9);

    expect(at("HOLD_RESOLVE", 0)).toEqual({ pos: [0, 1.0, 7.5], look: [0, 0, 0] });
    expect(at("HOLD_RESOLVE", 1).pos[2]).toBeCloseTo(8.6, 9);
  });

  it("every other rig uses the default camera", () => {
    const own = ["CARTOGRAPHY_TRACE", "CAMERA_ORBIT_PUSH", "HOLD_RESOLVE"];
    for (const id of Object.keys(ACTION_REGISTRY)) {
      if (own.includes(id)) continue;
      expect(at(id, 0.5), id).toEqual(DEFAULT_CAMERA);
    }
  });

  it("every camera shot is a pure function returning three finite numbers per field", () => {
    for (const [id, entry] of Object.entries(ACTION_REGISTRY)) {
      for (const u of [0, 0.25, 0.5, 1]) {
        const a = at(id, u);
        expect(a, `${id} u=${u}`).toEqual(at(id, u));
        for (const key of ["pos", "look"]) {
          expect(a[key]).toHaveLength(3);
          expect(a[key].every(Number.isFinite), `${id} ${key}`).toBe(true);
        }
      }
      if (entry.camera) expect(typeof entry.camera).toBe("function");
    }
  });

  it("no rig moves the camera from update(): that would bypass the transition", () => {
    for (const [id, entry] of Object.entries(ACTION_REGISTRY)) {
      expect(entry.update.toString(), id).not.toMatch(/\bcam\b|camera\.|\.lookAt/);
    }
  });

  it("applyCue points the real camera at the pose it is given", () => {
    const rig = new ActionRig(new THREE.Scene(), new THREE.Color("#FF2975"));
    const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
    const p = pose([3, 2, 7], [1, 0.5, 0]);
    rig.applyCue({ action: "VAULT_LOCK", start: 0, end: 2, params: {} }, 0.5, 1, camera, null, p);
    camera.updateMatrixWorld(true);
    expect(camera.position.toArray()).toEqual([3, 2, 7]);
    const want = new THREE.Vector3(1, 0.5, 0).sub(camera.position).normalize();
    expect(camera.getWorldDirection(new THREE.Vector3()).distanceTo(want)).toBeLessThan(1e-9);
  });

  it("without a pose, applyCue uses the cue's own shot, with no transition", () => {
    const rig = new ActionRig(new THREE.Scene(), new THREE.Color("#FF2975"));
    const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
    const c = { action: "CAMERA_ORBIT_PUSH", start: 0, end: 2, params: {} };
    rig.applyCue(c, 1, 2, camera);
    expect(camera.position.x).toBeCloseTo(Math.sin(0.65) * 6.4, 9);
  });
});

describe("camera across real rigs", () => {
  // SIGNAL_ARC (default shot) into CAMERA_ORBIT_PUSH (orbit shot): the same
  // node network seen from a different place, a large camera move.
  const cues = (params) => [
    { start: 0, end: 3, action: "SIGNAL_ARC", params: {} },
    { start: 3, end: 6, action: "CAMERA_ORBIT_PUSH", params },
  ];
  const biggestStep = (tl) => {
    let worst = 0;
    for (let f = 80; f < 130; f++) {
      worst = Math.max(worst, dist(tl.cameraAt(f / 30), tl.cameraAt((f + 1) / 30)));
    }
    return worst;
  };

  it("eased: no single frame moves the camera more than a modest step", () => {
    expect(biggestStep(buildTimeline(cues({ transition: 0.5 })))).toBeLessThan(1.5);
  });

  it("hard cut: the camera jumps most of the way in one frame", () => {
    expect(biggestStep(buildTimeline(cues({ transition: 0 })))).toBeGreaterThan(5);
  });

  it("the default (no transition set anywhere) is eased", () => {
    expect(biggestStep(buildTimeline(cues({})))).toBeLessThan(1.5);
  });
});
