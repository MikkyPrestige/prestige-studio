import { describe, expect, it } from "vitest";
import { createWideLayout, previewZoom } from "../src/ui/wide-screen.js";

function setup({ matches = true, mode = "simple", format = "9:16", innerHeight = 600 } = {}) {
  const column = () => ({ appendChild(el) { el.parentElement = this; } });
  const stageColumn = column();
  const editorColumn = column();
  const panel = { parentElement: stageColumn };
  const attrs = new Set();
  const app = { dataset: { mode }, toggleAttribute: (n, on) => (on ? attrs.add(n) : attrs.delete(n)) };
  const frame = { dataset: { format }, style: {}, offsetHeight: 640 };
  const media = { matches };
  const win = { innerHeight, matchMedia: () => media, addEventListener() {} };
  const layout = createWideLayout({ app, panel, stageColumn, editorColumn, frame, win });
  layout.apply();
  return { layout, panel, stageColumn, editorColumn, attrs, frame, media, app };
}

describe("laptop layout", () => {
  it("moves the panels beside the preview and fits the preview to the window", () => {
    const s = setup();
    expect(s.panel.parentElement).toBe(s.editorColumn);
    expect(s.attrs.has("data-side-panel")).toBe(true);
    expect(s.frame.style.zoom).toBe("0.703");
  });
  it("leaves phones and the Code view as they were, and moves back", () => {
    for (const o of [{ matches: false }, { mode: "code" }]) {
      const s = setup(o);
      expect(s.panel.parentElement).toBe(s.stageColumn);
      expect(s.frame.style.zoom).toBe("");
    }
    const s = setup();
    s.app.dataset.mode = "code";
    s.layout.apply();
    expect(s.panel.parentElement).toBe(s.stageColumn);
    expect(s.attrs.size).toBe(0);
    expect(s.frame.style.zoom).toBe("");
  });
  it("does not shrink a wide preview or a preview that already fits", () => {
    expect(setup({ format: "16:9" }).frame.style.zoom).toBe("");
    expect(setup({ innerHeight: 900 }).frame.style.zoom).toBe("");
  });
  it("never shrinks past 60%", () => {
    expect(previewZoom(200, 640)).toBe(0.6);
  });
});
