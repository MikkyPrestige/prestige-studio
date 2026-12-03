import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { OUTPUT_WIDTH, OUTPUT_HEIGHT } from "../stage-constants.js";
import { createBadge } from "./badge.js";
import { poseFor } from "./camera.js";
import { PARAM_LIMITS, clampParam, clampRange } from "./limits.js";
import { ACTION_REGISTRY } from "./registry.js";
import { PARTS } from "./modules.js";

/**
 * The shared stage for every rig: one scene root, the shared materials, the
 * text badges, and applyCue(). The meshes themselves are built by each rig
 * module's `parts` (src/studio/rigs/motion, src/studio/rigs/lukso) and driven
 * by that module's registry `entries`; modules.js lists them in order.
 */
const FAT_LINE_PX = 4; // thickness of fat edges, in pixels of the 1080-wide frame

export class ActionRig {
  constructor(scene, accentColor) {
    this.scene = scene;
    this.accentColor = accentColor;
    this.accentHex = `#${accentColor.getHexString()}`;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x161822,
      metalness: 0.85,
      roughness: 0.24,
    });

    this.glowMat = new THREE.MeshBasicMaterial({
      color: this.accentColor.clone().multiplyScalar(2.4),
    });

    this.wireMat = new THREE.LineBasicMaterial({
      color: this.accentColor.clone().multiplyScalar(1.8),
      transparent: true,
      opacity: 0.85,
    });

    // WebGL draws plain lines one pixel wide. On the 1080x1920 frame, shown
    // small on a phone, that is a hairline. Rigs whose shapes are mostly
    // outline use fatEdges(), which draws the same edges a few pixels thick.
    this.fatWireMat = new LineMaterial({
      color: this.accentColor.clone().multiplyScalar(1.8),
      linewidth: FAT_LINE_PX,
      transparent: true,
      opacity: 0.95,
    });
    this.fatWireMat.resolution.set(OUTPUT_WIDTH, OUTPUT_HEIGHT);

    this.mutedWireMat = new THREE.LineBasicMaterial({
      color: 0x6b7280,
      transparent: true,
      opacity: 0.65,
    });

    this.badges = [];

    this.monoliths = [];

    // One group per part, created up front and added to the root in order after
    // everything is built (the monoliths add their own groups while building).
    for (const part of PARTS) if (part.group) this[part.group] = new THREE.Group();
    for (const part of PARTS) part.build(this);
    for (const part of PARTS) if (part.group) this.root.add(this[part.group]);

  }

  /** The edges of `geometry` as thick lines in the accent colour. */
  fatEdges(geometry) {
    const lines = new LineSegments2(
      new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geometry)),
      this.fatWireMat,
    );
    lines.frustumCulled = false;
    return lines;
  }

  _registerBadge(text, variant = "primary") {
    const b = createBadge(text, this.accentHex, variant);
    this.badges.push(b);
    return b;
  }

  setAccentColor(color) {
    this.accentColor.copy(color);
    this.accentHex = `#${color.getHexString()}`;
    this.glowMat.color.copy(this.accentColor).multiplyScalar(2.4);
    this.wireMat.color.copy(this.accentColor).multiplyScalar(1.8);
    this.fatWireMat.color.copy(this.accentColor).multiplyScalar(1.8);
    if (this.signalPulseMat)
      this.signalPulseMat.color.copy(this.accentColor).multiplyScalar(3.0);
    if (this.scanPlaneMat)
      this.scanPlaneMat.color.copy(this.accentColor).multiplyScalar(2.2);
    if (this.atomCoreMat)
      this.atomCoreMat.color.copy(this.accentColor).multiplyScalar(2.6);
    if (this.matrixCellMat) this.matrixCellMat.emissive.copy(this.accentColor);
    if (this.permActiveMat) this.permActiveMat.emissive.copy(this.accentColor);

    this.badges.forEach((b) => b.redraw(b.text, this.accentHex));
  }

  _applyBadgeOverrides(badges, params = {}) {
    if (!Array.isArray(badges)) return;

    if (
      typeof params.label === "string" &&
      params.label.trim() !== "" &&
      badges[0]
    ) {
      const nextMain = params.label.trim().toUpperCase();
      if (badges[0].badge.text !== nextMain) {
        badges[0].badge.redraw(nextMain, this.accentHex);
      }
    } else if (badges[0] && badges[0].badge.text !== badges[0].defaultText) {
      badges[0].badge.redraw(badges[0].defaultText, this.accentHex);
    }

    const subEntries = badges.slice(1);
    const customList = Array.isArray(params.labels) ? params.labels : [];

    subEntries.forEach((entry, idx) => {
      const rawCustom = customList[idx];
      const hasCustom =
        typeof rawCustom === "string" && rawCustom.trim() !== "";
      const targetText = hasCustom
        ? entry.suffix
          ? `${rawCustom.trim().toUpperCase()}${entry.suffix}`
          : rawCustom.trim().toUpperCase()
        : entry.defaultText;

      if (entry.badge.text !== targetText) {
        entry.badge.redraw(targetText, this.accentHex);
      }
    });
  }

  _hideAll() {
    // Every rig group (including each monolith group) lives directly under root.
    this.root.children.forEach((child) => {
      child.visible = false;
    });
  }

  // Pure function of (cue, u, timeSec). Nothing is carried over from the
  // previous frame, so scrubbing, preview playback and MP4 export all produce
  // identical frames for the same time.
  // `audio` is an optional { energyAt(timeSec) -> 0..1 } loudness envelope.
  //
  // `pose` is the camera { pos: [x,y,z], look: [x,y,z] } for this instant,
  // normally from the camera timeline (which eases between cues). Without it
  // the cue's own camera is used, with no transition.
  applyCue(cue, u, timeSec, camera, audio = null, pose = null) {
    this._hideAll();
    this.root.scale.setScalar(1);

    const entry = cue ? ACTION_REGISTRY[cue.action] : null;
    if (entry) {
      const params = cue.params || {};
      const L = PARAM_LIMITS;
      const speed = clampParam(params.speed, L.speed.default, L.speed.min, L.speed.max);
      const scale = clampParam(params.scale, L.scale.default, L.scale.min, L.scale.max);
      // react = 0 turns audio reactivity off for this cue.
      const react = clampRange(params.react, L.react.default, L.react.min, L.react.max);
      const reactive = audio && react > 0 ? audio : null;
      const energy = reactive ? reactive.energyAt(timeSec) : 0;
      this.root.scale.setScalar(scale * (1 + 0.04 * energy * react));
      entry.update(this, {
        u,
        t: timeSec * speed,
        local: Math.max(0, timeSec - cue.start) * speed,
        time: timeSec,
        energy,
        energyAt: reactive ? (x) => reactive.energyAt(x) : null,
        params,
      });
    }

    const p = pose || poseFor(cue, u, timeSec);
    camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
    camera.lookAt(p.look[0], p.look[1], p.look[2]);
  }
}
