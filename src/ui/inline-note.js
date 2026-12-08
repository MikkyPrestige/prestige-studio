// Two small helpers for feedback that sits next to the control that caused it.
// Both take the element and timers as arguments so they run the same under
// Node tests as in the page.

/**
 * A message line under a control. Shows text, hides itself after `ms`, and a
 * new message replaces the old one and restarts the timer.
 * @param {{ textContent: string, hidden: boolean }} el
 * @param {{ ms?: number, setTimer?: Function, clearTimer?: Function }} [o]
 */
export function createInlineNote(el, { ms = 8000, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let timer = null;
  const stop = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
  };
  function clear() {
    stop();
    el.textContent = "";
    el.hidden = true;
  }
  function show(message) {
    stop();
    el.textContent = message;
    el.hidden = false;
    timer = setTimer(clear, ms);
  }
  return { show, clear };
}

/**
 * Plays a CSS animation class from the start, even if it is already running:
 * remove it, force a reflow so the browser forgets the old run, add it again.
 * The class is taken off after `ms` (animationend does not fire when reduced
 * motion turns the animation off, so a timer is the one thing that always runs).
 * @param {{ classList: { add: Function, remove: Function }, offsetWidth?: number }} el
 * @param {string} cls
 * @param {{ ms?: number, setTimer?: Function, clearTimer?: Function }} [o]
 * @returns {() => void} call it to play
 */
export function createClassFlash(el, cls, { ms = 1300, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let timer = null;
  return function flash() {
    if (timer !== null) clearTimer(timer);
    el.classList.remove(cls);
    void el.offsetWidth; // reflow: restarts the animation
    el.classList.add(cls);
    timer = setTimer(() => {
      el.classList.remove(cls);
      timer = null;
    }, ms);
  };
}
