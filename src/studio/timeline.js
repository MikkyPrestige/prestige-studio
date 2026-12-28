// Camera and crossfade timeline: eases from one cue to the next.
//
// Each rig has its own camera shot (see `camera()` in the rig entries, src/studio/rigs/). Without a
// timeline the camera and the rig would both jump the instant one cue hands
// over to the next. The timeline works out which cue is on screen when (a
// "shot"), remembers where the camera was when the previous shot ended, and
// blends from that pose into the new shot's pose over a short, eased window.
// During the same window `blendAt` reports how far the previous rig has faded
// into the new one, so the renderer can crossfade them.
//
// Everything here is a pure function of (cues, time). Nothing depends on what
// was rendered before, so scrubbing, preview playback and MP4 export all see
// the same camera for the same time.

import { BOUNDARY_EPS, getActiveCue } from "./cues.js";
import { CAPTION_FADE_SEC, activeWordIndex, captionText, cueWordStarts } from "./captions.js";
import {
  DEFAULT_CAMERA,
  PARAM_LIMITS,
  cuePose,
  easeInOutCubic,
  easeOutCubic,
} from "./actions.js";
import { STYLED_SEC, easeSine, resolveStyle } from "./transitions.js";

const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * k;

const clonePose = (p) => ({ pos: [...p.pos], look: [...p.look] });
const isFiniteNumber = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * Seconds the camera takes to ease into `cue`: params.transition if set, else
 * the sheet's default, else the built-in default. 0 means a hard cut.
 * (buildTimeline further limits it to the time the cue is on screen.)
 */
export function resolveTransition(cue, sheetDefault, fallback = PARAM_LIMITS.transition.default) {
  const L = PARAM_LIMITS.transition;
  const pick = (v) =>
    isFiniteNumber(v) ? Math.min(L.max, Math.max(L.min, v)) : null;
  return pick(cue?.params?.transition) ?? pick(sheetDefault) ?? fallback;
}

/**
 * Blends two camera poses. k is 0..1 and is used as given (ease it first).
 *
 * The look target is blended in a straight line. The camera position is
 * blended around that target in cylindrical coordinates (swing angle, distance,
 * height), taking the short way round. A straight line between two points on an
 * orbit cuts through the middle and makes the camera dip towards the subject;
 * this way a move from one side of the scene to the other sweeps along an arc.
 */
export function blendPose(a, b, k) {
  if (!(k > 0)) return clonePose(a);
  if (!(k < 1)) return clonePose(b);

  const look = a.look.map((v, i) => lerp(v, b.look[i], k));
  const ra = [a.pos[0] - a.look[0], a.pos[1] - a.look[1], a.pos[2] - a.look[2]];
  const rb = [b.pos[0] - b.look[0], b.pos[1] - b.look[1], b.pos[2] - b.look[2]];
  const da = Math.hypot(ra[0], ra[2]);
  const db = Math.hypot(rb[0], rb[2]);

  // Camera almost directly above or below its target: no meaningful swing
  // angle, so fall back to a straight blend.
  if (da < 1e-3 || db < 1e-3) {
    return { pos: a.pos.map((v, i) => lerp(v, b.pos[i], k)), look };
  }

  const ta = Math.atan2(ra[0], ra[2]);
  const tb = Math.atan2(rb[0], rb[2]);
  const TAU = Math.PI * 2;
  const delta = ((((tb - ta + Math.PI) % TAU) + TAU) % TAU) - Math.PI; // shortest way round
  const theta = ta + delta * k;
  const dist = lerp(da, db, k);
  const height = lerp(ra[1], rb[1], k);

  return {
    pos: [
      look[0] + dist * Math.sin(theta),
      look[1] + height,
      look[2] + dist * Math.cos(theta),
    ],
    look,
  };
}

/**
 * Builds the camera timeline for a list of cues.
 *
 * @param {object[]} cues  { start, end, action, params }
 * @param {object}   [opts]
 * @param {number}   [opts.defaultTransition]  sheet-level seconds, see resolveTransition
 * @param {Function} [opts.poseOf]  (cue, timeSec) => pose; injectable for tests
 * @returns {{
 *   segments: { from: number, to: number, cue: object|null }[],
 *   cueAt: (t: number) => object|null,
 *   blendAt: (t: number) => { from: object|null, k: number }|null,
 *   captionsAt: (t: number) => { text: string, alpha: number, lift: number, active?: number }[],
 *     (`active` is the index of the word being spoken, only on cues with valid wordStarts),
 *   cameraAt: (t: number) => { pos: number[], look: number[] },
 * }}
 */
