// Laptop layout. In the Simple view on a wide window the Sheet and Cue panels
// move into the right-hand column (which would otherwise be a tall empty box),
// the preview column stays in view while the page scrolls, and a tall preview
// shrinks to fit the window. Narrow screens and the Code view are unchanged.

export const WIDE_SCREEN = "(min-width: 821px)"; // the other side of the one-column breakpoint in style.css
const UNDER_PREVIEW = 150; // px kept for the play controls under a fitted preview
const SMALLEST = 0.6;

/** How much to shrink a preview `height` px tall so it and its controls fit the window. */
export const previewZoom = (windowHeight, height) =>
  Math.max(SMALLEST, Math.min(1, (windowHeight - UNDER_PREVIEW) / height));

export function createWideLayout({ app, panel, stageColumn, editorColumn, frame, win = window }) {
  const media = win.matchMedia?.(WIDE_SCREEN);
  function apply() {
    const side = !!media?.matches && app.dataset.mode === "simple";
    const home = side ? editorColumn : stageColumn;
    if (panel.parentElement !== home) home.appendChild(panel);
    app.toggleAttribute("data-side-panel", side);
    frame.style.zoom = "";
    // the wide preview is short enough already
    if (side && frame.dataset.format !== "16:9" && frame.offsetHeight) {
      const k = previewZoom(win.innerHeight, frame.offsetHeight);
      if (k < 1) frame.style.zoom = String(Math.round(k * 1000) / 1000);
    }
  }
  media?.addEventListener?.("change", apply);
  win.addEventListener("resize", apply);
  return { apply };
}
