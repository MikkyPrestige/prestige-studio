// Puts a caption layer into a preview caption element. A layer that carries
// `active` (the word being spoken) is built from one span per word, and only
// the "active" class moves from frame to frame. Text is set with textContent.

import { captionUnits, fitLyricScale } from "../studio/captions.js";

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
 * Shrinks a long lyric in the preview the way the export does. `el` is the text
 * inside the caption box `box`; the size is worked out once per text and shape.
 */
export function fitCaption(box, el, text) {
  const key = box.classList.contains("lyric") ? `${box.closest("[data-format]")?.dataset.format ?? ""}|${el.clientWidth > 0}|${text}` : "";
  if (box.dataset.fit === key) return;
  box.dataset.fit = key;
  box.style.fontSize = "";
  if (!key) return;
  const view = box.ownerDocument.defaultView;
  const base = parseFloat(view.getComputedStyle(box).fontSize);
  if (!base) return;
  const scale = fitLyricScale(text, (k) => {
    box.style.fontSize = `${base * k}px`;
    return Math.round(el.offsetHeight / parseFloat(view.getComputedStyle(box).lineHeight));
  });
  box.style.fontSize = scale === 1 ? "" : `${base * scale}px`;
}
