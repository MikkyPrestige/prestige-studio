import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { OUTPUT_WIDTH, OUTPUT_HEIGHT, SOLID_LIT, tintScale } from "../stage-constants.js";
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
export const BODY_LINE_PX = 3; // edges of dark solid bodies (the LUKSO shapes)
export const BAR_LINE_PX = 2; // edges of many small bars (waveform, ripple columns)

export class ActionRig {
  constructor(scene, accentColor) {
    this.scene = scene;
    this.accentColor = accentColor;
    this.wide = false; // set by the stage: rigs with a wide layout read it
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

    // Other widths and the grey "muted" version are made on first use.
    this._fatMats = new Map();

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

  /** The material for thick lines of a width, in the accent colour or the muted grey. */
  fatMaterial(width = FAT_LINE_PX, muted = false) {
    if (width === FAT_LINE_PX && !muted) return this.fatWireMat;
    const key = `${width}${muted ? "m" : ""}`;
    let entry = this._fatMats.get(key);
    if (!entry) {
      const material = new LineMaterial({
        color: muted ? new THREE.Color(0x8b93a1) : this.accentColor.clone().multiplyScalar(1.8),
        linewidth: width,
        transparent: true,
        opacity: muted ? 0.8 : 0.95,
      });
      material.resolution.set(OUTPUT_WIDTH, OUTPUT_HEIGHT);
      entry = { material, muted };
      this._fatMats.set(key, entry);
    }
    return entry.material;
  }

  /** The edges of `geometry` as thick lines in the accent colour (or muted grey). */
  fatEdges(geometry, { width = FAT_LINE_PX, muted = false } = {}) {
    const lines = new LineSegments2(
      new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geometry)),
      this.fatMaterial(width, muted),
    );
    lines.frustumCulled = false;
    return lines;
  }

  /** A flat glow material at its own brightness (glowMat is 2.4x the accent). It follows the accent colour. */
  tintMat(mult) {
    this._tints ||= new Map();
    if (!this._tints.has(mult)) {
      this._tints.set(mult, new THREE.MeshBasicMaterial({ color: this.accentColor.clone().multiplyScalar(mult * tintScale(this.accentColor)) }));
    }
    return this._tints.get(mult);
  }

  /** Edges for a dark solid body: thick enough to read on a phone, light enough for small shapes. */
  bodyEdges(geometry, muted = false) {
    return this.fatEdges(geometry, { width: BODY_LINE_PX, muted });
  }

  /** Edges for many small bars side by side, thinner so they do not run together. */
  barEdges(geometry) {
    return this.fatEdges(geometry, { width: BAR_LINE_PX });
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
    for (const [mult, mat] of this._tints || []) mat.color.copy(this.accentColor).multiplyScalar(mult * tintScale(this.accentColor));
    this.wireMat.color.copy(this.accentColor).multiplyScalar(1.8);
    this.fatWireMat.color.copy(this.accentColor).multiplyScalar(1.8);
    for (const { material, muted } of this._fatMats.values()) {
      if (!muted) material.color.copy(this.accentColor).multiplyScalar(1.8);
    }
    if (this.signalPulseMat)
      this.signalPulseMat.color.copy(this.accentColor).multiplyScalar(3.0);
    if (this.scanPlaneMat)
      this.scanPlaneMat.color.copy(this.accentColor).multiplyScalar(2.2);
    if (this.atomCoreMat)
      this.atomCoreMat.color.copy(this.accentColor).multiplyScalar(SOLID_LIT * tintScale(this.accentColor));
    if (this.matrixCellMat) this.matrixCellMat.emissive.copy(this.accentColor);
    if (this.permActiveMat) this.permActiveMat.emissive.copy(this.accentColor);
    // the node network's per-node materials were built with the accent of the moment
    if (this.nodeItems) for (const item of this.nodeItems) item.mat.emissive.copy(this.accentColor);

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

    // which text each label is, so a tap on the preview can edit it
    badges.forEach((entry, i) => { if (entry.badge.sprite) entry.badge.sprite.userData.slot = i; });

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
