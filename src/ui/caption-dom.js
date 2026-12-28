// Puts a caption layer into a preview caption element. A layer that carries
// `active` (the word being spoken) is built from one span per word, and only
// the "active" class moves from frame to frame. Text is set with textContent.

import { captionUnits, fitLyricScale } from "../studio/captions.js";
import { fontOf } from "../studio/fonts.js";

export function paintCaption(el, layer) {
  const highlighted = typeof layer.active === "number";
  const key = highlighted ? `w:${layer.text}` : `t:${layer.text}`;
  if (el.dataset.paint !== key) {
    el.dataset.paint = key;
    if (!highlighted) {
      el.textContent = layer.text;
    } else {
      // Lines are split on "\n" and words the way the export counts them
      // (on spaces, and one per character in Chinese and Japanese).
      const nodes = [];
      let index = 0;
      layer.text.split("\n").forEach((line, li) => {
        if (li > 0) nodes.push(document.createTextNode("\n"));
        captionUnits(line).forEach((unit, wi) => {
          if (wi > 0 && !unit.tight) nodes.push(document.createTextNode(" "));
          const span = document.createElement("span");
          span.className = "cap-word";
          span.textContent = unit.text;
          span.dataset.i = String(index++);
          nodes.push(span);
        });
      });
      el.replaceChildren(...nodes);
    }
  }
  if (highlighted) {
    // "unsung" (a word still to come) is only dimmed by the lyric style's CSS.
    for (const span of el.children) {
      const i = Number(span.dataset.i);
      span.classList.toggle("active", i === layer.active);
      span.classList.toggle("unsung", i > layer.active);
    }
  }
}

/**
 * The sheet's font and size on a preview caption box, with a long lyric shrunk
 * the way the export does it. `el` is the text inside `box`. The fit is worked
 * out once per text, font, size and shape.
 */
export function fitCaption(box, el, text, { font = null, scale = 1 } = {}) {
  const lyric = box.classList.contains("lyric");
  const face = fontOf(font);
  box.style.fontFamily = face.face ? face.family : "";
  box.style.fontWeight = face.face ? String(lyric ? face.lyric : face.box) : "";
  const view = box.ownerDocument?.defaultView;
  const ready = face.face ? box.ownerDocument?.fonts?.check?.(`${lyric ? face.lyric : face.box} 40px "${face.face}"`) !== false : true;
  const key = lyric || scale !== 1
    ? `${box.closest?.("[data-format]")?.dataset.format ?? ""}|${el.clientWidth > 0}|${face.id}|${ready}|${lyric}|${scale}|${text}`
    : "";
  if (box.dataset.fit === key) return;
  box.dataset.fit = key;
  box.style.fontSize = "";
  if (!key) return;
  const base = parseFloat(view.getComputedStyle(box).fontSize);
  if (!base) return;
  const fit = !lyric ? 1 : fitLyricScale(text, (k) => {
    box.style.fontSize = `${base * k}px`;
    return Math.round(el.offsetHeight / parseFloat(view.getComputedStyle(box).lineHeight));
  });
  box.style.fontSize = fit * scale === 1 ? "" : `${base * fit * scale}px`;
}
