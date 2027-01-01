# Cue sheet reference

A cue sheet is one JSON object: clip settings at the top level and a list of timed cues. Everything the edit panel does is a safe edit of this JSON, so you can always write it by hand. These are the parts people ask about most; the validator under the editor lists anything that is wrong. The rigs and their settings are in [rigs_and_shapes_reference.md](../rigs_and_shapes_reference.md).

## Sheet and cue basics

### JSON Cue Sheet Engine

Define clip duration, accent color, camera/rig choreography, and timed on-screen captions in a single structured JSON payload. Captions fit their text, fade between cues, and accept `\n` for manual line breaks. Captions sit at 86% of the frame height by default, the lowest height that is still clear of the Shorts, Reels and TikTok buttons, which leaves the rigs the most room; the brand strip sits near the top at 120 px; set `"captionY"` (a percentage, 50 to 92) at the top level of a sheet to move them. Past 86 the validator warns that Shorts, Reels and TikTok may cover them. The Sheet panel has a **Caption position** slider that writes the same field, and **Default** removes it.

### Dynamic Label & Badge Overrides

On the LUKSO rigs, customize concept card labels and node tags from `params.label` and `params.labels` in the cue sheet without touching code.

### Per-Cue Tuning

`params.speed`, `params.scale`, `params.intensity` and `params.react` work on every rig. The overall glow level (bloom strength, audio boost and exposure) lives in `src/studio/glow.js`; it is set low so loud moments keep their colour instead of clipping to white, and `intensity` still scales it per cue.

### Cue Transitions

Cues no longer cut. The camera eases between shots (slow in, slow out, along an arc around the subject) while the previous rig crossfades into the next. Set `transition` (seconds) for the whole sheet or per cue in `params`; `0` is a hard cut, and a transition never outlasts its cue. Frame-exact and identical in preview and export.

**A cue's own background.** `"background"` on a cue takes the same names as the one at the top of the sheet and applies behind that cue only; a transition carries the change over. The Song builder sets it on chorus cues, sometimes to a brighter copy of the sheet's palette (`"midnight-lift"`, `"cobalt-lift"`, `"azure-lift"`, `"copper-lift"`, `"ocean-lift"`, `"emerald-lift"`, `"nightfall-lift"`, `"aurora-lift"`, `"royal-lift"`, `"acid-lift"`, `"jade-lift"`, `"golden-lift"`, `"firstlight-lift"`, `"storm-lift"`). Picking a background in the edit panel removes the cues' own.

**Shots inside a cue.** `"punch"` (a time in seconds inside the cue) moves the camera closer from that moment; with `"punchRig"` (a rig name) the cue changes to that rig there instead. `"drift": true` moves in slowly over the whole cue. Captions are not affected. *Tighten to the beat* writes all three from the song's loudness.

**Transition style.** `"transitionStyle"` picks how one cue hands over to the next: `fade` (the crossfade, used when the field is left out), `black`, `slide`, `zoom`, `wipe`, `flash`, `iris`, `glitch`, `pixelate`, `whip`, `zoomin`, `blinds`, `doors`, `flip`, `spin`, `ripple`, `clock`, `confetti`, `tilt`, `ink`, `leak`, `bloom` or `cut`. At the top of a sheet it may also be `auto`: Song builder sheets then follow the song (verses take turns between crossfade and slide, pre-choruses between wipe and iris, choruses between zoom and flash, breaks between whip and glitch; bridges pixelate, intros go through black and outros through black, doors or confetti), and other sheets take the styles in turn. The same field on a cue overrides the sheet for the change into that cue. The Sheet panel's **Transition** list and the cue's **Comes in with** list write it. `cut` ignores `transition`. With no `transition` set, a styled change takes 0.8 s and eases more gently than the crossfade, which takes 0.5 s.

### Live Cue-Sheet Checks

The editor validates as you type and lists problems under it. Errors (bad JSON with a line number, unknown action with a "did you mean", `start` not before `end`, wrong types) block Apply. The same problem on many cues is listed once with the cue numbers, which jump to their line in *Code*; a rig name that is a letter or two off gets a one-tap *Fix*, and the full list of rig names is shown only when you ask for it. Warnings (overlaps, gaps where the stage is empty, cues cut off by `duration`, clamped or useless params, misspelled `shape`) still apply. Cue times are half-open (`start` up to, not including, `end`), so back-to-back cues switch on exactly the right frame.

## Captions

### Word-by-word caption highlighting

A cue can carry `"wordStarts"`: when each word of its caption begins, in clip seconds, one time per word, as a string such as `"0.2 0.6 1.1"` (a list of numbers also works). While a word is being spoken it is drawn in the sheet's accent colour, in both the preview and the MP4. Auto-captions fills it in when the speech model returns word times, so nothing extra to do. It is optional and fails safe: if the number of times does not match the caption's words (for example after you edit the caption), or they are not in order, the validator warns and that cue shows a plain caption. Set `"captionHighlight": false` at the top level of a sheet to switch it off everywhere without deleting the times. The times are absolute, so dragging a cue edge or splitting a cue keeps the highlight in step with the audio; the caption you type is still what is shown, and only its colour changes. Pick an accent that is readable on the dark caption box.

