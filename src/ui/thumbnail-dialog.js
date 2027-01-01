// "Thumbnail": a 1280x720 PNG made from any moment of the video, picked with the
// slider here, with the title, small line, layout, font and sizes editable.

import { btn, h, makeDialog } from "./dom.js";
import { CAPTION_FONTS, fontOf, loadFont } from "../studio/fonts.js";
import { THUMB, THUMB_FONT, THUMB_LAYOUTS, THUMB_SIZE, drawThumbnail, planThumbnail, thumbName, thumbWeights } from "../studio/thumbnail.js";

const KEY = "prestige-studio/thumbnail";
const FRAME_SEC = 1 / 30;

/**
 * @param {object} o
 * @param {() => ({ title: string, accent: string, brand: boolean, time: number, duration: number })} o.info
 * @param {(time: number, framing: object) => CanvasImageSource|null} o.capture
 * @param {(msg: string, isError?: boolean) => void} o.setStatus
 * @param {() => boolean} o.isBusy  true while an export is running
 * @param {Storage|null} [o.storage]
 */
export function createThumbnailDialog({ info, capture, setStatus, isBusy, storage = null }) {
  let shot = null;
  let still = null; // { frame, key } for the moment and framing last drawn
  const saved = () => { try { return JSON.parse(storage?.getItem(KEY)) || {}; } catch { return {}; } };
  const remember = (patch) => { try { storage?.setItem(KEY, JSON.stringify({ ...saved(), ...patch })); } catch { /* private window */ } };

  const canvas = h("canvas", { class: "thumb-canvas", width: String(THUMB.width), height: String(THUMB.height), role: "button", tabindex: "0", "aria-label": "Thumbnail preview, tap for full screen" });
  const scrub = h("input", { type: "range", class: "cy-range", min: "0", step: "any", "aria-label": "Moment of the video, seconds" });
  const timeOut = h("output", { class: "setting-value" });
  const step = (frames) => () => { scrub.value = String(Number(scrub.value) + frames * FRAME_SEC); request(); };
  const title = h("input", { type: "text", class: "name-input", maxlength: "80", "aria-label": "Thumbnail title" });
  const line = h("input", { type: "text", class: "name-input", maxlength: "40", "aria-label": "Small line under the title" });
  const select = (label, options) => {
    const el = h("select", { class: "name-input", "aria-label": label });
    el.append(...options.map((o) => h("option", { value: o.id, text: o.label })));
    return el;
  };
  const layoutSel = select("Thumbnail layout", THUMB_LAYOUTS);
  const fontSel = select("Thumbnail font", CAPTION_FONTS);
  const slider = (label) => h("input", { type: "range", class: "cy-range", min: String(THUMB_SIZE.min), max: String(THUMB_SIZE.max), step: "5", "aria-label": label });
  const size = slider("Thumbnail title size, percent");
  const lineSize = slider("Thumbnail small line size, percent");
  const sizeOut = h("output", { class: "setting-value" });
  const lineSizeOut = h("output", { class: "setting-value" });
  const fitNote = h("p", { class: "dialog-note" });

  const options = () => ({
    accent: shot.accent, title: title.value, line: line.value, font: fontSel.value, layout: layoutSel.value,
    scale: Number(size.value) / 100, lineScale: Number(lineSize.value) / 100,
  });

  async function paint() {
    if (!shot) return;
    await loadFont(fontSel.value, `${title.value} ${line.value}`.toUpperCase(), thumbWeights(fontSel.value));
    const ctx = canvas.getContext("2d");
    const time = Number(scrub.value);
    timeOut.textContent = `${time.toFixed(2)}s`;
    sizeOut.textContent = `${size.value}%`;
    lineSizeOut.textContent = `${lineSize.value}%`;
    ctx.save();
    const plan = planThumbnail(ctx, options());
    ctx.restore();
    fitNote.textContent = plan.capped
      ? `This title is as big as it gets here.${layoutSel.value === "side" ? " Stacked gives long words more room." : ""}`
      : "";
    fitNote.hidden = !plan.capped;
    const key = JSON.stringify([time, plan.framing]);
    if (still?.key !== key) still = { key, frame: capture(time, plan.framing) };
    drawThumbnail(ctx, { ...options(), frame: still.frame });
  }

  // A dragged slider asks far more often than a frame can be drawn.
  let queued = false;
  function request() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
  }

  scrub.addEventListener("input", request);
  title.addEventListener("input", request);
  line.addEventListener("input", () => { remember({ line: line.value }); request(); });
  for (const [el, name, read] of [[layoutSel, "layout"], [fontSel, "font"], [size, "size", Number], [lineSize, "lineSize", Number]]) {
    el.addEventListener("input", () => { remember({ [name]: read ? read(el.value) : el.value }); request(); });
  }

  // The preview at the size of the screen, turned sideways on an upright phone.
  const big = h("img", { alt: "Thumbnail, full screen" });
  const full = h("dialog", { class: "thumb-full", onclick: () => full.close() }, big);
  const enlarge = () => {
    big.src = canvas.toDataURL("image/png");
    if (!full.isConnected) document.body.append(full);
    full.showModal();
  };
  canvas.addEventListener("click", enlarge);
  canvas.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enlarge(); } });

  function save() {
    canvas.toBlob((blob) => {
      if (!blob) return setStatus("The thumbnail could not be saved.", true);
      const url = URL.createObjectURL(blob);
      const a = h("a", { href: url, download: thumbName(title.value) });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setStatus("Thumbnail saved (1280×720 PNG).");
    }, "image/png");
  }

  const field = (label, ...els) => h("label", { class: "thumb-field" }, h("span", { text: label }), ...els);
  let dlg = null;

  const sized = (label, el, out) => field(label, h("div", { class: "cy-row" }, el, out));

  function open() {
    if (isBusy()) return;
    shot = info();
    still = null;
    dlg ??= makeDialog(
      "Thumbnail",
      canvas,
      h("p", { class: "dialog-note", text: "Tap the picture to see it full screen." }),
      h("div", { class: "thumb-field" }, h("span", { text: "Moment" }), h("div", { class: "cy-row" },
        btn("‹", step(-1), "secondary small"), scrub, btn("›", step(1), "secondary small"), timeOut)),
      field("Layout", layoutSel),
      field("Title", title),
      sized("Title size", size, sizeOut),
      fitNote,
      field("Small line (leave empty for none)", line),
      sized("Small line size", lineSize, lineSizeOut),
      field("Font", fontSel),
      btn("Download PNG", save, "accent"),
    );
    const s = saved();
    scrub.max = String(shot.duration);
    scrub.value = String(shot.time);
    title.value = shot.title;
    line.value = typeof s.line === "string" ? s.line : shot.brand ? "Prestige" : "";
    fontSel.value = fontOf(s.font ?? THUMB_FONT).id;
    layoutSel.value = THUMB_LAYOUTS.some((l) => l.id === s.layout) ? s.layout : "side";
    size.value = String(s.size ?? THUMB_SIZE.default);
    lineSize.value = String(s.lineSize ?? THUMB_SIZE.default);
    dlg.showModal();
    paint();
  }

  return { open, els: { canvas, scrub, title, line, layoutSel, fontSel, size, lineSize } };
}
