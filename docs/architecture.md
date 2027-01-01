# Architecture

How the code is laid out, and how to add a rig. The short overview is in the [README](../README.md).

## Project structure

```text
prestige-studio/
├── public/                 # Favicons, web manifest, and static assets
├── scripts/
│   └── gen-rigs-doc.mjs    # Generates the rigs reference from ACTION_REGISTRY
├── src/
│   ├── assets/             # Brand mark (p-logo.jpg)
│   ├── studio/
│   │   ├── actions.js      # Public face of the rig system (re-exports ./rigs/)
│   │   ├── rigs/           # The rigs, one file each, plus the shared stage
│   │   │   ├── motion/     # 17 files: scene builder + registry entries per rig (20 motion rigs)
│   │   │   ├── lukso/      # 78 files, same pattern (78 LUKSO / Universal Profile rigs)
│   │   │   ├── music/      # 75 files, same pattern (75 music rigs)
│   │   │   ├── modules.js  # The ordered list of rig files (order = construction order)
│   │   │   ├── registry.js # ACTION_REGISTRY, collected from the rig files
│   │   │   ├── rig.js      # ActionRig: shared stage, materials, badges, applyCue()
│   │   │   ├── camera.js   # Each rig's camera shot
│   │   │   ├── fat-path.js # Thick lines through points, for shapes that move
│   │   │   ├── stage-kit.js # Helpers for rigs with a tall and a wide layout
│   │   │   ├── party-kit.js    # Confetti, rounded boxes and the beat level for the story rigs
│   │   │   └── limits.js, shapes.js, badge.js, easing.js, crown.js
│   │   ├── audioEnergy.js  # Audio decode + deterministic loudness envelope
│   │   ├── audioSync.js    # HTML5 Audio wrapper and clock synchronization
│   │   ├── exporter.js     # Deterministic 30fps MP4 encoder, at the size of the stage
│   │   ├── schema.js       # Cue sheet loading + defaults, palette
│   │   ├── library.js      # Saved sheets, autosaved draft, import/export (pure; storage is injected)
│   │   ├── templates.js    # Starter cue sheets, all validated by tests
│   │   ├── voTiming.js     # Pause detection and cue timing from a voiceover (pure)
│   │   ├── recorder.js     # Microphone recording (browser pieces injected, tested)
│   │   ├── cueDrag.js      # Edge-drag maths for the timeline (pure)
│   │   ├── cueOps.js       # Add / split / delete cues at the playhead (pure)
│   │   ├── sheetEdit.js    # Change one sheet field, or one cue's rig / caption / setting / word time, as a safe edit of the JSON (pure)
│   │   ├── paramSpecs.js   # What can be set on each rig (fields, ranges, choices, default badge text), built from the registry (pure)
│   │   ├── loadNote.js     # Wording of the "Loaded…" and start-up status lines; what counts as untouched starter text (pure)
│   │   ├── problemGroups.js # One entry per kind of problem; typo renames and finding a cue in the text (pure)
│   │   ├── lyricClear.js  # Which rigs are shown smaller or higher to stay clear of lyrics
│   │   ├── shot.js        # Punch-ins, second rigs and slow moves inside a cue (pure)
│   │   ├── rigExtent.js   # How high and low each rig reaches, for keeping clear of the title (data)
│   │   ├── pace.js        # Which cues get them, from the song's loudness (pure)
│   │   ├── beatGrid.js    # The beat and loudness of a song, from its samples (pure)
│   │   ├── tighten.js     # Cuts onto the beat and transitions to the loudness (pure)
│   │   ├── plainProblems.js # Problem lines with everyday names for the Simple view (pure)
│   │   ├── rigFilter.js    # Grouping and searching the rig list (pure)
│   │   ├── newSheet.js     # The small sheet "Add template" opens (pure)
│   │   ├── glow.js         # Glow level: bloom base, audio boost, exposure, and the strength formula (pure)
│   │   ├── palettes.js     # The fixed-colour backgrounds: stops, spots, vignette (pure data)
│   │   ├── background.js   # Background colours worked out from a sheet's background and accent, plus the accent-blend check (pure)
│   │   ├── looks.js        # How well an accent reads on a background, and the accent Auto colour suggests (pure)
│   │   ├── templateList.js # What the Templates dialog shows: tab, chip, search, Show more (pure)
│   │   ├── cueLayout.js    # Layout maths for the cue strip (pure)
│   │   ├── batch.js        # Batch export runner and file names
│   │   ├── zip.js          # Small store-only ZIP writer
│   │   ├── languages.js    # Auto-captions languages, their speech models or script route, remembered choice (pure)
│   │   ├── scriptCaptions.js # Auto-captions from a pasted script (Igbo, Yoruba): lines placed by the recording's pauses (pure)
│   │   ├── transcribe.js   # Speech to text in a Web Worker (Whisper via Transformers.js)
│   │   ├── crashGuard.js   # Notices an Auto-captions run that was cut off (note in storage)
│   │   ├── captionsHandoff.js # Hand-off between the studio and the plain Auto-captions page on phones
│   │   ├── asrTestRun.js   # Notes for the Auto-captions test page: how far a run got
│   │   ├── voiceoverStore.js # Keeps the loaded voiceover in IndexedDB across reloads
│   │   ├── brandLogo.js    # Loads the P logo for the MP4 header
│   │   ├── format.js       # Frame shapes: vertical 9:16 and wide 16:9 (pure)
│   │   ├── wideFit.js      # Rigs that need less zoom or smaller labels in wide
│   │   ├── exportSize.js   # Smaller file export: bitrates, file name ending, remembered switch (pure)
│   │   ├── quickHint.js    # Remembers that the "tap the preview" hint has been used (pure)
│   │   ├── loudness.js     # Louder voice: LUFS measure, gain plan, remembered switch (pure)
│   │   ├── voiceoverRemove.js # Remove audio: the steps and their order (pure)
│   │   ├── transcript.js   # Recognised words to phrases, captions and cue times (pure)
│   │   ├── songBuild.js    # Song builder: typed lyrics with [Section] headers to a whole cue sheet (pure)
│   │   ├── fonts.js        # Caption and thumbnail typefaces and size
│   │   ├── thumbnail.js    # The 1280x720 YouTube thumbnail: layout and drawing
│   │   ├── labelText.js    # Which badge text a tapped label is, and what to write
│   │   ├── transitions.js  # Cue transition styles and the Auto choice (pure)
│   │   ├── songDraft.js    # What the Song builder remembers: lyrics, rigs, looks, heard words and taps
│   │   ├── songLooks.js    # Song builder looks and the rig order for each song (pure)
│   │   ├── moods.js        # Song builder moods: rigs per section and suited looks (pure data)
│   │   ├── songEnd.js      # Playing a longer song to its end (pure)
│   │   ├── tapTiming.js    # Moves a Tap along tap onto a clearly heard beat (pure)
│   │   ├── validate.js     # Pure cue-sheet validator: errors, warnings, suggestions
│   │   ├── timeline.js     # Camera timeline: eases between cues' shots, pure in time
│   │   ├── cues.js         # Pure cue maths: progress, active cue (half-open intervals)
│   │   ├── captions.js     # Caption text, wrapping and drawing shared by preview and export
│   │   ├── stage.js        # Three.js scene, lighting, camera, and post-processing
│   │   ├── stage-constants.js  # Output size and fps, importable without Three.js
│   │   └── studioAudio.js  # Transport & export state controller for audio sync
│   ├── ui/
│   │   ├── caption-dom.js  # Preview caption element, with the spoken word highlighted
│   │   ├── caption-edit.js # Tap the preview caption to edit it in place
│   │   ├── cue-tools.js    # Add / Split / Delete buttons and the add-cue dialog
│   │   ├── dom.js          # Small DOM helpers shared by the dialogs
│   │   ├── quick-edit.js   # Tap the preview for a card with the cue's rig and badge texts
│   │   ├── title-edit.js   # Tap the title in the preview header to rename the clip
│   │   ├── tighten-dialog.js # The "Tighten to the beat" dialog
│   │   ├── problem-list.js # Errors and warnings under the editor, with cue jumps and one-tap fixes
│   │   ├── cue-strip.js    # The cue strip under the stage: blocks, playhead, scrub, edge drag
│   │   ├── batch-dialog.js # Batch export dialog
│   │   ├── recorder-dialog.js # Record dialog
│   │   ├── transcribe-dialog.js # Auto-captions dialog
│   │   ├── song-dialog.js  # Song builder: lyrics, timing, rigs per section, build
│   │   ├── thumbnail-dialog.js # The Thumbnail screen
│   │   ├── label-edit.js       # Tap a label in the preview to edit it
│   │   ├── wide-screen.js  # Laptop layout: panels beside the preview, preview fitted to the window
│   │   ├── voiceover-timing.js # Time to voiceover dialog
│   │   ├── cue-panel.js    # Edit panel: sheet title / accent / length / caption style, and the cue at the playhead (rig, caption, word timing, settings)
│   │   ├── rig-picker.js   # Rig list with descriptions and search, for the Add cue dialog
│   │   ├── mode.js         # Simple / Code switch: remembered choice, applies the JSON when leaving Code
│   │   ├── inline-note.js  # Message line under a control, and a restartable CSS flash (take their timers as arguments)
│   │   └── sheet-library.js  # Sheet bar, templates / My sheets dialogs, undo, draft restore
│   ├── captions-page.js    # The plain Auto-captions page (captions.html) used on phones
│   ├── asr-test.js         # The Auto-captions test page (asr-test.html)
│   ├── main.js             # Studio entry point, transport controls, and cue editor
│   └── style.css           # Studio layout and 9:16 safe-zone overlay styling
├── tests/                  # Vitest suite (determinism, validation, rigs, templates, docs)
├── docs/                   # Feature details, cue sheet reference, templates, notes
├── .github/workflows/ci.yml  # Tests, docs check and build on every push and pull request
├── index.html
├── captions.html           # Plain page that runs Auto-captions on phones
├── asr-test.html           # Auto-captions test page
├── package.json
├── rigs_and_shapes_reference.md   # Generated rig catalog
├── vite.config.js
└── vitest.config.js
```

