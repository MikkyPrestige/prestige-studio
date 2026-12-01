// The cue strip under the stage: every cue as a block along the clip's time,
// a playhead, and tap/drag to scrub. All text is set with textContent.

import { layoutCues, rulerTicks, timeFromX, transitionSpans } from "../studio/cueLayout.js";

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
 */
export function createCueStrip({ container, onSeek }) {
  const ruler = el("div", "strip-ruler", { "aria-hidden": "true" });
  const track = el("div", "strip-track", { role: "group", "aria-label": "Cue timeline. Tap or drag to move the playhead." });
  const playhead = el("div", "strip-playhead", { "aria-hidden": "true" });
  const note = el("p", "strip-note");
  note.hidden = true;
  container.append(ruler, track, note);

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

  function update(sheet, timeline) {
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
    track.append(playhead);

    note.hidden = hidden.length === 0;
    note.textContent = hidden.length
      ? `${hidden.length === 1 ? `Cue ${hidden[0] + 1} starts` : `Cues ${hidden.map((i) => i + 1).join(", ")} start`} after the clip ends, so ${hidden.length === 1 ? "it" : "they"} will not play.`
      : "";
    activeIndex = -1;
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

  return { update, setTime };
}
