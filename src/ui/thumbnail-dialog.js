// "Thumbnail": a 1280x720 PNG made from the moment the preview is paused on,
// with the title, a small line, the font and the size editable before saving.

import { btn, h, makeDialog } from "./dom.js";
import { CAPTION_FONTS, CAPTION_SIZE, captionScale, fontOf, loadFont } from "../studio/fonts.js";
import { THUMB, THUMB_FONT, drawThumbnail, thumbName, thumbWeights } from "../studio/thumbnail.js";

const KEY = "prestige-studio/thumbnail";

/**
 * @param {object} o
 * @param {() => ({ frame: CanvasImageSource, title: string, accent: string, brand: boolean } | null)} o.capture
 * @param {(msg: string, isError?: boolean) => void} o.setStatus
 * @param {() => boolean} o.isBusy  true while an export is running
 * @param {Storage|null} [o.storage]
 */
export function createThumbnailDialog({ capture, setStatus, isBusy, storage = null }) {
  let shot = null;
  const saved = () => { try { return JSON.parse(storage?.getItem(KEY)) || {}; } catch { return {}; } };
  const remember = (patch) => { try { storage?.setItem(KEY, JSON.stringify({ ...saved(), ...patch })); } catch { /* private window */ } };

  const canvas = h("canvas", { class: "thumb-canvas", width: String(THUMB.width), height: String(THUMB.height), "aria-label": "Thumbnail preview" });
  const title = h("input", { type: "text", class: "name-input", maxlength: "80", "aria-label": "Thumbnail title" });
  const line = h("input", { type: "text", class: "name-input", maxlength: "40", "aria-label": "Small line under the title" });
  const fontSel = h("select", { class: "name-input", "aria-label": "Thumbnail font" });
  fontSel.append(...CAPTION_FONTS.map((f) => h("option", { value: f.id, text: f.label })));
  const size = h("input", { type: "range", class: "cy-range", min: String(CAPTION_SIZE.min), max: String(CAPTION_SIZE.max), step: "5", "aria-label": "Thumbnail title size, percent" });
  const sizeOut = h("output", { class: "setting-value" });

  async function paint() {
    if (!shot) return;
    await loadFont(fontSel.value, `${title.value} ${line.value}`.toUpperCase(), thumbWeights(fontSel.value));
    sizeOut.textContent = `${size.value}%`;
    drawThumbnail(canvas.getContext("2d"), {
      frame: shot.frame, accent: shot.accent, title: title.value, line: line.value,
      font: fontSel.value, scale: captionScale(Number(size.value)),
    });
  }
  title.addEventListener("input", paint);
  line.addEventListener("input", () => { remember({ line: line.value }); paint(); });
  fontSel.addEventListener("change", () => { remember({ font: fontSel.value }); paint(); });
  size.addEventListener("input", () => { remember({ size: Number(size.value) }); paint(); });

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

  function open() {
    if (isBusy()) return;
    shot = capture();
    if (!shot) return setStatus("The preview is not ready for a thumbnail yet.", true);
    dlg ??= makeDialog(
      "Thumbnail",
      canvas,
      field("Title", title),
      field("Small line (leave empty for none)", line),
      field("Font", fontSel),
      field("Title size", h("div", { class: "cy-row" }, size, sizeOut)),
      h("p", { class: "dialog-note", text: "The picture is the moment the preview is paused on. To change it, close this, move the playhead and open it again." }),
      btn("Download PNG", save, "accent"),
    );
    const s = saved();
    title.value = shot.title;
    line.value = typeof s.line === "string" ? s.line : shot.brand ? "Prestige" : "";
    fontSel.value = fontOf(s.font ?? THUMB_FONT).id;
    size.value = String(s.size ?? CAPTION_SIZE.default);
    dlg.showModal();
    paint();
  }

  return { open, els: { canvas, title, line, fontSel, size } };
}
