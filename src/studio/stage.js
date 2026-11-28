import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { BRAND_PALETTE } from "./schema.js";
import { ActionRig, PARAM_LIMITS, clampParam, clampRange } from "./actions.js";
import { cueProgress } from "./cues.js";

import { OUTPUT_WIDTH, OUTPUT_HEIGHT, OUTPUT_FPS } from "./stage-constants.js";

// Re-exported so existing imports from stage.js keep working.
export { OUTPUT_WIDTH, OUTPUT_HEIGHT, OUTPUT_FPS };

export class PrestigeStage {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.width = OUTPUT_WIDTH;
    this.height = OUTPUT_HEIGHT;

    // 1. Scene (deep obsidian void)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BRAND_PALETTE.void);
    this.scene.fog = new THREE.FogExp2(BRAND_PALETTE.void, 0.03);

    // 2. Camera (9:16 vertical aspect)
    this.camera = new THREE.PerspectiveCamera(
      42,
      this.width / this.height,
      0.1,
      100,
    );
    this.camera.position.set(0, 1.1, 8.2);
    this.camera.lookAt(0, 0, 0);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // 4. Post-Processing Bloom
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.55,
      0.4,
      0.82,
    );
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // 5. Studio Lighting Rig
    this.accentColor = new THREE.Color(BRAND_PALETTE.pink);
    this._setupLighting();

    // 6. Cue-Driven 3D Action Rig
    this.actionRig = new ActionRig(this.scene, this.accentColor);
  }

  _setupLighting() {
    const ambient = new THREE.AmbientLight(0x222430, 0.85);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf4f1ea, 1.5);
    keyLight.position.set(4, 7, 6);
    this.scene.add(keyLight);

    this.rimLight = new THREE.PointLight(
      this.accentColor.getHex(),
      20,
      24,
      1.5,
    );
    this.rimLight.position.set(-4.5, 2.5, -2.5);
    this.scene.add(this.rimLight);

    const fillLight = new THREE.DirectionalLight(0x6b7280, 0.95);
    fillLight.position.set(-5, -2, 4);
    this.scene.add(fillLight);
  }

  setAccentColor(hex) {
    this.accentColor.set(hex);
    this.rimLight.color.copy(this.accentColor);
    this.actionRig.setAccentColor(this.accentColor);
  }

  // Deterministic render at exact timeSec given the active cue
  // `audio` is an optional { energyAt(timeSec) -> 0..1 } loudness envelope.
  // `pose` is the camera { pos, look } from the camera timeline; without it the
  // cue's own camera is used and there is no transition between cues.
  renderAt(timeSec, cue = null, audio = null, pose = null) {
    // params.intensity scales the overall glow of the cue (default 1);
    // params.react scales how strongly the glow follows the audio (0 = off).
    const { intensity: I, react: R } = PARAM_LIMITS;
    const intensity = clampParam(cue?.params?.intensity, I.default, I.min, I.max);
    const react = clampRange(cue?.params?.react, R.default, R.min, R.max);
    const energy = audio && react > 0 ? audio.energyAt(timeSec) : 0;
    this.bloomPass.strength = (0.55 + energy * 0.4 * react) * intensity;

    const u = cueProgress(cue, timeSec);

    this.actionRig.applyCue(cue, u, timeSec, this.camera, audio, pose);
    this.composer.render();
  }

  getCanvas() {
    return this.renderer.domElement;
  }
}
