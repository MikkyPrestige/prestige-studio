import * as THREE from "three";

// Text badges for the LUKSO rigs: a canvas texture on a plane that can be
// redrawn when the label or accent colour changes.
const PRIMARY_PX = 44; // was 34
const SECONDARY_PX = 42; // was 29: the small labels were hard to read
const SECONDARY_SCALE = 1.8; // was 1.55: with the bigger text, the small labels read on a phone
const MIN_PX = 24;
const TEXT_MAX_WIDTH = 520; // the box is 612 wide; the dot sits at the left

/**
 * The canvas font for a badge label: big enough to read on a phone, shrinking a step at a time
 * until a long label fits the box. `measure(font, text)` returns the text width in canvas pixels.
 */
const FACE = "Inter, system-ui, -apple-system, sans-serif";
const WRAP_BELOW_PX = 33; // a one-line label that would shrink to 32 px or less is wrapped instead
const WRAP_PX = 36; // two short lines at this size beat one long line at 32 or less
const WRAP_LINE_HEIGHT = 42;
const weightOf = (variant) => (variant === "primary" ? 700 : 600);

export function badgeFont(text, variant, measure) {
  const weight = weightOf(variant);
  let px = variant === "primary" ? PRIMARY_PX : SECONDARY_PX;
  for (; px > MIN_PX; px -= 2) {
    const width = measure(`${weight} ${px}px ${FACE}`, text);
    if (typeof width !== "number" || width <= TEXT_MAX_WIDTH) break;
  }
  return `${weight} ${px}px ${FACE}`;
}

/**
 * How a label is drawn: `{ font, lines, lineHeight }`. Most labels are one line at the size
 * `badgeFont` finds. A label that would end up at 32 px or smaller keeps all its words and goes
 * on two lines at 36 px instead, split at the space that makes the longer line shortest, as long
 * as both lines fit the box. Otherwise it stays on one line.
 */
export function badgeLayout(text, variant, measure) {
  const font = badgeFont(text, variant, measure);
  const single = { font, lines: [text], lineHeight: 0 };
  const px = Number(/(\d+)px/.exec(font)[1]);
  if (px >= WRAP_BELOW_PX) return single;
  const words = text.split(" ");
  const wrapFont = `${weightOf(variant)} ${WRAP_PX}px ${FACE}`;
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(" ");
    const b = words.slice(k).join(" ");
    const wa = measure(wrapFont, a);
    const wb = measure(wrapFont, b);
    if (typeof wa !== "number" || typeof wb !== "number") continue;
    const widest = Math.max(wa, wb);
    if (widest <= TEXT_MAX_WIDTH && (!best || widest < best.widest)) best = { lines: [a, b], widest };
  }
  return best ? { font: wrapFont, lines: best.lines, lineHeight: WRAP_LINE_HEIGHT } : single;
}

export function createBadge(text, accentHex = "#FF2975", variant = "primary") {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 136;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    toneMapped: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.userData.badge = true; // the stage enlarges these in wide sheets
  const scale = variant === "primary" ? 2.1 : SECONDARY_SCALE;
  sprite.scale.set(scale, scale * (136 / 640), 1);

  const badge = {
    sprite,
    text: String(text || "").toUpperCase(),
    accentHex,
    variant,
    redraw(nextText = badge.text, nextAccent = badge.accentHex) {
      badge.text = String(nextText || "").toUpperCase();
      badge.accentHex = nextAccent;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const pad = 14;
      const w = canvas.width - pad * 2;
      const h = canvas.height - pad * 2;
      const r = 20;

      ctx.beginPath();
      ctx.roundRect(pad, pad, w, h, r);
      ctx.fillStyle = "#090A0F";
      ctx.fill();

      ctx.lineWidth = badge.variant === "primary" ? 3.5 : 2.5;
      ctx.strokeStyle = badge.variant === "muted" ? "#4b5563" : badge.accentHex;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(46, canvas.height / 2, 8, 0, Math.PI * 2);
      ctx.fillStyle = badge.variant === "muted" ? "#6b7280" : badge.accentHex;
      ctx.fill();

      const layout = badgeLayout(badge.text, badge.variant, (f, str) => { ctx.font = f; return ctx.measureText(str).width; });
      ctx.font = layout.font;
      ctx.fillStyle = badge.variant === "muted" ? "#9CA3AF" : "#E6E2D8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      layout.lines.forEach((line, i) => {
        const y = canvas.height / 2 + 1 + (i - (layout.lines.length - 1) / 2) * layout.lineHeight;
        ctx.fillText(line, canvas.width / 2 + 10, y);
      });

      texture.needsUpdate = true;
    },
  };

  badge.redraw();
  return badge;
}

// Appended to the generated docs for every rig that draws badges. `label`
// replaces the primary badge and `labels[i]` replaces the i-th secondary badge,
// in the order listed in each rig's row.
export const BADGE_NOTE = "label, labels";
