import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { BRAND_PALETTE } from "./schema.js";
import { ActionRig, PARAM_LIMITS, clampParam, clampRange } from "./actions.js";
import { cueProgress } from "./cues.js";
import { EXPOSURE, GLOW_BASE, glowStrength } from "./glow.js";
import { VERTICAL, formatOf, framingFor, WIDE } from "./format.js";
import { fitShot, shotAt } from "./shot.js";
import { extentOf } from "./rigExtent.js";
import { backgroundPixels, fogColour, isPalette, resolveBackground } from "./background.js";

import { OUTPUT_WIDTH, OUTPUT_HEIGHT, OUTPUT_FPS } from "./stage-constants.js";

// Re-exported so existing imports from stage.js keep working.
export { OUTPUT_WIDTH, OUTPUT_HEIGHT, OUTPUT_FPS };

// Size the stage drops to while it sleeps (see sleep()).
export const SLEEP_SIZE = 16;

// shader branch for each transition style; a plain crossfade is 0, and a cut never blends
const MIX_MODES = Object.freeze({ black: 1, slide: 2, zoom: 3, wipe: 4, flash: 5, iris: 6, glitch: 7, pixelate: 8, whip: 9, blinds: 10, doors: 11, flip: 12, spin: 13, ripple: 14, clock: 15, zoomin: 16, confetti: 17, tilt: 18, ink: 19, leak: 20, bloom: 21 });

// A palette has its own colours, so the accent is not part of its key.
const backgroundKey = (m, accentHex) => (m === "void" || isPalette(m) ? m : `${m}|${String(accentHex).toUpperCase()}`);

export class PrestigeStage {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.format = VERTICAL;
    this.width = this.format.width;
    this.height = this.format.height;

    // 1. Scene (deep obsidian void)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BRAND_PALETTE.void);
    this.scene.fog = new THREE.FogExp2(BRAND_PALETTE.void, 0.03);

    // 2. Camera (starts 9:16 vertical; setFormat changes the shape)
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
    this.renderer.toneMappingExposure = EXPOSURE;

