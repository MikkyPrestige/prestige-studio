import { LUKSO_ENTRIES } from "./entries-lukso.js";
import { MOTION_ENTRIES } from "./entries-motion.js";

/**
 * ACTION_REGISTRY is the single source of truth for cue actions.
 *
 * - schema.js derives VALID_ACTIONS from its keys.
 * - scripts/gen-rigs-doc.mjs generates rigs_and_shapes_reference.md from it.
 *
 * Each entry:
 *   category - "motion" | "lukso"
 *   summary  - one line describing what the viewer sees
 *   params   - rig-specific params, as text for the generated docs
 *   keys     - optional: the rig-specific param keys it reads (besides the
 *              shared ones, and label/labels on "lukso" rigs). The cue-sheet
 *              validator uses this to flag params that would do nothing.
 *   camera   - optional (ctx) => { pos?: [x,y,z], look?: [x,y,z] }: this rig's
 *              own camera shot, a pure function of ctx. Missing fields use
 *              DEFAULT_CAMERA. The camera timeline eases between cues' shots,
 *              so rigs must NOT touch the camera from update().
 *   update   - (rig, { u, t, local, params, ... }) => void
 *              u     0..1 progress through the cue
 *              t     global time in seconds, already multiplied by params.speed
 *              local seconds since the cue started, also multiplied by speed
 *              time  real time in seconds (not affected by speed)
 *              energy   current audio loudness 0..1 (0 when no audio or react=0)
 *              energyAt (seconds) => 0..1, or null when there is no audio
 */
export const ACTION_REGISTRY = {
  ...MOTION_ENTRIES,
  ...LUKSO_ENTRIES,
};

export const ACTION_IDS = Object.keys(ACTION_REGISTRY);
