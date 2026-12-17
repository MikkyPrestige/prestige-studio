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
export function badgeFont(text, variant, measure) {
  const weight = variant === "primary" ? 700 : 600;
  const face = "Inter, system-ui, -apple-system, sans-serif";
  let px = variant === "primary" ? PRIMARY_PX : SECONDARY_PX;
  for (; px > MIN_PX; px -= 2) {
    const width = measure(`${weight} ${px}px ${face}`, text);
    if (typeof width !== "number" || width <= TEXT_MAX_WIDTH) break;
  }
  return `${weight} ${px}px ${face}`;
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

      ctx.font = badgeFont(badge.text, badge.variant, (f, str) => { ctx.font = f; return ctx.measureText(str).width; });
      ctx.fillStyle = badge.variant === "muted" ? "#9CA3AF" : "#E6E2D8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge.text, canvas.width / 2 + 10, canvas.height / 2 + 1);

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
