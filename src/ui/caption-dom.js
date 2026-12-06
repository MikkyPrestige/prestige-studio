// Puts a caption layer into a preview caption element. A layer that carries
// `active` (the word being spoken) is built from one span per word, and only
// the "active" class moves from frame to frame. Text is set with textContent.

export function paintCaption(el, layer) {
  const highlighted = typeof layer.active === "number";
  const key = highlighted ? `w:${layer.text}` : `t:${layer.text}`;
  if (el.dataset.paint !== key) {
    el.dataset.paint = key;
    if (!highlighted) {
      el.textContent = layer.text;
    } else {
      // Lines are split on "\n" and words on spaces, the way the export counts them.
      const nodes = [];
      let index = 0;
      layer.text.split("\n").forEach((line, li) => {
        if (li > 0) nodes.push(document.createTextNode("\n"));
        line.split(" ").filter(Boolean).forEach((word, wi) => {
          if (wi > 0) nodes.push(document.createTextNode(" "));
          const span = document.createElement("span");
          span.className = "cap-word";
          span.textContent = word;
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
