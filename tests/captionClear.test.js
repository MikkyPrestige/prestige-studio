import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig, ACTION_REGISTRY } from "../src/studio/actions.js";
import { HEADER_Y, OUTPUT_HEIGHT } from "../src/studio/stage-constants.js";
import { CAPTION_STYLE, CAPTION_SOFT_MAX_LINES } from "../src/studio/captions.js";

// Labels must not sit under the caption box or the brand strip at the top of
// the 1080x1920 frame. The caption is checked at its tallest normal size
// (three lines) in the default position; the strip is the P badge row.

const IDS = Object.keys(ACTION_REGISTRY);
const FRAME_H = OUTPUT_HEIGHT;
const CLEAR = 8; // px of space to keep around each zone
const S = CAPTION_STYLE;
const captionBoxH = CAPTION_SOFT_MAX_LINES * S.lineHeight + S.padY * 2;
export const CAPTION_ZONE = [S.centerY - captionBoxH / 2 - CLEAR, S.centerY + captionBoxH / 2 + CLEAR];
export const HEADER_ZONE = [HEADER_Y - 34 - CLEAR, HEADER_Y + 30 + CLEAR]; // the strip is drawn at HEADER_Y
const SETTLE = 0.3;
const SETTLE_BY_RIG = { ONCHAIN_REGISTRY: 0.85 };
const PAD_Y = 2 * (14 / 640) * (640 / 136);

function visibleChain(o) {
  for (let n = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}

/** Vertical extent of each visible label in output pixels, over the cue. */
export function labelRows(id, params = {}, samples = 25) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const rows = [];
  for (let i = 0; i < samples; i++) {
    const t = (6 * i) / (samples - 1);
    const u = t / 6;
    if (u < (SETTLE_BY_RIG[id] ?? SETTLE)) continue;
    rig.applyCue({ action: id, start: 0, end: 6, params }, u, t, camera, null);
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    for (const b of rig.badges) {
      const s = b.sprite;
      if (!visibleChain(s) || s.material.opacity < 0.05) continue;
      const p = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      if (p.z >= -0.1) continue;
      const half = -p.z * tanV;
      const centre = (0.5 - p.y / half / 2) * FRAME_H;
      const halfH = (((s.scale.y * (1 - PAD_Y)) / 2) / half) * (FRAME_H / 2);
      rows.push({ t: +t.toFixed(2), label: b.text, top: centre - halfH, bottom: centre + halfH });
    }
  }
  return rows;
}

const hits = (rows, [a, b]) => rows.filter((r) => r.bottom > a && r.top < b);

describe("labels keep clear of the caption and the brand strip", () => {
  it.each(IDS)("%s", (id) => {
    const rows = labelRows(id);
    const cap = hits(rows, CAPTION_ZONE);
    const head = hits(rows, HEADER_ZONE);
    const w = cap[0] || head[0];
    expect(cap.length + head.length, w ? `${id}: "${w.label}" covers ${Math.round(w.top)}-${Math.round(w.bottom)}px at t=${w.t} (${cap.length ? "caption" : "header"})` : "").toBe(0);
  });

  it("the zones are where the exporter draws them", () => {
    expect(CAPTION_ZONE[0]).toBeLessThan(S.centerY);
    expect(CAPTION_ZONE[1]).toBeGreaterThan(S.centerY);
    expect(HEADER_ZONE[0]).toBeGreaterThan(0);
  });
});
