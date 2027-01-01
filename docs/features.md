# Feature details

The longer descriptions of what the studio does. The short version is in the [README](../README.md); the JSON side is in the [cue sheet reference](./cue-sheet.md).

## Editing

### Simple and Code views

a *Simple | Code* switch at the top of the page. *Simple* (the default) hides the JSON box and the Apply button: the panel under the timeline, the timeline buttons and the Templates dialog change the sheet and apply it themselves, and problems are listed with plain names ("Cue 2 · Speed" instead of "params.speed"). *Code* shows the JSON box and the Apply button exactly as before. The choice is remembered in this browser. Going from Code to Simple applies the JSON first, and stays in Code, with the reason, if it has errors. A sheet with errors that the panel cannot fix shows a note with a button that opens Code. The JSON editor stays in the page in both views (only hidden), and it is still the one source of truth.

### New sheet and the rig picker

*New* in the sheet bar opens a dialog: a *Blank sheet* (one cue, 6 s) or *From a template* (opens Templates). Whatever was in the editor is kept as for any replacement (Recovered, Undo replace). *Add cue* shows a list of rigs with each one's description, grouped LUKSO / Motion / Music, with a search box (every word you type has to appear in the rig name, description or group).

### Edit panel (no JSON needed)

under the timeline, a *Sheet* box and a *Cue* box. *Sheet*: title, accent colour (twelve named colours in three rows, LUKSO, Music and General, and Any clip, or any colour from the custom picker; a colour that is hard to see on the chosen background gets a "!", the four LUKSO colours get one on a Music background, and **Auto colour** keeps your accent if it reads and otherwise switches to one that does, in a card you can **Undo**, never choosing a LUKSO colour outside the LUKSO backgrounds; a custom colour is not checked), clip length (1 to 600 s), the header logo (On or Off), the "PRESTIGE //" tag (On or Off) and caption style (Box or Lyric). *Cue*: the rig (grouped LUKSO, Motion, Music, with its one-line description) and the caption of the cue under the playhead; with the playhead in a gap it says so. **Tap the caption in the preview** to edit it where it is: playback pauses, a box opens with the text, and Done (or tapping away) saves it, Cancel drops it. A cue with no caption shows a faint "Tap to add a caption" while the preview is paused. **Tap the title** at the top of the preview to rename the clip the same way; Enter or tapping away saves it, Escape drops the change. It makes the same edit as the Caption box, and is switched off while an export runs. **Tap anywhere else on the preview** for a quick card for the cue under the playhead: the rig picker and, for LUKSO rigs, the badge texts, with a *More settings* button that jumps to the panel. It makes the same edits as the panel's fields, and a second tap on the preview, Done or Escape closes it. Until you have opened the card once, a faint "Tap the preview to edit" shows near the top of the preview while it is paused. A field is written when you leave it (or press Enter), as a safe edit of the JSON, so the JSON stays the one source of truth and you can still edit it by hand.

**Tap a label**: on rigs with labels, a tap on a label in the preview opens a box for that text alone; Enter or tapping away saves, Escape keeps the old one. On a wide sheet the full-page card opens on that label's box.

**Thumbnail**: the **Thumbnail** button saves a 1280×720 PNG for YouTube from any moment of the video: drag *Moment* (or step frame by frame) without leaving the screen. The title is beside the rig or *Stacked* under it, with its last word in the accent colour, and a small line under it; the rig is sized to the room the title leaves. Title and small line each have a size, and tapping the picture shows it full screen. It works for vertical sheets too.

**Caption fonts and size**: the Sheet panel picks one of six typefaces and a size (60 to 160%) for captions and lyrics, the same in the preview and the MP4.

Pick how cues hand over with **Transition** in the Sheet panel (Crossfade, Fade through black, Slide, Zoom punch, Wipe, Flash, Iris, Glitch, Pixelate, Whip up, Zoom in, Blinds, Split doors, Tile flip, Spin, Ripple, Clock sweep, Cut or Auto), and override one cue with **Comes in with**. **Transition length** sets how long every change takes (a crossfade is 0.5 s and the other styles 0.8 s when it is left alone); a cue with its own length keeps it. Details are in [the cue sheet reference](cue-sheet.md).

