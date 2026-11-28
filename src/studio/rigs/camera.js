// Each rig can have its own camera shot (`camera()` in its registry entry).
// This turns a cue into a camera pose; the timeline eases between poses.

import { cueProgress } from "../cues.js";
import { PARAM_LIMITS, clampParam } from "./limits.js";
import { ACTION_REGISTRY } from "./registry.js";

// The camera when no rig overrides it.
export const DEFAULT_CAMERA = { pos: [0, 1.0, 8.8], look: [0, 0, 0] };

export function poseFor(cue, u, timeSec) {
  const entry = cue ? ACTION_REGISTRY[cue.action] : null;
  const pose = {
    pos: [...DEFAULT_CAMERA.pos],
    look: [...DEFAULT_CAMERA.look],
  };
  if (!entry || !entry.camera) return pose;

  const params = cue.params || {};
  const L = PARAM_LIMITS;
  const speed = clampParam(params.speed, L.speed.default, L.speed.min, L.speed.max);
  const shot =
    entry.camera({
      u,
      t: timeSec * speed,
      local: Math.max(0, timeSec - cue.start) * speed,
      params,
    }) || {};
  if (shot.pos) pose.pos = [...shot.pos];
  if (shot.look) pose.look = [...shot.look];
  return pose;
}

/**
 * Where the cue's own camera is at `timeSec`, ignoring any transition from the
 * previous cue. A pure function of (cue, time). The camera timeline calls this
 * to learn where each shot starts, ends and is headed.
 * @returns {{ pos: number[3], look: number[3] }}
 */
export function cuePose(cue, timeSec) {
  return poseFor(cue, cueProgress(cue, timeSec), timeSec);
}
