// The cue strip under the stage: every cue as a block along the clip's time,
// a playhead, and tap/drag to scrub. All text is set with textContent.

import { layoutCues, rulerTicks, timeFromX, transitionSpans } from "../studio/cueLayout.js";
import { dragEdge, nudgeEdge } from "../studio/cueDrag.js";
import { createClassFlash } from "./inline-note.js";

const LANE_PX = 26;

const el = (tag, cls, props = {}) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const [k, v] of Object.entries(props)) {
    if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  return n;
};

const fmt = (n) => String(Math.round(n * 100) / 100);

/**
 * @param {object} o
 * @param {HTMLElement} o.container
 * @param {(timeSec: number) => void} o.onSeek  called while the person drags or taps
 * @param {(edits: {index:number,start:number,end:number}[], expect: object) => void} [o.onEdit]
 *   called once when an edge drag (or keyboard nudge) is finished. Without it the strip is read-only.
 * @param {() => number} [o.getTime]  the playhead, used as a snap point
 */
export function createCueStrip({ container, onSeek, onEdit = null, getTime = () => NaN }) {
  const ruler = el("div", "strip-ruler", { "aria-hidden": "true" });
  const track = el("div", "strip-track", { role: "group", "aria-label": "Cue timeline. Tap or drag to move the playhead." });
  const playhead = el("div", "strip-playhead", { "aria-hidden": "true" });
  const note = el("p", "strip-note");
  note.hidden = true;
  const readout = el("div", "strip-readout");
  readout.hidden = true;
  readout.setAttribute("aria-live", "off");
  container.append(ruler, track, readout, note);
  let focusAfter = null; // { index, edge } to refocus after a keyboard nudge rebuilds the strip

  let duration = 1;
  let cues = [];
  let blockEls = []; // by cue index
  let activeIndex = -1;

  function seekFromPointer(e) {
    const rect = track.getBoundingClientRect();
    onSeek(timeFromX(e.clientX - rect.left, rect.width, duration));
  }

  let dragging = false;
  track.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    try { track.setPointerCapture(e.pointerId); } catch { /* not supported: still works without capture */ }
    seekFromPointer(e);
  });
  track.addEventListener("pointermove", (e) => { if (dragging) seekFromPointer(e); });
  const stop = () => { dragging = false; };
  track.addEventListener("pointerup", stop);
  track.addEventListener("pointercancel", stop);

  // Enter or Space on a focused block (a click with no pointer) jumps to its start.
  track.addEventListener("click", (e) => {
    if (e.detail !== 0) return;
    const block = e.target.closest?.(".cue-block");
    if (block) onSeek(Number(block.dataset.start));
  });

  let lastTimeline = null;
  function update(sheet, timeline) {
    lastTimeline = timeline;
    duration = sheet.duration > 0 ? sheet.duration : 1;
    cues = sheet.cues || [];
    const { blocks, lanes, hidden } = layoutCues(cues, duration);
    const spans = transitionSpans(timeline?.segments, duration);

    ruler.replaceChildren(
      ...rulerTicks(duration).map((t) => {
        const tick = el("span", "strip-tick", { text: t.label });
        tick.style.left = `${t.left}%`;
        if (t.left > 94) tick.classList.add("end");
        return tick;
      }),
    );

    track.replaceChildren();
    track.style.height = `${lanes * LANE_PX + 4}px`;
    blockEls = [];
    for (const b of blocks) {
      const node = el("button", "cue-block", {
        type: "button",
        "aria-label": `Cue ${b.index + 1}: ${b.action}, ${fmt(b.start)} to ${fmt(b.end)} seconds${b.cutOff ? ", cut off by the clip length" : ""}`,
        title: b.caption ? `${b.action}\n${b.caption}` : b.action,
      });
      node.dataset.start = String(b.start);
      node.style.left = `${b.left}%`;
      node.style.width = `${b.width}%`;
      node.style.top = `${b.lane * LANE_PX + 2}px`;
      if (b.cutOff) node.classList.add("cut-off");
      const span = spans.find((s) => s.cue === cues[b.index]);
      if (span && b.width > 0) {
        const fade = el("span", "cue-fade", { "aria-hidden": "true" });
        fade.style.left = `${Math.max(0, ((span.left - b.left) / b.width) * 100)}%`;
        fade.style.width = `${Math.min(100, (span.width / b.width) * 100)}%`;
        node.append(fade);
      }
      node.append(el("span", "cue-label", { text: `${b.index + 1} ${b.action.replace(/_/g, " ").toLowerCase()}` }));
      track.append(node);
      blockEls[b.index] = node;
    }
    if (onEdit) for (const b of blocks) addHandles(b);
    track.append(playhead);
    if (focusAfter) {
      track.querySelector(`.cue-handle[data-index="${focusAfter.index}"][data-edge="${focusAfter.edge}"]`)?.focus();
      focusAfter = null;
    }

    note.hidden = hidden.length === 0;
    note.textContent = hidden.length
      ? `${hidden.length === 1 ? `Cue ${hidden[0] + 1} starts` : `Cues ${hidden.map((i) => i + 1).join(", ")} start`} after the clip ends, so ${hidden.length === 1 ? "it" : "they"} will not play.`
      : "";
    activeIndex = -1;
  }

  // ---- edge handles ----
  const pct = (t) => `${(Math.max(0, Math.min(duration, t)) / duration) * 100}%`;
  const NUDGE = 0.1;
  const NUDGE_BIG = 0.5;
  const SNAP_PX = 8;
  const expectActions = () => Object.fromEntries(cues.map((c, i) => [i, String(c.action ?? "")]));

  function addHandles(b) {
    for (const edge of ["start", "end"]) {
      const t = edge === "start" ? b.start : b.end;
      const h = el("button", `cue-handle ${edge}`, {
        type: "button",
        "data-index": String(b.index),
        "data-edge": edge,
        "aria-label": `Cue ${b.index + 1} ${edge}, ${fmt(t)} seconds. Drag, or use the arrow keys to move it.`,
        title: `Drag to move the ${edge} of cue ${b.index + 1}`,
      });
      h.style.left = `${edge === "start" ? b.left : b.left + b.width}%`;
      h.style.top = `${b.lane * LANE_PX + 2}px`;
      h.addEventListener("pointerdown", (e) => beginDrag(e, h, b.index, edge));
      h.addEventListener("keydown", (e) => nudge(e, b.index, edge));
      h.addEventListener("click", (e) => e.stopPropagation());
      track.append(h);
    }
  }

  function nudge(e, index, edge) {
    const dir = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : 0;
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    const r = nudgeEdge({ cues, index, edge, delta: dir * (e.shiftKey ? NUDGE_BIG : NUDGE), duration });
    if (r.edits.length === 0) return;
    focusAfter = { index, edge };
    onEdit(r.edits, expectActions());
    if (focusAfter) focusAfter = null; // nothing rebuilt the strip (edit refused)
  }

  function beginDrag(e, handle, index, edge) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation(); // do not scrub
    try { handle.setPointerCapture(e.pointerId); } catch { /* fine without capture */ }
    const rect = track.getBoundingClientRect();
    const snapWindow = rect.width > 0 ? (SNAP_PX / rect.width) * duration : 0;
    const startCues = cues.map((c) => ({ start: c.start, end: c.end }));
    let last = null;
    handle.classList.add("dragging");

    const compute = (ev) => dragEdge({
      cues: startCues, index, edge,
      time: timeFromX(ev.clientX - rect.left, rect.width, duration),
      duration, snapWindow, points: [getTime()],
    });
    const paint = (r) => {
      for (const ed of r.edits) {
        const node = blockEls[ed.index];
        if (!node) continue;
        const l = Math.min(ed.start, duration);
        const w = Math.max(0, Math.min(ed.end, duration) - l);
        node.style.left = pct(l);
        node.style.width = `${(w / duration) * 100}%`;
      }
      handle.style.left = pct(r.time);
      readout.hidden = false;
      readout.textContent = `Cue ${index + 1} ${edge} ${r.time.toFixed(2)}s${r.joint ? " (moves the next cut too)" : ""}${r.snapped ? " · snapped" : ""}`;
    };
    const move = (ev) => {
      const r = compute(ev);
      if (r.edits.length === 0) return;
      last = r;
      paint(r);
    };
    const finish = (commit) => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", cancel);
      document.removeEventListener("keydown", esc, true);
      handle.classList.remove("dragging");
      readout.hidden = true;
      const changed = last && last.edits.some((ed) => ed.start !== startCues[ed.index].start || ed.end !== startCues[ed.index].end);
      if (commit && changed) onEdit(last.edits, expectActions());
      else if (last) update({ duration, cues: startCues.map((c, i) => ({ ...cues[i], ...c })) }, lastTimeline); // put the blocks back
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const esc = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); finish(false); } };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", cancel);
    document.addEventListener("keydown", esc, true);
  }

  /** Moves the playhead and highlights the cue on screen (null for a gap). */
  function setTime(t, activeCue) {
    playhead.style.left = `${Math.max(0, Math.min(1, t / duration)) * 100}%`;
    const idx = activeCue ? cues.indexOf(activeCue) : -1;
    if (idx !== activeIndex) {
      blockEls[activeIndex]?.removeAttribute("aria-current");
      blockEls[activeIndex]?.classList.remove("active");
      activeIndex = idx;
      blockEls[idx]?.setAttribute("aria-current", "true");
      blockEls[idx]?.classList.add("active");
    }
  }

  /** Pulses the playhead so the person can see where it is (used when Add cue is refused). */
  const flashPlayhead = createClassFlash(playhead, "flash");

  return { update, setTime, flashPlayhead };
}