## Rigs and shapes catalog

See [rigs_and_shapes_reference.md](../rigs_and_shapes_reference.md) for every rig ID and its `params`. It is generated from the code, so it cannot drift:

```bash
npm run docs:rigs         # regenerate
npm run docs:rigs:check   # fail if out of date (for CI)
```

## Adding a rig

A rig is one file: `src/studio/rigs/motion/your-rig.js` (or `lukso/`, `music/`). Its registry `category` must match the folder.

1. Write `buildYourRig(rig)`, which creates the meshes and stores what `update` will drive, and list it in `export const parts = [{ name, group, build }]`.
2. Write its registry entry in `export const entries = { YOUR_RIG: { category, summary, params, update } }`. Add `camera` if the rig has its own shot (never move the camera from `update`). If it reads `params.shape` or `params.count`, list them in `keys`.
3. Add the file to the end of the list in `src/studio/rigs/modules.js`. Order matters: parts are built in that order and object creation order breaks render ties.
4. Run `npm run docs:rigs`.

Valid actions, the editor's validation and the docs follow automatically. Tests fail if `keys` or a new param key falls out of step with what `update()` reads, if a rig id or group is duplicated, if a file is missing from `modules.js`, or if a rig reads a mesh it did not build (rigs must not depend on each other's meshes).

Keep `update` a pure function of `(u, t, local, params)`. Never accumulate state across frames (`rotation += x`), or exports will no longer match the preview.