    // 4. Post-Processing Bloom
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Crossfade: while one cue hands over to the next, the outgoing rig is
    // drawn into its own buffer and mixed with the incoming one here, before
    // bloom. The pass is disabled the rest of the time, so ordinary frames go
    // through exactly as they did before crossfades existed.
    this.outgoingTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
    });
    this.mixPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        tOutgoing: { value: this.outgoingTarget.texture },
        uMix: { value: 1 },
        uMode: { value: 0 },
        uEdge: { value: new THREE.Color() },
        uAspect: { value: 9 / 16 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tOutgoing;
        uniform float uMix;
        uniform int uMode;
        uniform vec3 uEdge;
        uniform float uAspect;
        varying vec2 vUv;
        vec2 scaled(float s) { return (vUv - 0.5) / s + 0.5; }
        float noise(float n) { return fract(sin(n * 91.73) * 43758.55); }
        // a screen moving up: the old one leaves at the top, the new one follows it in
        vec4 whipped(float y) { return y - uMix >= 0.0 ? texture2D(tOutgoing, vec2(vUv.x, y - uMix)) : texture2D(tDiffuse, vec2(vUv.x, y - uMix + 1.0)); }
        void main() {
          float peak = sin(3.14159265 * uMix); // 0 at both ends, 1 halfway
          if (uMode == 1) { // through black
            gl_FragColor = uMix < 0.5
              ? vec4(texture2D(tOutgoing, vUv).rgb * (1.0 - 2.0 * uMix), 1.0)
              : vec4(texture2D(tDiffuse, vUv).rgb * (2.0 * uMix - 1.0), 1.0);
          } else if (uMode == 2) { // slide: side by side, moving left
            float x = vUv.x + uMix;
            gl_FragColor = x < 1.0 ? texture2D(tOutgoing, vec2(x, vUv.y)) : texture2D(tDiffuse, vec2(x - 1.0, vUv.y));
          } else if (uMode == 3) { // zoom punch: the new rig lands from closer in
            gl_FragColor = mix(texture2D(tOutgoing, scaled(1.0 + 0.25 * uMix)), texture2D(tDiffuse, scaled(1.0 + 0.45 * (1.0 - uMix))), smoothstep(0.0, 0.45, uMix));
          } else if (uMode == 4) { // wipe with a lit edge
            vec4 c = vUv.x < uMix ? texture2D(tDiffuse, vUv) : texture2D(tOutgoing, vUv);
            float edge = 1.0 - smoothstep(0.0, 0.006, abs(vUv.x - uMix));
            gl_FragColor = vec4(c.rgb + uEdge * edge * 2.0 * sin(3.14159265 * uMix), c.a);
          } else if (uMode == 5) { // flash: swap under a burst of light
            vec4 c = mix(texture2D(tOutgoing, vUv), texture2D(tDiffuse, vUv), smoothstep(0.3, 0.7, uMix));
            gl_FragColor = vec4(c.rgb + (uEdge * 0.6 + vec3(0.15)) * peak * peak * peak, c.a);
          } else if (uMode == 6) { // iris: a circle opening from the middle, with a lit rim
            vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
            float d = length(p);
            float r = uMix * 0.5 * length(vec2(uAspect, 1.0));
            vec4 c = d < r ? texture2D(tDiffuse, vUv) : texture2D(tOutgoing, vUv);
            float rim = 1.0 - smoothstep(0.0, 0.008, abs(d - r));
            gl_FragColor = vec4(c.rgb + uEdge * rim * 2.0 * peak, c.a);
          } else if (uMode == 7) { // glitch: slices jump sideways and swap one by one
            float h = noise(floor(vUv.y * 22.0) + floor(uMix * 10.0) * 17.0);
            vec2 uv = vUv + vec2((h - 0.5) * 0.3 * peak * step(0.4, h), 0.0);
            vec2 split = vec2(0.02 * peak, 0.0);
            bool next = uMix > 0.2 + 0.6 * noise(floor(vUv.y * 22.0));
            vec4 a = next ? texture2D(tDiffuse, uv + split) : texture2D(tOutgoing, uv + split);
            vec4 g = next ? texture2D(tDiffuse, uv) : texture2D(tOutgoing, uv);
            vec4 b = next ? texture2D(tDiffuse, uv - split) : texture2D(tOutgoing, uv - split);
            gl_FragColor = vec4(a.r, g.g, b.b, g.a);
          } else if (uMode == 8) { // pixelate: into blocks, swap, out again
            vec2 n = vec2(uAspect, 1.0) * mix(420.0, 22.0, peak);
            vec2 uv = peak < 0.02 ? vUv : (floor(vUv * n) + 0.5) / n;
            gl_FragColor = mix(texture2D(tOutgoing, uv), texture2D(tDiffuse, uv), smoothstep(0.35, 0.65, uMix));
          } else if (uMode == 9) { // whip: a fast pan with motion blur
            vec4 sum = vec4(0.0);
            for (int i = 0; i < 9; i++) sum += whipped(vUv.y + (float(i) / 8.0 - 0.5) * 0.16 * peak);
            gl_FragColor = sum / 9.0;
          } else if (uMode == 10) { // blinds: twelve slats open together, each with a lit lip
            float s = fract(vUv.y * 12.0);
            vec4 c = s < uMix ? texture2D(tDiffuse, vUv) : texture2D(tOutgoing, vUv);
            float lip = 1.0 - smoothstep(0.0, 0.06, abs(s - uMix));
            gl_FragColor = vec4(c.rgb + uEdge * lip * peak, c.a);
          } else if (uMode == 11) { // split doors: the old picture parts in the middle
            float h = uMix * 0.5;
            float x = vUv.x;
            vec4 c = abs(x - 0.5) < h
              ? texture2D(tDiffuse, scaled(0.85 + 0.15 * uMix))
              : texture2D(tOutgoing, vec2(x < 0.5 ? x + h : x - h, vUv.y));
            float lip = 1.0 - smoothstep(0.0, 0.007, abs(abs(x - 0.5) - h));
            gl_FragColor = vec4(c.rgb + uEdge * lip * 2.0 * peak, c.a);
          } else if (uMode == 12) { // tile flip: tiles turn over, corner to corner
            vec2 n = uAspect > 1.0 ? vec2(9.0, 5.0) : vec2(5.0, 9.0);
            vec2 id = floor(vUv * n);
            vec2 f = fract(vUv * n);
            float t = clamp(uMix * 1.8 - (id.x + id.y) / 12.0 * 0.8, 0.0, 1.0);
            float w = abs(cos(t * 3.14159265));
            vec2 g = vec2((f.x - 0.5) / max(w, 0.001) + 0.5, f.y);
            if (g.x < 0.0 || g.x > 1.0) {
              gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
            } else {
              vec2 uv = (id + g) / n;
              vec4 c = t < 0.5 ? texture2D(tOutgoing, uv) : texture2D(tDiffuse, uv);
              float rim = 1.0 - smoothstep(0.0, 0.04, min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y)));
              gl_FragColor = vec4(c.rgb + uEdge * rim * sin(t * 3.14159265) * 0.8, c.a);
            }
          } else if (uMode == 13) { // spin: whirls up, swaps, settles
            vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
            float a = (uMix < 0.5 ? uMix : uMix - 1.0) * 3.14159265 * 1.2;
            float zoom = 1.0 + 1.4 * peak;
            vec2 turned = mat2(cos(a), -sin(a), sin(a), cos(a)) * q / zoom;
            vec4 sum = vec4(0.0);
            for (int i = 0; i < 8; i++) {
              float b = (float(i) / 7.0 - 0.5) * 0.25 * peak;
              vec2 u = mat2(cos(b), -sin(b), sin(b), cos(b)) * turned / vec2(uAspect, 1.0) + 0.5;
              sum += mix(texture2D(tOutgoing, u), texture2D(tDiffuse, u), smoothstep(0.4, 0.6, uMix));
            }
            gl_FragColor = sum / 8.0;
          } else if (uMode == 14) { // ripple: a ring spreads from the middle and leaves the new rig behind
            vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
            float d = length(q);
            float wave = sin(d * 42.0 - uMix * 22.0);
            vec2 uv = vUv + normalize(q + 1e-4) * wave * 0.035 * peak;
            float reach = 0.5 * length(vec2(uAspect, 1.0));
            float m = smoothstep(-0.08, 0.08, uMix * (reach + 0.16) - 0.08 - d);
            vec4 c = mix(texture2D(tOutgoing, uv), texture2D(tDiffuse, uv), m);
            gl_FragColor = vec4(c.rgb + uEdge * max(0.0, wave) * 0.18 * peak, c.a);
          } else if (uMode == 15) { // clock sweep: a lit hand wipes once round
            vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
            float a = fract(atan(q.x, q.y) / 6.2831853 + 1.0);
            vec4 c = a < uMix ? texture2D(tDiffuse, vUv) : texture2D(tOutgoing, vUv);
            float hand = 1.0 - smoothstep(0.0, 0.012, abs(a - uMix) * length(q) * 6.2831853);
            gl_FragColor = vec4(c.rgb + uEdge * hand * 2.0 * peak, c.a);
          } else if (uMode == 16) { // zoom in: the new rig rushes up from far away
            gl_FragColor = mix(texture2D(tOutgoing, scaled(1.0 - 0.3 * uMix)), texture2D(tDiffuse, scaled(0.5 + 0.5 * uMix)), smoothstep(0.1, 0.6, uMix));
          } else if (uMode == 17) { // confetti drop: the new picture comes down with a ragged edge under falling paper
            float column = floor(vUv.x * 16.0);
            float line = 1.18 - uMix * 1.36 + (noise(column) - 0.5) * 0.16;
            vec4 c = vUv.y > line ? texture2D(tDiffuse, vUv) : texture2D(tOutgoing, vUv);
            vec2 grid = vec2(uAspect, 1.0) * 24.0;
            vec2 p = vec2(vUv.x, vUv.y + uMix * 0.9) * grid;
            vec2 cell = floor(p);
            float pick = noise(cell.x * 7.0 + cell.y * 131.0);
            vec2 f = fract(p) - 0.5;
            float turn = pick * 6.2831853 + uMix * 9.0;
            f = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * f;
            float near = 1.0 - smoothstep(0.08, 0.34, abs(vUv.y - line));
            float paper = step(abs(f.x), 0.13) * step(abs(f.y), 0.3) * step(0.45, pick) * near * step(0.001, peak);
            vec3 tone = pick > 0.75 ? uEdge * 1.3 : vec3(0.66, 0.64, 0.6);
            gl_FragColor = vec4(mix(c.rgb, tone, paper), c.a);
          } else if (uMode == 18) { // tilt snap: leans one way, swaps, comes back from the other
            vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
            float a = (uMix < 0.5 ? 1.0 : -1.0) * 0.3 * peak;
            vec2 uv = mat2(cos(a), -sin(a), sin(a), cos(a)) * q / (1.0 + 0.3 * peak) / vec2(uAspect, 1.0) + 0.5;
            vec2 split = vec2(0.012 * peak * peak, 0.0);
            vec4 g = uMix < 0.5 ? texture2D(tOutgoing, uv) : texture2D(tDiffuse, uv);
            float red = uMix < 0.5 ? texture2D(tOutgoing, uv + split).r : texture2D(tDiffuse, uv + split).r;
            float blue = uMix < 0.5 ? texture2D(tOutgoing, uv - split).b : texture2D(tDiffuse, uv - split).b;
            gl_FragColor = vec4(red, g.g, blue, g.a);
          } else if (uMode == 19) { // ink flow: a wavering front rises through the picture, with a lit lip
            float flow = 0.09 * sin(vUv.x * 9.0 + uMix * 5.0) + 0.05 * sin(vUv.x * 23.0 - uMix * 9.0);
            float line = uMix * 1.4 - 0.2 + flow;
            vec2 uv = vUv + vec2(0.0, sin(vUv.x * 14.0 + uMix * 8.0) * 0.012 * peak);
            vec4 c = mix(texture2D(tOutgoing, uv), texture2D(tDiffuse, uv), smoothstep(-0.03, 0.03, line - vUv.y));
            float lip = 1.0 - smoothstep(0.0, 0.035, abs(vUv.y - line));
            gl_FragColor = vec4(c.rgb + uEdge * lip * 0.9 * peak, c.a);
          } else if (uMode == 20) { // light leak: a soft slanted band of warm light drifts across
            vec4 c = mix(texture2D(tOutgoing, vUv), texture2D(tDiffuse, vUv), smoothstep(0.3, 0.7, uMix));
            float along = vUv.x * 0.8 + vUv.y * 0.35;
            float band = exp(-pow((along - (uMix * 1.9 - 0.4)) / 0.28, 2.0));
            vec3 warm = mix(uEdge, vec3(1.0, 0.78, 0.45), 0.5);
            gl_FragColor = vec4(c.rgb + warm * band * 0.7 * peak, c.a);
          } else if (uMode == 21) { // slow bloom: softens into a glow, swaps inside it, clears
            vec4 sum = vec4(0.0);
            for (int i = 0; i < 32; i++) {
              float a = float(i) * 2.39996; // a spiral, so no copy of a line shows
              float r = sqrt((float(i) + 0.5) / 32.0) * 0.026 * peak;
              vec2 off = vec2(cos(a) / uAspect, sin(a)) * r;
              sum += mix(texture2D(tOutgoing, vUv + off), texture2D(tDiffuse, vUv + off), smoothstep(0.25, 0.75, uMix));
            }
            vec4 c = sum / 32.0;
            gl_FragColor = vec4(c.rgb * (1.0 + 0.9 * peak) + uEdge * 0.05 * peak, c.a);
          } else {
            gl_FragColor = mix(texture2D(tOutgoing, vUv), texture2D(tDiffuse, vUv), uMix);
          }
        }`,
    });
    // ShaderPass clones the uniforms it is given, and a clone of a render
    // target's texture is null, so the buffer has to be bound afterwards.
    this.mixPass.uniforms.tOutgoing.value = this.outgoingTarget.texture;
    this.mixPass.enabled = false;
    this.composer.addPass(this.mixPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      GLOW_BASE,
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

  // The backdrop: the original near-black ("void") or a soft spotlight in the
  // accent colour ("lift", "bright") or one of the fixed palettes ("dusk", "ember", ...). Called every frame like setAccentColor, so
  // it does nothing unless the mode or the accent changed.
  setBackground(mode, accentHex) {
    this._sheetBackground = { mode, accentHex };
    const sheetKey = backgroundKey(resolveBackground(mode), accentHex);
    if (sheetKey !== this._sheetKey) {
      // another backdrop for the sheet: the kept textures are no use any more
      this._sheetKey = sheetKey;
      this._backgroundKey = null;
      for (const { texture } of this._backgrounds?.values() ?? []) texture.dispose();
      this._backgrounds?.clear();
    }
    this._useBackground(mode, accentHex);
  }

  // What is behind the next draw. A cue can have its own background, and during
  // a crossfade the two sides differ, so textures are kept rather than rebuilt.
  _useBackground(mode, accentHex) {
    const m = resolveBackground(mode);
    const key = backgroundKey(m, accentHex);
    if (key === this._backgroundKey) return;
    this._backgroundKey = key;
    if (m === "void") {
      this.scene.background = new THREE.Color(BRAND_PALETTE.void);
      this.scene.fog.color.set(BRAND_PALETTE.void);
      return;
    }
    const kept = (this._backgrounds ??= new Map());
    let made = kept.get(key);
    if (!made) {
      const W = 32, H = 64; // stretched to fit, so a wide frame gets the same colours, wider
      const texture = new THREE.DataTexture(backgroundPixels(m, accentHex, W, H), W, H, THREE.RGBAFormat);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      made = { texture, fog: fogColour(m, accentHex) };
      kept.set(key, made);
    }
    this.scene.background = made.texture;
    const [r, g, b] = made.fog;
    this.scene.fog.color.setRGB(r, g, b, THREE.SRGBColorSpace);
  }

  // Changes the frame shape. Everything drawn at the frame's size follows; the
  // canvas's size on the page is left to the stylesheet. Rig line widths need
  // nothing here: three.js reads the viewport on every draw.
  setFormat(id) {
    const format = formatOf(id);
    if (format === this.format) return;
    this.format = format;
    this.width = format.width;
    this.height = format.height;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    if (!this.asleep) this._resizeBuffers(this.width, this.height);
  }

  // Enlarges every label for one draw; returns the function that undoes it.
  _scaleBadges(k) {
    if (k === 1) return () => {};
    const scaled = [];
    this.scene.traverse((o) => {
      if (!o.userData?.badge) return;
      scaled.push([o, o.scale.x, o.scale.y]);
      o.scale.x *= k;
      o.scale.y *= k;
    });
    return () => {
      for (const [o, x, y] of scaled) { o.scale.x = x; o.scale.y = y; }
    };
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
  // `blend` is { from, k } from the timeline while a crossfade is running:
  // `from` is the outgoing cue (null = empty stage). Both rigs are drawn from
  // the same camera pose, so the move and the fade stay together.
  renderAt(timeSec, cue = null, audio = null, pose = null, blend = null) {
    if (this.asleep) return;
    // params.intensity scales the overall glow of the cue (default 1);
    // params.react scales how strongly the glow follows the audio (0 = off).
    const { intensity: I, react: R } = PARAM_LIMITS;
    const glow = (c) => {
      const intensity = clampParam(c?.params?.intensity, I.default, I.min, I.max);
      const react = clampRange(c?.params?.react, R.default, R.min, R.max);
      const energy = audio && react > 0 ? audio.energyAt(timeSec) : 0;
      return glowStrength(energy, react, intensity);
    };
    // Label sizes are put back after each draw, since rigs keep their own.
    let restore = () => {};
    const layer = (whole) => {
      const shot = shotAt(whole, timeSec);
      const c = shot.cue;
      const framing = framingFor(this.format ?? VERTICAL, c?.action);
      // a still being framed has its own room to fit into
      const fit = fitShot(this.viewShift ? null : extentOf((this.format ?? VERTICAL).id, c?.action), shot.zoom, framing.lift);
      const zoom = framing.zoom * fit.zoom * (this.zoomTrim ?? 1);
      if (this.camera && zoom !== (this.camera.zoom ?? 1)) {
        this.camera.zoom = zoom;
        this.camera.updateProjectionMatrix();
      }
      // A still being framed brings its own shift; otherwise a rig may be lifted clear of the lyrics.
      const still = this.viewShift;
      const x = still ? -still.x : 0;
      const y = still ? -still.y : fit.lift;
      if (x || y) this.camera?.setViewOffset(this.width, this.height, x * this.width, y * this.height, this.width, this.height);
      else if (this.camera?.view?.enabled) this.camera.clearViewOffset();
      const sheet = this._sheetBackground;
      if (sheet) this._useBackground(c?.background ?? sheet.mode, sheet.accentHex);
      this.actionRig.wide = (this.format ?? VERTICAL) === WIDE; // some rigs have a wider layout
      this.actionRig.applyCue(c, cueProgress(c, timeSec), timeSec, this.camera, audio, pose);
      restore = this._scaleBadges(framing.badgeScale);
    };

    let strength = glow(cue);
    if (blend) {
      // Outgoing rig at the end of its cue (progress clamps at 1; its
      // time-based motion keeps running so it does not freeze).
      layer(blend.from);
      this.renderer.setRenderTarget(this.outgoingTarget);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      restore();

      this.mixPass.uniforms.uMix.value = blend.k;
      this.mixPass.uniforms.uMode.value = MIX_MODES[blend.style] ?? 0;
      this.mixPass.uniforms.uEdge.value.copy(this.accentColor);
      this.mixPass.uniforms.uAspect.value = (this.format ?? VERTICAL).width / (this.format ?? VERTICAL).height;
      strength = glow(blend.from) * (1 - blend.k) + strength * blend.k;
    }
    this.mixPass.enabled = !!blend;
    this.bloomPass.strength = strength;

    layer(cue);
    this.composer.render();
    this.labelBoxes = this._labelBoxes(); // while wide labels are still enlarged
    restore();
  }

  // Where the editable labels of the last frame are, as shares of the frame.
  _labelBoxes() {
    const boxes = [];
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    if (!this.scene?.traverseVisible) return boxes; // nothing to look through
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    this.scene.traverseVisible((o) => {
      if (!o.isSprite || o.userData.slot === undefined) return;
      o.getWorldPosition(at);
      o.getWorldScale(size);
      const depth = -at.clone().applyMatrix4(this.camera.matrixWorldInverse).z;
      if (depth <= 0) return;
      at.project(this.camera);
      const p = this.camera.projectionMatrix.elements;
      const w = (size.x * p[0]) / depth / 2;
      const h = (size.y * p[5]) / depth / 2;
      const x = (at.x + 1) / 2;
      const y = (1 - at.y) / 2;
      boxes.push({ slot: o.userData.slot, x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 });
    });
    return boxes;
  }

  /** The label under a point of the frame (0 to 1 each way), or null. */
  labelAt(x, y) {
    const hit = (this.labelBoxes || []).filter((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
    // the nearest centre, when two overlap
    hit.sort((a, b) => Math.abs((a.y0 + a.y1) / 2 - y) - Math.abs((b.y0 + b.y1) / 2 - y));
    return hit[0] ?? null;
  }

  // A wide still of one moment, pulled back and moved right so a title fits on
  // the left. The stage is left as it was; the caller draws the preview again.
  captureStill({ halfWidth = Infinity, halfHeight = Infinity, shiftX = 0, shiftY = 0 }, timeSec, cue, audio = null, pose = null) {
    if (this.asleep) return null;
    const before = (this.format ?? VERTICAL).id;
    this.setFormat(WIDE.id);
    // Drawn once to see how big this rig is, then pulled back until it fits.
    this.zoomTrim = 1;
    this.viewShift = { x: 0, y: 0 };
    this.renderAt(timeSec, cue, audio, pose, null);
    const size = this._shownExtent();
    const zoom = this.camera.zoom ?? 1;
    const viewHeight = (2 * this.camera.position.length() * Math.tan((this.camera.fov * Math.PI) / 360)) / zoom;
    const fits = Math.min(
      1,
      (halfWidth * viewHeight * this.camera.aspect) / size.x,
      (halfHeight * viewHeight) / size.y,
    );
    this.zoomTrim = Math.max(0.25, fits || 1);
    this.viewShift = { x: shiftX, y: shiftY };
    this.renderAt(timeSec, cue, audio, pose, null);
    const copy = document.createElement("canvas");
    copy.width = this.width;
    copy.height = this.height;
    copy.getContext("2d").drawImage(this.getCanvas(), 0, 0);
    this.viewShift = null;
    this.camera.clearViewOffset();
    this.zoomTrim = 1;
    this.camera.updateProjectionMatrix();
    this.setFormat(before);
    return copy;
  }

  // How far the visible rig reaches from the middle, in world units.
  _shownExtent() {
    const reach = { x: 0, y: 0 };
    const box = new THREE.Box3();
    this.scene.updateMatrixWorld();
    this.scene.traverseVisible((o) => {
      if (o.isSprite) { // a label badge: its own size around its middle
        const at = o.getWorldPosition(new THREE.Vector3());
        const half = o.getWorldScale(new THREE.Vector3()).multiplyScalar(0.5);
        reach.x = Math.max(reach.x, Math.abs(at.x) + half.x);
        reach.y = Math.max(reach.y, Math.abs(at.y) + half.y);
        return;
      }
      if (!o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      reach.x = Math.max(reach.x, Math.abs(box.min.x), Math.abs(box.max.x));
      reach.y = Math.max(reach.y, Math.abs(box.min.y), Math.abs(box.max.y));
    });
    return reach;
  }

  // Frees the big full-size buffers (picture, bloom, crossfade) so a heavy job
  // such as Auto-captions has the memory to itself. Phones close the tab when
  // the page holds too much. Nothing is drawn while asleep; wake() puts the
  // buffers back at the real size and the caller draws the frame again.
  sleep() {
    if (this.asleep) return;
    this.asleep = true;
    this._resizeBuffers(SLEEP_SIZE, SLEEP_SIZE);
  }

  wake() {
    if (!this.asleep) return;
    this.asleep = false;
    this._resizeBuffers(this.width, this.height);
  }

  _resizeBuffers(w, h) {
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.outgoingTarget.setSize(w, h);
  }

  getCanvas() {
    return this.renderer.domElement;
  }
}
