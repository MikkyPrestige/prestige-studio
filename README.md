# ZERO PRESTIGE STUDIO

A browser-based, deterministic 3D motion graphics and cue engine built with Vite, Three.js, and WebCodecs via [Mediabunny](https://mediabunny.dev). Designed to render vertical short-form clips (`1080×1920 @ 30fps`) locally with JSON-driven choreography, dynamic badge overrides, and voiceover-locked preview playback.

## Features

- **Deterministic Frames, 1080×1920 @ 30fps MP4 Export:** Frame-by-frame offscreen rendering via Three.js and Mediabunny with optional AAC audio muxing—no cloud render server required. Rendered frames are identical run to run (the encoded bytes can differ slightly, as H.264 encoders aren't bit-exact). High-profile H.264 (with automatic fallback), cancelable, and the voiceover is trimmed or silence-padded to the clip length.
- **41 Modular 3D Action Rigs:** 20 geometric/abstract motion rigs, 11 LUKSO / Universal Profile architecture rigs (`UP_PROFILE_HUB`, `KEY_MANAGER_GATE`, `LSP9_VAULT_SPLIT`, and more) and 10 music rigs (`VINYL_RECORD`, `EQ_LED_BARS`, `RADIAL_EQ_HALO`, `SUBWOOFER_CONE`, `DRUM_PAD_MATRIX`, `CASSETTE_REELS`, `MIXER_FADERS`, `VU_NEEDLE`, `OSCILLOSCOPE`, `CHORD_PRISM`) that follow a loaded track's loudness.
- **JSON Cue Sheet Engine:** Define clip duration, accent color, camera/rig choreography, and timed on-screen captions in a single structured JSON payload. Captions fit their text, fade between cues, and accept `\n` for manual line breaks. Captions sit at 86% of the frame height by default, the lowest height that is still clear of the Shorts, Reels and TikTok buttons, which leaves the rigs the most room; the brand strip sits near the top at 120 px; set `"captionY"` (a percentage, 50 to 92) at the top level of a sheet to move them. Past 86 the validator warns that Shorts, Reels and TikTok may cover them.
- **Dynamic Label & Badge Overrides:** On the 11 LUKSO rigs, customize concept card labels and node tags from `params.label` and `params.labels` in the cue sheet without touching code.
- **Labels stay in frame:** A test (`tests/badgeFrame.test.js`) projects every rig's labels through its real camera shot at 9:16 and fails if any would be cut off at an edge. Six LUKSO rigs with side-by-side labels use a wider shot to fit. `GRID_RIPPLE` columns now have edges and glowing caps and are seen from above, so they read on a black background.
- **Thick edges on outline rigs:** The stage renders 1080×1920 and the preview shrinks it, where WebGL's one-pixel lines fade out. `PRISM_SPLIT`, `MONOLITH_RISE`, `CARTOGRAPHY_TRACE`, `SOCIAL_GRAPH_LINK`, `CHAMBER_SCAN`, `CROWN_HALO` and `PORTAL_TUNNEL` draw their edges 4 px thick through `rig.fatEdges(geometry)` (shared material `rig.fatWireMat`, follows the accent). New rigs that are mostly outline should use it too.
- **Outlines on dark bodies (rig sweep):** The same problem hid the 3D shapes in 13 more rigs: dark bodies with one-pixel outlines, so only the label cards were readable. `LUKSO_NETWORK`, `UP_PROFILE_HUB`, `LSP9_VAULT_SPLIT`, `MULTICALL_BATCH`, `ASSET_RECEIVE_FLOW`, `SEED_VS_UP_COMPARE`, `KEY_MANAGER_GATE`, `RELAY_GASLESS`, `ONCHAIN_REGISTRY`, `PERMISSION_MATRIX` and `PENDULUM_SWING` now use `rig.bodyEdges(geometry)` (3 px; `rig.bodyEdges(geometry, true)` for the grey "muted" version used by the locked row and the loose seed boxes). `WAVEFORM_PULSE` and `GRID_RIPPLE` have dozens of narrow bars, so they use `rig.barEdges(geometry)` (2 px) to keep them from running together. Left as they were on purpose: `DATA_MATRIX`, `NODE_IGNITE`, `CAMERA_ORBIT_PUSH`, `SIGNAL_ARC` (solid pink bodies), `ORBITAL_ATOM`, `RINGS_ASCEND`, `HOLD_RESOLVE` and `VAULT_LOCK` (glowing rings, or fine sphere wireframes meant to look delicate).
- **Fuller sparse rigs:** `GRAVITY_CONVERGE` (28 shards that fall into a growing glowing core), `SHATTER_SCATTER` (30 shards flying different distances) and `HELIX_SPIRAL` (40 evenly spaced nodes) were a few dark shapes with no outline. Every shard now has thick edges and the frame is filled.
- **Per-Cue Tuning:** `params.speed`, `params.scale`, `params.intensity` and `params.react` work on every rig.
- **Cue Transitions:** Cues no longer cut. The camera eases between shots (slow in, slow out, along an arc around the subject) while the previous rig crossfades into the next. Set `transition` (seconds) for the whole sheet or per cue in `params`; `0` is a hard cut, and a transition never outlasts its cue. Frame-exact and identical in preview and export.
- **Live Cue-Sheet Checks:** The editor validates as you type and lists problems under it. Errors (bad JSON with a line number, unknown action with a "did you mean", `start` not before `end`, wrong types) block Apply. Warnings (overlaps, gaps where the stage is empty, cues cut off by `duration`, clamped or useless params, misspelled `shape`) still apply. Cue times are half-open (`start` up to, not including, `end`), so back-to-back cues switch on exactly the right frame.
- **Word-by-word caption highlighting:** A cue can carry `"wordStarts"`: when each word of its caption begins, in clip seconds, one time per word, as a string such as `"0.2 0.6 1.1"` (a list of numbers also works). While a word is being spoken it is drawn in the sheet's accent colour, in both the preview and the MP4. Auto-captions fills it in when the speech model returns word times, so nothing extra to do. It is optional and fails safe: if the number of times does not match the caption's words (for example after you edit the caption), or they are not in order, the validator warns and that cue shows a plain caption. Set `"captionHighlight": false` at the top level of a sheet to switch it off everywhere without deleting the times. The times are absolute, so dragging a cue edge or splitting a cue keeps the highlight in step with the audio; the caption you type is still what is shown, and only its colour changes. Pick an accent that is readable on the dark caption box.
- **Lyric caption style:** Set `"captionStyle": "lyric"` at the top level of a sheet for song videos: big text, no dark box, a dark outline so it reads over the rigs, in both the preview and the MP4. When a cue has `wordStarts`, the words wait dimmed until they are sung, the word being sung takes the accent colour, and sung words stay bright; without word times every word shows in full. It sits a little higher by default (76%, since it can take three tall lines; `captionY` still moves it), and the validator counts about 20 characters to a line instead of 38. `"box"` (or leaving it out) is the old look. Anything else warns and uses the box.
- **Auto-captions (English):** With a voiceover loaded or recorded, **Auto-captions** listens to it on your device with a Whisper speech model and shows what it heard, one line per phrase. Fix wrong words, untick lines that are not speech, then choose **Fit my N cues** (keeps your actions, groups the lines at the longest pauses) or **One cue per line**. Apply writes the captions and cue times. The model runs in a Web Worker so the page stays responsive; **Quick** (smallest download) or **Better** (larger, slower). Nothing about your audio is uploaded: the speech library loads from jsDelivr (pinned to one version) and the model files from Hugging Face once, then they are cached in your browser. A short list of LUKSO terms (LUKSO, LYX, LSP6, ERC725Y) is corrected automatically; check names and jargon, because small models mishear them. Limit: 10 minutes of audio. Music and singing transcribe badly.
- **Survives a crashed tab:** The loaded voiceover is kept in your browser (IndexedDB, up to 40 MB, never uploaded), so it comes back after a reload. While Auto-captions is listening, a small note is left in browser storage; if the page is gone at the next start, the status bar says Auto-captions did not finish and that the device most likely ran out of memory. That is a message, not a fix: a phone that cannot hold the speech model will still drop the page. Try a computer or a shorter recording.
- **Edited captions keep their highlight:** If you fix a caption in Auto-captions and the number of words changes, the word highlight is no longer dropped. The first word keeps the time it was heard, and the rest are spread to the end of the phrase in proportion to word length, so the highlight stays roughly in step (the status note says how many captions use estimated timing). Untouched captions keep their exact times. Common mishearings of LUKSO (`luxu`, `luksu`, `lucsu`) are now corrected along with the existing ones.
- **Auto-captions on iPhone: parked.** Works on laptops (library pinned to 4.3.2, checked with captions and MP4 export). On an iPhone the browser closes the page while the model listens, and the studio shows a "did not finish" note when you come back. What was tried, so it is not repeated: freeing the 3D preview (no help); listening on a plain page with no 3D (`captions.html`, no help); Low-memory mode (crashed on 4.3.2, returned nothing on 3.0.2, removed); library 3.0.2 (finished once on the test page, was cut off another time); library 4.3.2 (cut off). Known cause class: the browser's memory limit on iPhone, and newer ONNX Runtime builds with memory trouble on Safari 26 (https://github.com/microsoft/onnxruntime/issues/26827, https://github.com/huggingface/transformers.js/issues/1827). Ideas not tried: the Whisper Web demo's exact library and settings, a smaller or different speech model, running the speech in a different page with the model files pre-stored. Use `/asr-test.html` on the phone to compare versions before changing anything.
- **Auto-captions on phones listens on a clean page:** on iPhone, iPad and low-memory Android phones, Start leaves the studio and listens on a plain page (`captions.html`, no 3D at all, extra safety on top of the pinned library), then brings you straight back with the result open. Your cue sheet is kept (it is autosaved) and the voiceover is read from the copy kept in the browser. If the browser still cuts the run off, reloading the plain page does not start again; you land on the studio with the "did not finish" note. If the voiceover was not stored (too big, or storage blocked), it listens in place as before. Laptops listen in place.
- **Picture steps aside for Auto-captions:** while Auto-captions listens, the 3D preview shrinks to a tiny size to free its big buffers, so the speech model has the memory to itself (phones close the page when both are held at once). It returns at full size, and is redrawn, when the run finishes, fails, is cancelled or the box is closed.
- **Auto-captions test page:** `/asr-test.html` runs the same speech code as the studio with no 3D preview, lets you pick the speech library version, and notes how far each run got (loading, downloading, starting, listening). If the browser kills the page mid-run, reload it and the top box says which step it died at. Use it to tell a problem in the studio page from a problem in the speech library or the device. The file picker lists mp3, wav, m4a and the other common sound types, and a file the browser cannot read says so in plain words (a screen recording's sound often cannot be read; use an audio file).
- **Labels clear of the caption:** `tests/captionClear.test.js` checks that no rig label sits under a three-line caption or the brand strip at the top. `KEY_MANAGER_GATE`, `RELAY_GASLESS` and `SOCIAL_GRAPH_LINK` had a label under the caption and now use a shifted camera shot.
- **Drag to edit times:** On the cue timeline, each block has a handle on its left and right edge. Drag one to change that cue's start or end; it snaps to other cues' edges, the clip ends and the playhead, otherwise to 0.05 s. When two cues meet at a cut, dragging the cut moves both so there is no gap. No cue can be made shorter than 0.3 s. Esc cancels a drag. With a handle focused, the arrow keys nudge by 0.1 s (Shift: 0.5 s). The new times are written into the JSON in the editor (reformatted with 2-space indentation), and Undo replace steps back one change. Cues that start after the clip ends have no handles; edit those in the editor.
- **Batch export:** **Batch export** (in the sheet bar) lists your saved sheets. Tick the ones you want, press **Export selected**, and each is rendered to its own 1080×1920 MP4 in turn, using that sheet's own accent colour. When done, download each file, or all of them as one ZIP. Sheets with errors are greyed out. Failures are listed per sheet and don't stop the rest; **Cancel** stops after the current frame. Voiceovers are not saved with sheets, so audio is off by default; tick the box to add the currently loaded voiceover to every clip. Up to 25 sheets at a time. Finished clips are held in memory until you close the page, so do a few at a time on a phone. Keep the tab in front while it runs.
- **Record Voiceover:** The **Record** button next to Audio records your microphone in the browser (nothing is uploaded), shows a live level and timer, lets you listen back, and then **Use this recording** loads it exactly like a chosen file, ready for Time to voiceover. Needs https and microphone permission; it stops by itself at 10 minutes, and the mic is released as soon as you stop or close the dialog.
- **Time to Voiceover:** With a voiceover loaded, **Time to voiceover** (next to Save) treats each cue as one line of the audio, in order. It proposes cue start times from the pauses between lines (the longest pauses win; if there are not enough clear ones, the rest are spread evenly and it says so), or you tap **Next line** (or the space bar) as each line begins while it plays. Drag the numbered markers, or use the arrow keys, to fine-tune, press Play to check, then **Apply**. It writes `start`/`end` for every cue (each ends where the next begins) and can set the clip length to the voiceover; everything else in the cues is kept, and Undo replace brings the old times back.
- **Add, split and delete cues:** Move the playhead, then use the buttons under the timeline. *Add cue* opens a small dialog (pick the rig, optional caption) and fills up to 2 s from the playhead, stopping at the next cue or the end of the clip; it needs a gap of at least 0.3 s. *Split* cuts the cue under the playhead in two, each half at least 0.3 s, keeping the action, caption and params (the second half does not inherit a per-cue `transition`). *Delete* removes the cue under the playhead (the last remaining cue can't be deleted; if the deleted cue was the last one and the sheet has no `duration`, the clip length is pinned so the clip does not shrink). Every change is a safe edit of the JSON in the editor: it is refused, with a reason, if the editor text no longer matches the timeline or the result would not validate. A refusal (for example Add cue with the playhead inside a cue, which is always the case on a template that fills the whole clip) shows its reason in a red line right under the buttons and pulses the playhead on the timeline for about a second, so you can see where it is; the line goes away after 8 seconds, on the next button press, or when you move the playhead. With reduced motion turned on in the system, the playhead turns into a thick bar instead of pulsing. The result is reformatted with 2-space indentation, and Undo replace steps back one change.
- **Edit panel (no JSON needed):** under the timeline, a *Sheet* box and a *Cue* box. *Sheet*: title, accent colour (pink, gold, cyan, ivory, or any colour from the picker), clip length (1 to 600 s) and caption style (Box or Lyric). *Cue*: the rig (grouped LUKSO, Motion, Music, with its one-line description) and the caption of the cue under the playhead; with the playhead in a gap it says so. A field is written when you leave it (or press Enter), as a safe edit of the JSON, so the JSON stays the one source of truth and you can still edit it by hand. Changing a cue's rig keeps the shared settings (`speed`, `scale`, `intensity`, `react`, `transition`) and the settings the new rig reads, drops the ones it would ignore (for example badge labels when moving off a LUKSO rig), and says which. Changing a caption keeps its word timing and tells you when the words no longer match it. A change that would leave the sheet with an error is refused: the reason shows in a red line under the panel and the field goes back to what the sheet says. Every change is one Undo replace step (Undo replace steps back one change only). Under the caption, a closed *Settings* section (it says how many you have changed) lists everything the chosen rig reads, built from the rig registry so a new rig gets the right fields with no extra work: the badge text on LUKSO rigs (the main badge, and one box per other badge showing its default text; leave a box empty to keep that badge's default, and the permission matrix adds `: ON` / `: LOCKED` itself), the rig's own settings (shape, how many, vinyl or disc, tempo in BPM, with the same ranges the validator checks), and for every rig speed, size, intensity, audio reaction and camera ease. Sliders send their value when you let go and each has a *Reset* that takes the setting out of the JSON; a camera ease you leave alone shows the sheet's own default. The default badge texts are written down in `src/studio/paramSpecs.js`, and a test builds every LUKSO rig to check they match what it really draws, so adding a LUKSO rig means adding its entry there (the test fails until you do). Pair it with *Save as…* → *Also show in Templates* to make a template without writing any JSON.
- **Cue Timeline:** A strip under the stage shows every cue as a block along the clip, with a ruler, a playhead and the cue on screen highlighted. Tap or drag it to scrub (Enter on a focused block jumps to that cue). Hatched areas mark where the camera and rig are easing in from the previous cue; overlapping cues stack in rows; cues cut off by the clip length or starting after it are flagged.
- **Templates & Saved Sheets:** Start from one of 10 templates, each built from real rigs and validated with no warnings. Colour belongs to the group (LUKSO pink, music gold, general cyan) and nothing else is shared: no rig appears in two templates (a test checks it), so each template has its own shapes and motion. The four LUKSO ones are ~30 s scripts you can read aloud at a normal pace (checked by a test at 2.8 words a second or slower), written from the LUKSO docs, with the on-screen badges set to match the words, then save your own sheets in the browser (My sheets: open, duplicate, rename, export, delete; Ctrl/Cmd+S saves). **Your own templates:** tick *Also show in Templates* in **Save as…**, or press *Add to Templates* on a sheet in My sheets (*Remove from Templates* undoes it). The sheet then also appears under *Your templates* at the top of the Templates dialog, with a small timeline preview; *Use template* opens a new unsaved sheet from it, so editing that never changes the template, and *Remove* on the card takes it off the list without deleting the sheet. Saving over a template sheet keeps it a template, a duplicate is not one, and a recovered copy cannot be one. Export and import keep the template mark (a plain cue sheet imports as a normal sheet). The built-in ten stay under *Built-in* and cannot be changed or removed. What is in the editor is autosaved and comes back after a reload. Replacing the editor text keeps a one-level Undo and stashes any unsaved work under "Recovered" (newest 5 kept). Starter text you have not changed (the default sheet, a built-in template or one of your own) is not stashed, and the status line only points at a Recovered copy when one was really saved. The start-up status line shows the real number of rigs from the registry. Export one sheet or all of them as `.cuesheet.json` and import them on another machine; a bare cue sheet imports too. Sheets live in this browser only (and are lost if site data is cleared), so export what matters. The voiceover is not saved with a sheet; load it again.
- **Audio-Reactive Visuals:** Load a voiceover or track and the glow and rig motion follow its loudness; `WAVEFORM_PULSE` draws it as real bars. The same loudness envelope drives the preview and the export, so they match. Set `params.react` to `0` to turn it off for a cue.
- **Voiceover Preview Sync:** Load local audio tracks (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.flac`, or the sound of a `.mp4`/`.mov`/`.webm` video; what works depends on your browser) to lock timeline playback and captions directly to `audio.currentTime` while keeping MP4 frame export strictly deterministic.

## Project Structure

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
│   │   │   ├── lukso/      # 11 files, same pattern (11 LUKSO / Universal Profile rigs)
│   │   │   ├── music/      # 10 files, same pattern (10 music rigs)
│   │   │   ├── modules.js  # The ordered list of rig files (order = construction order)
│   │   │   ├── registry.js # ACTION_REGISTRY, collected from the rig files
│   │   │   ├── rig.js      # ActionRig: shared stage, materials, badges, applyCue()
│   │   │   ├── camera.js   # Each rig's camera shot
│   │   │   └── limits.js, shapes.js, badge.js, easing.js
│   │   ├── audioEnergy.js  # Audio decode + deterministic loudness envelope
│   │   ├── audioSync.js    # HTML5 Audio wrapper and clock synchronization
│   │   ├── exporter.js     # Deterministic 1080x1920 @ 30fps MP4 encoder
│   │   ├── schema.js       # Cue sheet loading + defaults, palette
│   │   ├── library.js      # Saved sheets, autosaved draft, import/export (pure; storage is injected)
│   │   ├── templates.js    # Starter cue sheets, all validated by tests
│   │   ├── voTiming.js     # Pause detection and cue timing from a voiceover (pure)
│   │   ├── recorder.js     # Microphone recording (browser pieces injected, tested)
│   │   ├── cueDrag.js      # Edge-drag maths for the timeline (pure)
│   │   ├── cueOps.js       # Add / split / delete cues at the playhead (pure)
│   │   ├── sheetEdit.js    # Change one sheet field, or one cue's rig / caption / setting, as a safe edit of the JSON (pure)
│   │   ├── paramSpecs.js   # What can be set on each rig (fields, ranges, choices, default badge text), built from the registry (pure)
│   │   ├── loadNote.js     # Wording of the "Loaded…" and start-up status lines; what counts as untouched starter text (pure)
│   │   ├── batch.js        # Batch export runner and file names
│   │   ├── zip.js          # Small store-only ZIP writer
│   │   ├── transcribe.js   # Speech to text in a Web Worker (Whisper via Transformers.js)
│   │   ├── crashGuard.js   # Notices an Auto-captions run that was cut off (note in storage)
│   │   ├── voiceoverStore.js # Keeps the loaded voiceover in IndexedDB across reloads
│   │   ├── transcript.js   # Recognised words to phrases, captions and cue times (pure)
│   │   ├── validate.js     # Pure cue-sheet validator: errors, warnings, suggestions
│   │   ├── timeline.js     # Camera timeline: eases between cues' shots, pure in time
│   │   ├── cues.js         # Pure cue maths: progress, active cue (half-open intervals)
│   │   ├── captions.js     # Caption text, wrapping and drawing shared by preview and export
│   │   ├── stage.js        # Three.js scene, lighting, camera, and post-processing
│   │   ├── stage-constants.js  # Output size and fps, importable without Three.js
│   │   └── studioAudio.js  # Transport & export state controller for audio sync
│   ├── ui/
│   │   ├── caption-dom.js  # Preview caption element, with the spoken word highlighted
│   │   ├── cue-tools.js    # Add / Split / Delete buttons and the add-cue dialog
│   │   ├── cue-panel.js    # Edit panel: sheet title / accent / length / caption style, and the cue at the playhead
│   │   ├── inline-note.js  # Message line under a control, and a restartable CSS flash (take their timers as arguments)
│   │   └── sheet-library.js  # Sheet bar, templates / My sheets dialogs, undo, draft restore
│   ├── main.js             # Studio entry point, transport controls, and cue editor
│   └── style.css           # Studio layout and 9:16 safe-zone overlay styling
├── index.html
├── package.json
├── rigs_and_shapes_reference.md   # Generated rig catalog
└── vite.config.js
```

## Rigs & Shapes Catalog

See [rigs_and_shapes_reference.md](./rigs_and_shapes_reference.md) for all 41 rig IDs and their `params`. It is generated from the code, so it cannot drift:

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
