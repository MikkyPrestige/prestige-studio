# ZERO PRESTIGE STUDIO

A browser-based, deterministic 3D motion graphics and cue engine built with Vite, Three.js, and WebCodecs via [Mediabunny](https://mediabunny.dev). Designed to render vertical short-form clips (`1080×1920 @ 30fps`) locally with JSON-driven choreography, dynamic badge overrides, and voiceover-locked preview playback.

## Features

- **Deterministic Frames, 1080×1920 @ 30fps MP4 Export:** Frame-by-frame offscreen rendering via Three.js and Mediabunny with optional AAC audio muxing—no cloud render server required. Rendered frames are identical run to run (the encoded bytes can differ slightly, as H.264 encoders aren't bit-exact). High-profile H.264 (with automatic fallback), cancelable, and the voiceover is trimmed or silence-padded to the clip length.
- **31 Modular 3D Action Rigs:** Includes 20 geometric/abstract motion rigs and 11 LUKSO / Universal Profile architecture rigs (`UP_PROFILE_HUB`, `KEY_MANAGER_GATE`, `LSP9_VAULT_SPLIT`, and more).
- **JSON Cue Sheet Engine:** Define clip duration, accent color, camera/rig choreography, and timed on-screen captions in a single structured JSON payload.
- **Dynamic Label & Badge Overrides:** On the 11 LUKSO rigs, customize concept card labels and node tags from `params.label` and `params.labels` in the cue sheet without touching code.
- **Per-Cue Tuning:** `params.speed`, `params.scale`, `params.intensity` and `params.react` work on every rig.
- **Audio-Reactive Visuals:** Load a voiceover or track and the glow and rig motion follow its loudness; `WAVEFORM_PULSE` draws it as real bars. The same loudness envelope drives the preview and the export, so they match. Set `params.react` to `0` to turn it off for a cue.
- **Voiceover Preview Sync:** Load local audio tracks (`.mp3`, `.wav`, `.m4a`, `.ogg`) to lock timeline playback and captions directly to `audio.currentTime` while keeping MP4 frame export strictly deterministic.

## Project Structure

```text
prestige-studio/
├── public/                 # Favicons, web manifest, and static assets
├── scripts/
│   └── gen-rigs-doc.mjs    # Generates the rigs reference from ACTION_REGISTRY
├── src/
│   ├── assets/             # Brand mark (p-logo.jpg)
│   ├── studio/
│   │   ├── actions.js      # ACTION_REGISTRY: 31 rigs as pure (cue, progress, time) functions
│   │   ├── audioEnergy.js  # Audio decode + deterministic loudness envelope
│   │   ├── audioSync.js    # HTML5 Audio wrapper and clock synchronization
│   │   ├── exporter.js     # Deterministic 1080x1920 @ 30fps MP4 encoder
│   │   ├── schema.js       # Cue sheet validation (actions derived from the registry), defaults, palette
│   │   ├── stage.js        # Three.js scene, lighting, camera, and post-processing
│   │   └── studioAudio.js  # Transport & export state controller for audio sync
│   ├── main.js             # Studio entry point, transport controls, and cue editor
│   └── style.css           # Studio layout and 9:16 safe-zone overlay styling
├── index.html
├── package.json
├── rigs_and_shapes_reference.md   # Generated rig catalog
└── vite.config.js
```

## Rigs & Shapes Catalog

See [rigs_and_shapes_reference.md](./rigs_and_shapes_reference.md) for all 31 rig IDs and their `params`. It is generated from the code, so it cannot drift:

```bash
npm run docs:rigs         # regenerate
npm run docs:rigs:check   # fail if out of date (for CI)
```

## Adding a rig

1. Add a `_buildYourRig()` method and group to `ActionRig` in `src/studio/actions.js`.
2. Add an entry to `ACTION_REGISTRY` (`category`, `summary`, `params`, `update`). Valid actions and the docs follow automatically.
3. Run `npm run docs:rigs`.

Keep `update` a pure function of `(u, t, local, params)`. Never accumulate state across frames (`rotation += x`), or exports will no longer match the preview.

```

## Development

```bash
npm run dev               # studio at localhost:5173
npm test                  # determinism + schema tests (Vitest)
npm run docs:rigs:check   # fails if the rig reference is stale
npm run build
```

CI (`.github/workflows/ci.yml`) runs tests, the docs check and a build on every push and pull request.

MP4 export needs a desktop browser with WebCodecs and an H.264 + AAC encoder (Chrome or Edge). Chromium builds without proprietary codecs can export video only; with a voiceover loaded they stop with an explicit error.
