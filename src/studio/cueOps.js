// Adding, splitting and deleting cues at the playhead. No DOM.
//
// Two layers, like cueDrag.js:
//   plan*      work out what would happen from the cues the strip is showing
//              ({ ok: true, ... } or { ok: false, reason }), so the buttons can
//              say what they will do and why they can't.
//   applyCueOp writes the planned change into the editor's JSON. It refuses
//              (and returns an error, never a half-written text) when the text
//              no longer matches the timeline or the result would not validate.

import { MIN_LEN } from "./cueDrag.js";
import { validateCueSheet, formatProblem } from "./validate.js";

export const NEW_CUE_SEC = 2; // length of a new cue when there is room for it

const EPS = 1e-6;
const to2 = (v) => Math.round(v * 100) / 100; // everything is placed to 10 ms
const clean = (v) => Math.round(v * 1000) / 1000;
const fail = (reason) => ({ ok: false, reason });
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// Cues are half-open, [start, end), the same rule playback uses.
const covers = (c, t) => !!c && t >= c.start - EPS && t < c.end - EPS;

/** Index of the first cue (in array order) on screen at `time`, or -1. */
export function cueIndexAt(cues, time) {
  return cues.findIndex((c) => covers(c, to2(time)));
}

/** A new cue at the playhead, filling the gap up to the next cue (at most NEW_CUE_SEC). */
export function planAdd({ cues, time, duration, len = NEW_CUE_SEC }) {
  const t = to2(time);
  if (!Number.isFinite(t) || !(duration > 0)) return fail("There is no playhead position to add a cue at.");
  if (t >= duration - EPS) return fail("The playhead is at the end of the clip. Move it earlier to add a cue.");
  const inside = cues.findIndex((c) => covers(c, t));
  if (inside !== -1) return fail(`The playhead is inside cue ${inside + 1}. Move it to an empty part of the timeline to add a cue, or split that cue.`);

  let limit = duration;
  for (const c of cues) if (c && c.start > t + EPS && c.start < limit) limit = c.start;
  const room = clean(limit - t);
  if (room < MIN_LEN - EPS) return fail(`Only ${room.toFixed(2)}s is free here and a cue needs at least ${MIN_LEN}s. Move the playhead to a bigger gap.`);

  const end = clean(t + Math.min(len, room));
  const next = cues.findIndex((c) => c && c.start > t + EPS);
  return { ok: true, type: "add", start: t, end, at: next === -1 ? cues.length : next };
}

/** Cuts the cue under the playhead in two. Each half must be at least MIN_LEN long. */
export function planSplit({ cues, time }) {
  const t = to2(time);
  const index = cues.findIndex((c) => covers(c, t));
  if (index === -1) return fail("No cue is on screen at the playhead. Move it onto a cue to split it.");
  const c = cues[index];
  if (t - c.start < MIN_LEN - EPS || c.end - t < MIN_LEN - EPS) {
    return fail(`Cue ${index + 1} can't be split here: each half needs at least ${MIN_LEN}s. Move the playhead further from its edges.`);
  }
  return { ok: true, type: "split", index, time: t };
}

/** Removes the cue under the playhead. `duration` lets the writer keep the clip length. */
export function planDelete({ cues, time, duration }) {
  const index = cues.findIndex((c) => covers(c, to2(time)));
  if (index === -1) return fail("No cue is on screen at the playhead. Move it onto the cue you want to delete.");
  if (cues.length === 1) return fail("A sheet needs at least one cue, so the last one can't be deleted.");
  return { ok: true, type: "delete", index, duration };
}

/**
 * The action to preselect for a new cue: the one from the cue that starts
 * closest before the playhead, else the first one after it, else `fallback`.
 */
export function suggestAction(cues, time, fallback = "") {
  const t = to2(time);
  let before = null;
  let after = null;
  for (const c of cues) {
    if (!c || typeof c.action !== "string") continue;
    if (c.start <= t + EPS) { if (!before || c.start >= before.start) before = c; }
    else if (!after || c.start < after.start) after = c;
  }
  return (before || after)?.action ?? fallback;
}