### Lyric caption style

`"captionFont"` picks the typeface for captions and lyrics: `standard` (the device's own, the default), `montserrat`, `anton`, `bebas`, `grotesk` (Space Grotesk) or `playfair` (Playfair Display). `"captionSize"` is a percentage of the usual size, 60 to 160. The Sheet panel has both, in preview and MP4 alike. Letters a face does not have (Chinese, Japanese, Korean) use the device's font. Large sizes make more lines, so check that they stay clear of the rigs.

Set `"captionStyle": "lyric"` at the top level of a sheet for song videos: big text, no dark box, a dark outline so it reads over the rigs, in both the preview and the MP4. When a cue has `wordStarts`, the words wait dimmed until they are sung, the word being sung takes the accent colour, and sung words stay bright; without word times every word shows in full. It shares the 86% default; a three-line lyric there reaches low enough that the apps' own text can sit close to it, so move it with `captionY` if it does, and the validator counts about 20 characters to a line instead of 38. `"box"` (or leaving it out) is the old look. Anything else warns and uses the box.

## Look

### Background

Set `"background"` at the top level of a sheet, or use the **Background** buttons in the edit panel. `"void"` (or leaving it out) is the original near-black, so every existing sheet renders exactly as before. `"lift"` puts a soft spotlight behind the rig in the sheet's accent colour, and `"bright"` makes it stronger. They are for feeds where very dark videos get skipped. Every accent gets the same brightness, and the colour is half-mixed with grey, so pink and cyan do not turn into a red or teal wall and a white accent gives a neutral grey. Thin outlines in the accent colour lose some contrast on `"bright"`, most of all gold on gold, so try `"lift"` first. Besides those there are sixteen fixed-colour palettes with their own colours whatever the accent is, so clips do not all look alike. Pink and its relatives belong to LUKSO: **Dusk** (magenta-pink wall, violet core, coral glow), **Nightfall**, **Lagoon**, **Ember**, **Aurora**, **Royal**, **Velvet**, **Rosewood** and **Neon club**. Music and General clips use colours that are not pink, magenta, rose, red or purple: **Cobalt**, **Emerald**, **Azure**, **Ocean**, **Forest**, **Copper** and **Midnight** (navy with a golden glow from below). Pick them from the swatches in the edit panel (grouped Basic, LUKSO, Music) or write the lower-case name (`"dusk"`, `"neonclub"`, ...). Any palette works with any accent; the validator warns when the accent is close to the backdrop in both brightness and colour, so thin accent lines would be hard to see (dark blue on Cobalt, say). The palettes are listed in `src/studio/palettes.js`. Every built-in template opens with its own palette (set once in `src/studio/templates.js`): the LUKSO ones are spread over Dusk, Nightfall, Lagoon, Ember, Aurora and Royal, the Music ones use Forest, Cobalt and Azure, and the General ones use Copper, Ocean and Forest, which cyan reads clearly on. Change it in the edit panel if you want another. In Dusk the violet core is the darkest part on purpose, so pink rigs stand out; the brightness is in the wall around it. Anything else warns and uses the dark. The colours are worked out in `src/studio/background.js`, and `stage.setBackground` turns them into a small gradient texture.

### Logo

The header of the preview and the MP4 shows the P logo before the title. Set `"logo": false` at the top level of a sheet, or press **Off** in the **Logo** row of the edit panel, to leave it out: the logo is gone and the header text moves to the left margin. `true` or leaving it out keeps the logo, so every existing sheet renders as before. It is saved with the sheet, so the preview, the MP4 and Batch export all follow it. Anything other than `true` or `false` warns and keeps the logo.

### Audio start

`"audioStart": 41.5` makes the sheet play the loaded audio from 41.5 seconds in: the preview, the rigs' reaction to loudness, the MP4 and Batch export. Cue times still count from 0. Leaving it out plays from the start. **Make a chorus Short** in Song builder sets it.

### Format

A sheet is vertical (9:16, 1080×1920) for Shorts, Reels and TikTok. Set `"format": "16:9"` at the top level, or press **Wide** in the **Format** row of the edit panel, for a 1920×1080 video for YouTube. `"9:16"` or leaving it out stays vertical, and any other value warns and stays vertical. The preview, the MP4 and Batch export follow it.

Wide moves the camera in (1.25x), makes rig labels larger and places captions a little lower (89%, or 87% for lyric style, whose text is 80% size). Rigs that would not fit get less of one or both (`src/studio/wideFit.js`).

In a wide sheet, a tap on the preview opens a full-page card with the clip title, the cue's caption, its rig and its badge texts. Wide exports ask for 384 kbps audio (192 or 128 if the browser cannot). **Smaller file** works here too and starts off; keep the full file for YouTube.

### Prestige tag

The header of the preview and the MP4 reads "PRESTIGE // title". Set `"brand": false` at the top level of a sheet, or press **Off** in the **Prestige tag** row of the edit panel, to show only the title. `true` or leaving it out keeps the tag. It is saved with the sheet, so the preview, the MP4 and Batch export all follow it. Anything other than `true` or `false` warns and keeps the tag. The logo has its own setting.
