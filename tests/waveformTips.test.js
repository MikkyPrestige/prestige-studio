import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { SOLID_LIT } from "../src/studio/stage-constants.js";

// The WAVEFORM_PULSE bar tips used the full-glow material (2.4x the accent), brighter than
// every other rig. They now sit at the same lit level as the other solid shapes.

function mount(accent) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color(accent));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: "WAVEFORM_PULSE", start: 0, end: 4, params: {} }, 0.5, 2, camera, null);
  return rig;
}

describe("WAVEFORM_PULSE bar tips", () => {
  it("do not use the full glow material", () => {
    const rig = mount("#FF2975");
    expect(rig.waveBars.length).toBe(13);
    for (const { tip } of rig.waveBars) expect(tip.material).not.toBe(rig.glowMat);
  });
  it("share one tinted material at the solid lit level, dimmer than the full glow, for gold, pink and cyan", () => {
    for (const accent of ["#FF2975", "#D4AF37", "#3DD6F5"]) {
      const rig = mount(accent);
      const mats = new Set(rig.waveBars.map((b) => b.tip.material));
      expect(mats.size, accent).toBe(1);
      const tip = [...mats][0];
      expect(tip, accent).toBe(rig.tintMat(SOLID_LIT));
      const level = (c) => c.r + c.g + c.b;
      expect(level(tip.color), accent).toBeLessThan(level(rig.glowMat.color));
    }
  });
  it("follow a new accent colour", () => {
    const rig = mount("#FF2975");
    rig.setAccentColor(new THREE.Color("#00FFAA"));
    const c = rig.waveBars[0].tip.material.color;
    expect(c.g).toBeGreaterThan(c.r);
  });
});