// The editor text must still be the sheet the strip is showing: same number of
// cues, and the same action and times in every slot. Otherwise the indexes the
// plan was made with would point at the wrong cues.
export function inSync(parsed, snapshot) {
  if (!isObject(parsed) || !Array.isArray(parsed.cues) || parsed.cues.length !== snapshot.length) return false;
  return snapshot.every((s, i) => {
    const c = parsed.cues[i];
    return isObject(c) && c.action === s.action && c.start === s.start && c.end === s.end;
  });
}

// Puts `key` just before `beforeKey` so a pinned duration sits with the other
// top-level settings and not after the cue list.
export function insertKey(obj, beforeKey, key, value) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === beforeKey) out[key] = value;
    out[k] = v;
  }
  if (!(key in out)) out[key] = value;
  return out;
}

const OUT_OF_SYNC = "Could not change the cues. The editor text no longer matches the timeline. Apply it first.";

/**
 * Writes a planned change into the editor's JSON.
 *
 * @param {string} text      the editor text
 * @param {object} plan      from planAdd / planSplit / planDelete; an add also
 *                           needs `action` and may carry `caption`
 * @param {object[]} snapshot  the cues the plan was made from (the strip's cues)
 * @returns {{ text: string, message: string } | { error: string }}
 */
export function applyCueOp(text, plan, snapshot) {
  if (!plan || plan.ok === false) return { error: plan?.reason || "That change is not possible." };
  let parsed;
  try { parsed = JSON.parse(text); } catch { return { error: OUT_OF_SYNC }; }
  if (!inSync(parsed, snapshot)) return { error: OUT_OF_SYNC };

  const cues = parsed.cues;
  let message;

  if (plan.type === "add") {
    if (typeof plan.action !== "string" || plan.action === "") return { error: "Choose an action for the new cue." };
    if (!Number.isInteger(plan.at) || plan.at < 0 || plan.at > cues.length) return { error: OUT_OF_SYNC };
    const cue = { start: plan.start, end: plan.end, action: plan.action };
    const caption = typeof plan.caption === "string" ? plan.caption.trim() : "";
    if (caption) cue.caption = caption;
    cues.splice(plan.at, 0, cue);
    message = `Added cue ${plan.at + 1}: ${plan.action}, ${plan.start.toFixed(2)}s to ${plan.end.toFixed(2)}s.`;
  } else if (plan.type === "split") {
    const c = cues[plan.index];
    if (!c || !(plan.time > c.start && plan.time < c.end)) return { error: OUT_OF_SYNC };
    const second = structuredClone(c);
    second.start = plan.time;
    // A transition describes how the original cue is entered. The second half
    // is entered from its own first half, so it falls back to the sheet default.
    if (isObject(second.params)) delete second.params.transition;
    delete second.transitionStyle;
    c.end = plan.time;
    cues.splice(plan.index + 1, 0, second);
    message = `Split cue ${plan.index + 1} at ${plan.time.toFixed(2)}s into cues ${plan.index + 1} and ${plan.index + 2}.`;
  } else if (plan.type === "delete") {
    if (!Number.isInteger(plan.index) || plan.index < 0 || plan.index >= cues.length || cues.length < 2) return { error: OUT_OF_SYNC };
    const [gone] = cues.splice(plan.index, 1);
    // Without a declared duration the clip is as long as its last cue, so
    // deleting that cue would silently shorten the clip. Keep the length.
    if (parsed.duration === undefined && Number.isFinite(plan.duration)) {
      const last = cues.reduce((m, c) => Math.max(m, c.end), 0);
      if (last < plan.duration - EPS) parsed = insertKey(parsed, "cues", "duration", plan.duration);
    }
    message = `Deleted cue ${plan.index + 1} (${gone.action}). Undo replace brings it back.`;
  } else {
    return { error: "That change is not possible." };
  }

  const next = JSON.stringify(parsed, null, 2);
  const check = validateCueSheet(next);
  if (!check.ok) {
    return { error: `That change would leave the sheet with an error, so nothing was changed. ${formatProblem(check.errors[0])}` };
  }
  return { text: next, message };
}
