# Zero Prestige Studio

Vertical motion-graphics clips, made in your browser. Pick a template or write a short cue sheet, watch it play live, and export a 1080×1920 MP4. No render server, no upload.

**Open it:** https://prestige-studio.zero-prestige.workers.dev

| Preview and timeline | Templates | Edit panel |
|---|---|---|
| <img src="docs/img/studio-preview.jpg" width="240" alt="The studio showing a LUKSO clip on the Dusk background, with the cue timeline under it"> | <img src="docs/img/templates-dialog.jpg" width="240" alt="The Templates dialog with the Built-in tab, group chips and search"> | <img src="docs/img/edit-panel.jpg" width="240" alt="The edit panel with the background swatches and the cue at the playhead"> |

Built with Vite, Three.js and WebCodecs through [Mediabunny](https://mediabunny.dev).

## Contents

- [Quick start](#quick-start)
- [Features](#features)
- [Browser support and limits](#browser-support-and-limits)
- [Privacy](#privacy)
- [Docs and notes](#docs-and-notes)
- [Development](#development)

## Quick start

**Use it online.** Open the link, press **Templates**, pick one, press **Export MP4**.

**Run it yourself.**

```bash
npm install
npm run dev     # studio at localhost:5173
```

**Write your own.** Switch to **Code** at the top of the page and paste a cue sheet. This one is two cues:

```json
{
  "title": "Hello LUKSO",
  "accent": "#FF2975",
  "duration": 10,
  "background": "dusk",
  "cues": [
    { "start": 0, "end": 5, "action": "LUKSO_NETWORK", "caption": "LUKSO IS BUILT FOR CREATIVE AND SOCIAL ECONOMIES." },
    { "start": 5, "end": 10, "action": "UP_PROFILE_HUB", "caption": "YOUR PROFILE HOLDS YOUR DATA, ASSETS AND CONNECTIONS.", "params": { "label": "UNIVERSAL PROFILE" } }
  ]
}
```

Every setting is explained in the [cue sheet reference](docs/cue-sheet.md). You never have to write JSON: the **Simple** view (the default) has an edit panel that makes the same changes.

## Features

**Rigs and templates**

- **163 rigs** (20 motion, 78 LUKSO / Universal Profile, 65 music). Each is one 3D scene driven by a cue; the music rigs follow the loudness of a loaded track. The full list with settings is in [rigs_and_shapes_reference.md](rigs_and_shapes_reference.md).
- **19 built-in templates** (13 LUKSO, 3 music, 3 general). The LUKSO ones are 30-second explainers written from the LUKSO docs. See [the templates](docs/templates.md).
- Your own templates and saved sheets live in the browser, with export and import as `.cuesheet.json`. [Details](docs/features.md#templates-and-saved-sheets).

**Editing**

- **Simple and Code views.** An edit panel for the sheet and the cue under the playhead, or the JSON itself. The JSON is always the one source of truth. In Simple view you can also tap a caption or the title in the preview to edit it there, or tap anywhere else on the preview to change the cue's rig and badge texts.
- **Cue timeline.** Scrub, drag cue edges, add, split and delete cues. Cues ease between camera shots instead of cutting.
- **Live checks.** The editor validates as you type: errors block Apply, warnings do not.
- **Add cue** lists every rig with its description and a search box. [Details](docs/features.md#editing).

**Captions and voiceover**

- **Captions** in a box or a lyric style, with word-by-word highlighting.
- **Voiceover.** Load a file or record one, remove it, and let **Time to voiceover** place the cues from the pauses. The glow and rig motion follow its loudness.
- **Auto-captions** turn a voiceover into captions and cue times on your device, in English, Chinese, Japanese, Korean, German, French, Spanish, Indonesian or Dutch, and in Igbo or Yoruba from a script you paste. [Notes](docs/notes/auto-captions.md).

**Look**

- **24 backgrounds.** Dark, Lift and Bright, plus 21 fixed-colour palettes (9 for LUKSO, 12 for music). Every built-in template opens with its own. [Cue sheet reference](docs/cue-sheet.md#background).
- **Readable by design.** Rig labels stay inside the frame and clear of the caption, and gold stays gold instead of clipping to white. Tests hold this in place. [Rendering notes](docs/notes/rendering.md).

**Export**

- **MP4, 1080×1920 at 30 fps**, frame by frame, so the same sheet renders the same frames every time. Optional AAC audio from your voiceover.
- **Wide format** switch: 1920×1080 for YouTube.
- **Transitions** between cues: crossfade, fade through black, slide, zoom punch, wipe, flash, iris, glitch, pixelate, whip, zoom in, blinds, split doors, tile flip, spin, ripple, clock sweep, cut, or Auto.
- **Smaller file** switch: about a third smaller on busy clips, remembered apart for vertical and wide.
- **Louder voice** switch (on by default): raises a quiet voiceover to about -16 LUFS in the export, never past a safe peak.
- **Batch export** of several saved sheets, as separate files or one ZIP.
- Your P logo in the header. [Details](docs/features.md#export).

## Browser support and limits

- MP4 export needs a desktop browser with WebCodecs and an H.264 + AAC encoder (Chrome or Edge). Chromium builds without proprietary codecs can export video only; with a voiceover loaded they stop with an explicit error.
- Sheets live in the browser only, and are lost if site data is cleared. Export what matters.
- Auto-captions: up to 10 minutes of audio, and music or singing transcribes badly. Accuracy differs by language. On iPhone it is parked: the browser closes the page while the model listens. See the [notes](docs/notes/auto-captions.md).

## Privacy

Everything runs in your browser. Sheets, the loaded voiceover and your settings stay in browser storage and are never uploaded. Auto-captions is the only part that fetches anything: the speech library from jsDelivr (pinned to one version) and the model files from Hugging Face, once, then they are cached. Your audio is not sent.

## Docs and notes

- [Feature details](docs/features.md): the longer description of each feature.
- [Cue sheet reference](docs/cue-sheet.md): the JSON, captions and backgrounds.
- [Built-in templates](docs/templates.md): every template, cue by cue.
- [Architecture](docs/architecture.md): the project structure, the rig catalog and how to add a rig.
- Notes: [rendering](docs/notes/rendering.md) (edges, glow, margins, labels) and [Auto-captions](docs/notes/auto-captions.md) (how it works and the iPhone post-mortem).

## Development

```bash
npm run dev               # studio at localhost:5173
npm test                  # determinism, schema, rig, template and docs tests (Vitest)
npm run docs:rigs:check   # fails if the rig reference is stale
npm run build
```

CI (`.github/workflows/ci.yml`) runs tests, the docs check and a build on every push and pull request. To add a rig, see [Adding a rig](docs/architecture.md#adding-a-rig).