Changing a cue's rig keeps the shared settings (`speed`, `scale`, `intensity`, `react`, `transition`) and the settings the new rig reads, drops the ones it would ignore (for example badge labels when moving off a LUKSO rig), and says which. Changing a caption keeps its word timing and tells you when the words no longer match it. A change that would leave the sheet with an error is refused: the reason shows in a red line under the panel and the field goes back to what the sheet says. Every change is one Undo replace step (Undo replace steps back one change only).

Under the caption, a closed *Settings* section (it says how many you have changed) lists everything the chosen rig reads, built from the rig registry so a new rig gets the right fields with no extra work: the badge text on LUKSO rigs (the main badge, and one box per other badge showing its default text; leave a box empty to keep that badge's default, and the permission matrix adds `: ON` / `: LOCKED` itself), the rig's own settings (shape, how many, vinyl or disc, tempo in BPM, with the same ranges the validator checks), and for every rig speed, size, intensity, audio reaction and camera ease. Sliders send their value when you let go and each has a *Reset* that takes the setting out of the JSON; a camera ease you leave alone shows the sheet's own default. The default badge texts are written down in `src/studio/paramSpecs.js`, and a test builds every LUKSO rig to check they match what it really draws, so adding a LUKSO rig means adding its entry there (the test fails until you do).

Under the caption, a closed *Word timing* section edits the lyric highlight by hand: one row per caption word with its start time, a field you can type in, − and + (0.05 s), and *Here*, which starts the word at the playhead (move the playhead to where you hear it, press Here). A word cannot start before the word before it, after the word after it, or outside the cue; such a change is refused with the reason, not moved. *Spread evenly* gives every word a start across the cue by word length and replaces the current timing (Undo replace brings it back); it is the starting point for a cue with no timing, or one whose caption was edited so the word count no longer matches. Changing a caption still keeps its old timing and warns, as before.

Make your own template two ways: press *Templates* → *Add template* (opens a new small sheet in the editor, 2 cues, 5 s; rewrite it by hand or with the panel, then *Save as…*, where *Also show in Templates* is already ticked), or build a sheet any way you like and tick that box in *Save as…*. Anything unsaved that was in the editor is kept as usual (Recovered, Undo replace).

### Cue Timeline

A strip under the stage shows every cue as a block along the clip, with a ruler, a playhead and the cue on screen highlighted. Tap or drag it to scrub (Enter on a focused block jumps to that cue). Hatched areas mark where the camera and rig are easing in from the previous cue; overlapping cues stack in rows; cues cut off by the clip length or starting after it are flagged.

### Drag to edit times

On the cue timeline, each block has a handle on its left and right edge. Drag one to change that cue's start or end; it snaps to other cues' edges, the clip ends and the playhead, otherwise to 0.05 s. When two cues meet at a cut, dragging the cut moves both so there is no gap. No cue can be made shorter than 0.3 s. Esc cancels a drag. With a handle focused, the arrow keys nudge by 0.1 s (Shift: 0.5 s). The new times are written into the JSON in the editor (reformatted with 2-space indentation), and Undo replace steps back one change. Cues that start after the clip ends have no handles; edit those in the editor.

### Add, split and delete cues

Move the playhead, then use the buttons under the timeline. *Add cue* opens a small dialog (pick the rig, optional caption) and fills up to 2 s from the playhead, stopping at the next cue or the end of the clip; it needs a gap of at least 0.3 s. *Split* cuts the cue under the playhead in two, each half at least 0.3 s, keeping the action, caption and params (the second half does not inherit a per-cue `transition`). *Delete* removes the cue under the playhead (the last remaining cue can't be deleted; if the deleted cue was the last one and the sheet has no `duration`, the clip length is pinned so the clip does not shrink). Every change is a safe edit of the JSON in the editor: it is refused, with a reason, if the editor text no longer matches the timeline or the result would not validate.

A refusal (for example Add cue with the playhead inside a cue, which is always the case on a template that fills the whole clip) shows its reason in a red line right under the buttons and pulses the playhead on the timeline for about a second, so you can see where it is; the line goes away after 8 seconds, on the next button press, or when you move the playhead. With reduced motion turned on in the system, the playhead turns into a thick bar instead of pulsing. The result is reformatted with 2-space indentation, and Undo replace steps back one change.

## Voiceover and audio

### Voiceover Preview Sync

Load local audio tracks (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.flac`, or the sound of a `.mp4`/`.mov`/`.webm` video; what works depends on your browser) to lock timeline playback and captions directly to `audio.currentTime` while keeping MP4 frame export strictly deterministic.

### Audio-Reactive Visuals

Load a voiceover or track and the glow and rig motion follow its loudness; `WAVEFORM_PULSE` draws it as real bars. The same loudness envelope drives the preview and the export, so they match. Set `params.react` to `0` to turn it off for a cue.

### Remove audio

a **Remove** button appears next to Record once audio is loaded. It stops the sound, clears the track and the copy the browser kept (so a reload does not bring it back), and the preview and exports are silent. Audio from Record is gone for good once removed, so keep the recording if you want it; a file you chose can be picked again with **Audio**.

### Record Voiceover

The **Record** button next to Audio records your microphone in the browser (nothing is uploaded), shows a live level and timer, lets you listen back, and then **Use this recording** loads it exactly like a chosen file, ready for Time to voiceover. Needs https and microphone permission; it stops by itself at 10 minutes, and the mic is released as soon as you stop or close the dialog.

### Time to Voiceover

With a voiceover loaded, **Time to voiceover** (next to Save) treats each cue as one line of the audio, in order. It proposes cue start times from the pauses between lines (the longest pauses win; if there are not enough clear ones, the rest are spread evenly and it says so), or you tap **Next line** (or the space bar) as each line begins while it plays. Drag the numbered markers, or use the arrow keys, to fine-tune, press Play to check, then **Apply**. It writes `start`/`end` for every cue (each ends where the next begins) and can set the clip length to the voiceover; everything else in the cues is kept, and Undo replace brings the old times back.

### Song builder

For a whole music video (if a lyric crosses the rigs, move it with the **Caption position** slider in the Sheet panel). Load the song, press **Song builder** and type the lyrics, with a header above each part (a long pasted paragraph is split at its punctuation into lines of about three rows of lyric text; a lyric that is still long shrinks to fit, down to half size):

```
[Intro]
[Verse]
first line
[Chorus]
the hook
[Outro]
```

On a laptop, **Listen for timing** matches what the speech model hears to your lines, so the words shown are always yours. **Tap along** (or **Tap from here** on one line) sets times by hand and works on phones: a tap a tenth of a second or less off a clearly heard beat is moved onto it, **Back one line** undoes a slip and replays from just before it, and tapped lines light up word by word, worked out from the length of each word (untick **Light up each word** to leave them plain). Nothing is sent anywhere. **Build the sheet** then writes one lyric cue per line (two quick lines may share one), cuts every 4 to 6 seconds where nobody sings, and gives each kind of section its own rigs, so every chorus looks the same. Change the rigs under each section before building, or later in the edit panel. The sheet keeps its title, format and logo; its cues are replaced, and Undo replace brings them back. Lyrics, rigs and timing are remembered in the browser.

Pick a **mood** (Hype, Smooth, Joy, Emotional or Anthem) and the builder takes the rigs for each section from that mood and dresses the song in one of its looks; outside the chorus it moves on to a rig not yet shown before it repeats one, borrowing only instruments, studio gear and light from outside the mood, and holds each one longer where nobody sings. A rig with words of its own (GM) is only there if you pick it. The music after the last line plays out with visuals of its own. **No mood** keeps the usual rigs. The rig lists are grouped by mood.

Each song gets a **look** (background, accent, lyric font and transition) and its own rig order, and both stay the same when you build that song again. A new song gets a look you have not built lately. **Shuffle** changes the look and the rig order; rigs you picked yourself stay where you put them. Choose **Music looks** (the usual choice), **LUKSO looks**, or **Keep the sheet's look** to leave the sheet's background, accent, font and transition alone. A look also gives each part of the song its own background: verses, brighter or differently coloured choruses, and a third colour wherever nobody sings. Picking a background in the edit panel puts the whole video back on one.

**Make a chorus Short** writes a vertical sheet of one chorus that plays that part of the song (`audioStart` in the sheet). It replaces the sheet in the editor, so save the full video first. Rigs and words changed by hand in the full video carry over. The export fades the cut edges. Auto-captions and Time to voiceover do not run on such a sheet.

### Laptop layout

In the Simple view on a wide window the Sheet and Cue panels sit to the right of the preview, which stays in view while you scroll and shrinks to fit a short window.

## Templates and saved sheets

### Templates & Saved Sheets

When the loaded song is longer than the video, **Play to the end** adds visuals with no words up to the last beat. Rigs are kept out of the title at the top, also while a shot punches in.

*Tighten to the beat* (with the song loaded) moves each cut onto the nearest beat, by a third of a second at most, and only where the beat can be heard clearly; a cut never lands after its line's first word when the sheet has word times. It also gives a hit transition (flash or zoom) where the song jumps and a crossfade where it drops. It also sets the pace by loudness, judged against the song's own level: chorus and loud lines punch in closer on a beat (a chorus is one marked as such, or lines that come back), quiet ones drift in slowly (the beat is held across a faint part that lies between clear ones), and the last chorus can change to a second rig at the punch. It follows a song whose tempo creeps, and if the beat was heard on the off-beat one tick moves it by half. It says what it would change first, and *Undo last tighten* puts it back.

Start from one of the built-in templates, each built from real rigs and validated with no warnings. Colour belongs to the group (LUKSO pink, music gold, general cyan) and nothing else is shared: no rig appears in two templates (a test checks it), so each template has its own shapes and motion. The LUKSO ones are ~30 s scripts you can read aloud at a normal pace (checked by a test at 2.8 words a second or slower), written from the LUKSO docs, with the on-screen badges set to match the words ("onchain" is one word, and a test checks the templates for it), then save your own sheets in the browser (My sheets: open, duplicate, rename, export, delete; Ctrl/Cmd+S saves). *Download sheet* saves whatever is in the editor as a file, and *Export all* in My sheets puts every saved sheet in one file; neither renders video, and *Import…* reads them back.

**Your own templates:** tick *Also show in Templates* in **Save as…**, or press *Add to Templates* on a sheet in My sheets (*Remove from Templates* undoes it). The sheet then also appears on the *Yours* tab of the Templates dialog, with a small timeline preview; *Use template* opens a new unsaved sheet from it, so editing that never changes the template, and *Remove* on the card takes it off the list without deleting the sheet. Saving over a template sheet keeps it a template, a duplicate is not one, and a recovered copy cannot be one. Export and import keep the template mark (a plain cue sheet imports as a normal sheet).

The built-in templates stay under *Built-in* and cannot be changed or removed, but each has a *Hide* button that takes it off the list (a *Hidden* list at the bottom has *Show* to bring it back); the choice is kept in this browser only, the template itself is untouched, and a fix shipped for it still reaches you if you show it again.

What is in the editor is autosaved and comes back after a reload. Replacing the editor text keeps a one-level Undo and stashes any unsaved work under "Recovered" (newest 5 kept). Starter text you have not changed (the default sheet, a built-in template or one of your own) is not stashed, and the status line only points at a Recovered copy when one was really saved. The start-up status line shows the real number of rigs from the registry.

Export one sheet or all of them as `.cuesheet.json` and import them on another machine; a bare cue sheet imports too. Sheets live in this browser only (and are lost if site data is cleared), so export what matters. The voiceover is not saved with a sheet; load it again.

### Templates dialog

two tabs, *Built-in* and *Yours*, each with its count (Built-in counts only the ones you have not hidden). *Built-in* has group chips (*All*, *LUKSO*, *Music*, *General*) and keeps the *Hidden* list at the bottom; *Yours* has the *Add template* button. Both tabs have a search box that looks for every word you type in the template's name or description, in any order. Six cards show at a time and *Show more* adds six more. The dialog remembers the last tab you used (in this browser only); the chip and the search start fresh each time it opens. The list logic is in `src/studio/templateList.js`, so it is tested without a browser.

## Export

### Deterministic Frames, 1080×1920 @ 30fps MP4 Export

Frame-by-frame offscreen rendering via Three.js and Mediabunny with optional AAC audio muxing—no cloud render server required. Rendered frames are identical run to run (the encoded bytes can differ slightly, as H.264 encoders aren't bit-exact). High-profile H.264 (with automatic fallback), cancelable, and the voiceover is trimmed or silence-padded to the clip length.

### Batch export

**Batch export** (in the sheet bar) lists your saved sheets. Tick the ones you want, press **Export selected**, and each is rendered to its own 1080×1920 MP4 in turn, using that sheet's own accent colour. When done, download each file, or all of them as one ZIP. Sheets with errors are greyed out. Failures are listed per sheet and don't stop the rest; **Cancel** stops after the current frame. Voiceovers are not saved with sheets, so audio is off by default; tick the box to add the currently loaded voiceover to every clip. Up to 25 sheets at a time. Finished clips are held in memory until you close the page, so do a few at a time on a phone. Keep the tab in front while it runs.

### Wide video

The **Format** row switches a sheet between vertical (1080×1920) and wide (1920×1080, for YouTube); see [Format](cue-sheet.md#format). Vertical is the default, and the sections below give its numbers.

The music rigs have their own wide layouts: instruments get longer (keyboard, equaliser, mixer, timeline, tuner and scope screens) or gain a second half beside them (stereo speakers, decks with a mixer, side rings, extra knobs).

### Smaller file

a *Smaller file* switch next to **Export MP4** encodes the video at 5 Mbps instead of 8 (audio is not changed), and the file name ends in `-small.mp4` so you can tell it from a normal one. It is remembered in the browser, apart for vertical and wide (5 Mbps is under what YouTube recommends for 1080p, so keep the full file for uploads there), locked while an export runs, and Batch export follows it (a note in the dialog says so). A busy clip comes out about a third smaller; a simple one barely changes, because the encoder already uses less than it is allowed. The lower bitrate shows a little more blockiness in smooth backgrounds when the contrast is stretched far beyond what a viewer sees. The numbers live in `src/studio/exportSize.js`, checked by `tests/exportSize.test.js`.

### Louder voice

a *Louder voice* switch next to **Smaller file** measures your voiceover with the standard LUFS method (ITU-R BS.1770: K-weighting, 400 ms blocks, silence and pauses gated out) and, in the export only, raises it to about -16 LUFS, which is close to what social apps play at. It is on by default and remembered in the browser. It only ever raises: a voice already at or above -16 is left alone, the gain stops 1 dB below full scale (sample peak) so it cannot clip, and it never adds more than 12 dB. It is a plain volume change, so the voice sounds the same, only louder; it does not remove noise or compress the dynamics. The status line under the voiceover shows the measured level and what the export will do ("Voice -20.8 LUFS: the export is 4.8 dB louder."). The preview plays at the original level, because a plain audio element cannot go above full volume. Batch export follows the switch, and it is locked while an export runs. The maths lives in `src/studio/loudness.js`.

### Your logo in the MP4

the exported video draws the same P logo as the preview (`src/assets/p-logo.jpg`), at the same size and spot (96 px on the 1080-wide frame, centred on the brand strip in both the preview and the export), instead of a drawn P in a box. If the image cannot load, the export still finishes and uses the drawn P box. To change the logo, replace that file.
