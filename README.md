# ZERO PRESTIGE STUDIO

A browser-based, deterministic 3D motion graphics and cue engine built with Vite, Three.js, and WebCodecs (`mp4-muxer`). Designed to render vertical short-form clips (`1080×1920 @ 30fps`) locally with JSON-driven choreography, dynamic badge overrides, and voiceover-locked preview playback.

## Features

- **Deterministic 1080×1920 @ 30fps MP4 Export:** Frame-by-frame offscreen rendering via Three.js and `mp4-muxer` with optional audio muxing—no cloud render server required.
- **31 Modular 3D Action Rigs:** Includes 20 geometric/abstract motion rigs and 11 LUKSO / Universal Profile architecture rigs (`UP_PROFILE_HUB`, `LSP6_KEY_MANAGER`, `LSP9_VAULT`, and more).
- **JSON Cue Sheet Engine:** Define clip duration, accent color, camera/rig choreography, and timed on-screen captions in a single structured JSON payload.
- **Dynamic Label & Badge Overrides:** Customize concept card labels and multi-item node tags directly from `params.label` and `params.labels` in the cue sheet without touching code.
- **Voiceover Preview Sync:** Load local audio tracks (`.mp3`, `.wav`, `.m4a`, `.ogg`) to lock timeline playback and captions directly to `audio.currentTime` while keeping MP4 frame export strictly deterministic.

## Project Structure

```text
prestige-studio/
├── public/                 # Favicons, web manifest, and static assets
├── src/
│   ├── assets/             # Brand mark (p-logo.jpg)
│   ├── studio/
│   │   ├── actions.js      # 31 3D motion rigs and dynamic label overrides
│   │   ├── audioSync.js    # HTML5 Audio wrapper and clock synchronization
│   │   ├── exporter.js     # Deterministic 1080x1920 @ 30fps MP4 encoder
│   │   ├── schema.js       # Cue sheet validation, defaults, and brand palette
│   │   ├── stage.js        # Three.js scene, lighting, camera, and post-processing
│   │   └── studioAudio.js  # Transport & export state controller for audio sync
│   ├── main.js             # Studio entry point, transport controls, and cue editor
│   └── style.css           # Studio layout and 9:16 safe-zone overlay styling
├── index.html
├── package.json
└── vite.config.js

```
- **Rigs & Shapes Catalog:** See [RIGS_AND_SHAPES.md](./RIGS_AND_SHAPES.md) for all 31 rig IDs, meshes, and `params` overrides.
```