export function buildTimeline(
  cues,
  { defaultTransition, defaultStyle, poseOf = cuePose } = {},
) {
  const list = Array.isArray(cues) ? cues : [];

  // 1) Split time at every cue start and end, and name the cue shown in each
  //    piece using the same rule as playback (getActiveCue), so the camera
  //    always agrees with what is on screen, overlaps and gaps included.
  const points = [0];
  for (const t of [...new Set(list.flatMap((c) => [c.start, c.end]))].sort((a, b) => a - b)) {
    if (t - points[points.length - 1] > BOUNDARY_EPS) points.push(t);
  }
  const segments = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const from = points[i];
    const to = points[i + 1];
    const cue = getActiveCue(list, (from + to) / 2);
    const prev = segments[segments.length - 1];
    if (prev && prev.cue === cue) prev.to = to;
    else segments.push({ from, to, cue });
  }

  // 2) Walk the shots in order. `held` is the pose the camera was in when the
  //    previous shot ended; it is what the next shot eases away from.
  const firstShot = segments.find((s) => s.cue);
  const leadPose = firstShot ? poseOf(firstShot.cue, firstShot.from) : DEFAULT_CAMERA;
  let held = null;

  const poseInShot = (seg, t) => {
    const base = poseOf(seg.cue, t);
    if (seg.enter && seg.duration > 0) {
      const into = t - seg.from;
      if (into < seg.duration) {
        return blendPose(seg.enter, base, easeInOutCubic(clamp01(into / seg.duration)));
      }
    }
    return base;
  };

  segments.forEach((seg, i) => {
    // What was on screen just before this shot: a cue, or null for a gap
    // (an empty stage). Undefined for the very first shot: nothing to fade from.
    seg.hasPrev = i > 0;
    seg.prevCue = i > 0 ? segments[i - 1].cue : null;
    if (seg.cue) {
      seg.enter = held; // null for the first shot: nothing to ease from
      // A transition can't outlast the cue's time on screen. That way the
      // camera and the fade have always arrived by the time the next cue
      // takes over, and a short cue never hands over half-faded (a pop).
      seg.style = resolveStyle(seg.cue, defaultStyle, i);
      // A cut takes no time at all: camera, rig and caption change together.
      const fallback = seg.style === "fade" ? undefined : STYLED_SEC;
      seg.duration = seg.style === "cut" ? 0 : Math.min(resolveTransition(seg.cue, defaultTransition, fallback), seg.to - seg.from);
      held = poseInShot(seg, seg.to);
    } else {
      seg.enter = null;
      seg.duration = 0;
    }
    seg.rest = held; // what a gap shows: the camera stays where it was left
  });

  // 3) Evaluate at any time.
  const segmentAt = (t) => {
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segments[mid].from <= t + BOUNDARY_EPS) lo = mid;
      else hi = mid - 1;
    }
    return segments[lo];
  };

  return {
    segments,
    cueAt: (t) => getActiveCue(list, t),
    /**
     * The crossfade in progress at time t, or null when one cue is showing on
     * its own. `from` is the cue fading out (null = empty stage, for the
     * first cue after a gap) and `k` runs 0..1 with the same easing as the
     * camera: at k=0 the old rig is fully visible, at k=1 the new one is.
     */
    blendAt(t) {
      if (!segments.length) return null;
      const time = Number.isFinite(t) ? Math.max(0, t) : 0;
      const seg = segmentAt(time);
      if (!seg.cue || !seg.hasPrev || !(seg.duration > 0)) return null;
      const into = Math.min(time, seg.to) - seg.from;
      if (into >= seg.duration - BOUNDARY_EPS) return null;
      const ease = seg.style === "fade" ? easeInOutCubic : easeSine;
      const blend = { from: seg.prevCue, k: ease(clamp01(into / seg.duration)) };
      if (seg.style !== "fade") blend.style = seg.style;
      return blend;
    },
    /**
     * The captions to draw at time t: none or one (the layer list has room for
     * two, but the old caption has gone before the new one appears). `alpha`
     * is 0..1; `lift` is the vertical drift, -1 (fully up, leaving) .. 0
     * (resting) .. +1 (fully down, arriving).
     *
     * A caption follows the cue on screen. When it changes it fades over
     * CAPTION_FADE_SEC (less if the transition is shorter; 0 = cut). The first
     * cue of the clip is shown at once, an identical caption on the next cue
     * stays put, and a caption leaving into a gap fades out. At the very end
     * of the clip the last caption is held.
     */
    captionsAt(t) {
      if (!segments.length) return [];
      const time = Number.isFinite(t) ? Math.max(0, t) : 0;
      const seg = segmentAt(time);
      const into = Math.min(time, seg.to) - seg.from;
      const now = seg.cue ? captionText(seg.cue) : "";
      // When the cue has word times, the layer says which word is being spoken.
      const wordTimes = now ? cueWordStarts(seg.cue) : null;
      const nowLayer = (alpha, lift) => (wordTimes
        ? { text: now, alpha, lift, active: activeWordIndex(wordTimes, time) }
        : { text: now, alpha, lift });
      const before = seg.hasPrev ? captionText(seg.prevCue) : "";
      const fade = seg.cue
        ? Math.min(CAPTION_FADE_SEC, seg.duration)
        : Math.min(CAPTION_FADE_SEC, seg.to - seg.from, resolveTransition(null, defaultTransition));

      if (seg.hasPrev && before !== now && fade > 0 && into < fade - BOUNDARY_EPS) {
        // Swapping one caption for another: the old one leaves in the first
        // half of the window and the new one arrives in the second, so the two
        // never overprint each other. A caption that only fades in or only
        // fades out uses the whole window.
        const x = clamp01(into / fade);
        const swap = before && now;
        const out = easeOutCubic(swap ? clamp01(x * 2) : x);
        const inn = easeOutCubic(swap ? clamp01(x * 2 - 1) : x);
        const layers = [];
        if (before) layers.push({ text: before, alpha: 1 - out, lift: 0 - out });
        if (now) layers.push(nowLayer(inn, 1 - inn));
        return layers.filter((l) => l.alpha > 0);
      }
      return now ? [nowLayer(1, 0)] : [];
    },
    cameraAt(t) {
      if (!segments.length) return clonePose(DEFAULT_CAMERA);
      const time = Number.isFinite(t) ? Math.max(0, t) : 0;
      const seg = segmentAt(time);
      if (!seg.cue) return clonePose(seg.rest || leadPose);
      return poseInShot(seg, Math.min(time, seg.to));
    },
  };
}
