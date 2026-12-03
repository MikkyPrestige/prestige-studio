import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { ActionRig } from "../src/studio/actions.js";
import { OUTPUT_WIDTH, OUTPUT_HEIGHT } from "../src/studio/stage-constants.js";

// Plain WebGL lines are one pixel wide, which disappears on the 1080x1920 frame
// shown small. These rigs are mostly outline, so they draw thick edges.

const THIN_RIGS = ["PRISM_SPLIT", "MONOLITH_RISE", "CARTOGRAPHY_TRACE", "SOCIAL_GRAPH_LINK", "CHAMBER_SCAN", "CROWN_HALO", "PORTAL_TUNNEL"];

function mount(id, params = {}) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 4, params }, 0.5, 2, camera, null);
  return { scene, rig };
}

function lines(scene) {
  const thin = [];
  const fat = [];
  scene.traverse((o) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return; // only what is on screen
    if (o instanceof LineSegments2) fat.push(o);
    else if (o.isLine || o.isLineSegments) thin.push(o);
  });
  return { thin, fat };
}

describe("thick edges", () => {
  it("fatEdges draws the edges of a geometry as thick lines in the shared material", () => {
    const { rig } = mount("PRISM_SPLIT");
    const l = rig.fatEdges(new THREE.BoxGeometry(1, 1, 1));
    expect(l).toBeInstanceOf(LineSegments2);
    expect(l.material).toBe(rig.fatWireMat);
    expect(l.geometry.attributes.instanceStart.count).toBe(12); // a box has 12 edges
  });

  it("the material is several pixels wide and sized to the output frame", () => {
    const { rig } = mount("PRISM_SPLIT");
    expect(rig.fatWireMat.linewidth).toBeGreaterThanOrEqual(3);
    expect(rig.fatWireMat.resolution.x).toBe(OUTPUT_WIDTH);
    expect(rig.fatWireMat.resolution.y).toBe(OUTPUT_HEIGHT);
  });

  it("follows the accent colour", () => {
    const { rig } = mount("PRISM_SPLIT");
    rig.setAccentColor(new THREE.Color("#00FFAA"));
    expect(rig.fatWireMat.color.g).toBeGreaterThan(rig.fatWireMat.color.r);
    expect(rig.fatWireMat.color.getHex()).toBe(rig.wireMat.color.getHex());
  });

  it.each(THIN_RIGS)("%s has thick edges and no one-pixel outlines", (id) => {
    const { scene } = mount(id);
    const { thin, fat } = lines(scene);
    expect(fat.length, id).toBeGreaterThan(0);
    // GridHelper-style or LineSegments edges would be hairlines again
    expect(thin.map((o) => o.type), id).toEqual([]);
  });

  it("MONOLITH_RISE keeps thick edges after the shape changes", () => {
    for (const shape of ["slab", "pyramid", "obelisk"]) {
      const { scene } = mount("MONOLITH_RISE", { shape });
      const { thin, fat } = lines(scene);
      expect(thin.length, shape).toBe(0);
      expect(fat.length, shape).toBeGreaterThan(0);
      for (const f of fat) expect(f.geometry.attributes.instanceStart.count, shape).toBeGreaterThan(0);
    }
  });

  it("PRISM_SPLIT stays inside the frame sideways while it turns", () => {
    const { rig } = mount("PRISM_SPLIT");
    const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
    camera.position.set(0, 1.0, 8.8);
    camera.lookAt(0, 0, 0);
    const half = Math.tan(THREE.MathUtils.degToRad(21)) * (9 / 16) * 8.8 * 0.97;
    for (let t = 3; t < 9; t += 0.1) {
      rig.applyCue({ action: "PRISM_SPLIT", start: 0, end: 6, params: {} }, 1, t, camera, null);
      rig.root.updateMatrixWorld(true);
      for (const p of rig.prismPieces) {
        const box = new THREE.Box3().setFromObject(p.mesh);
        expect(Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), `t=${t.toFixed(1)}`).toBeLessThan(half);
      }
    }
  });
});
