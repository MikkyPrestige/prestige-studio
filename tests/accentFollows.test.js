import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";

// A rig is built once, with whatever accent the stage had, and the sheet's
// accent arrives afterwards. Everything the accent colours must follow it.
describe("setAccentColor reaches every material that was built from the accent", () => {
  const rig = new ActionRig(new THREE.Scene(), new THREE.Color("#FF2975"));
  const cyan = new THREE.Color("#3DD6F5");
  rig.setAccentColor(cyan);

  it("node network nodes", () => {
    expect(rig.nodeItems.length).toBeGreaterThan(0);
    for (const { mat } of rig.nodeItems) expect(mat.emissive.getHexString()).toBe(cyan.getHexString());
  });
  it("signal pulses, matrix cells and permission rows", () => {
    expect(rig.signalPulseMat.color.r).toBeCloseTo(cyan.r * 3, 5);
    expect(rig.matrixCellMat.emissive.getHexString()).toBe(cyan.getHexString());
    expect(rig.permActiveMat.emissive.getHexString()).toBe(cyan.getHexString());
  });
});
