// Public face of the rig system. Everything lives in ./rigs/:
//
//   registry.js        ACTION_REGISTRY, the single source of truth for cue actions
//   entries-motion.js  registry entries for the motion and geometry rigs
//   entries-lukso.js   registry entries for the LUKSO and Universal Profile rigs
//   parts-motion.js    scene builders for the motion rigs
//   parts-lukso.js     scene builders for the LUKSO rigs
//   rig.js             ActionRig: shared stage, materials, badges, applyCue()
//   camera.js          each rig's camera shot (DEFAULT_CAMERA, cuePose)
//   limits.js          PARAM_LIMITS, clampParam, clampRange
//   shapes.js          shape lists and geometry factories
//   badge.js           text badges
//   easing.js          easing curves
//
// Import from here; the layout underneath can change.

export { easeInOutCubic, easeOutCubic } from "./rigs/easing.js";
export {
  NODE_SHAPES,
  MONOLITH_SHAPES,
  MONOLITH_MAX_COUNT,
  createNodeGeometry,
  createMonolithGeometry,
} from "./rigs/shapes.js";
export { PARAM_LIMITS, clampParam, clampRange } from "./rigs/limits.js";
export { DEFAULT_CAMERA, cuePose } from "./rigs/camera.js";
export { ACTION_REGISTRY, ACTION_IDS } from "./rigs/registry.js";
export { ActionRig } from "./rigs/rig.js";
