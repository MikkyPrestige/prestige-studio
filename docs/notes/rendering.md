# Rendering notes

Why the rigs look the way they do: edge thickness, glow levels, margins and label rules. Most of these are held in place by tests, so a new rig that breaks one fails the suite. See [Adding a rig](../architecture.md#adding-a-rig) for the checklist.

## Edges and outlines

### Thick edges on outline rigs

The stage renders 1080×1920 and the preview shrinks it, where WebGL's one-pixel lines fade out. `PRISM_SPLIT`, `MONOLITH_RISE`, `CARTOGRAPHY_TRACE`, `SOCIAL_GRAPH_LINK`, `CHAMBER_SCAN`, `CROWN_HALO` and `PORTAL_TUNNEL` draw their edges 4 px thick through `rig.fatEdges(geometry)` (shared material `rig.fatWireMat`, follows the accent). New rigs that are mostly outline should use it too.

### Outlines on dark bodies

WebGL's one-pixel lines also hide the 3D shapes of rigs with dark bodies, leaving only the label cards readable. These 13 rigs avoid that: `LUKSO_NETWORK`, `UP_PROFILE_HUB`, `LSP9_VAULT_SPLIT`, `MULTICALL_BATCH`, `ASSET_RECEIVE_FLOW`, `SEED_VS_UP_COMPARE`, `KEY_MANAGER_GATE`, `RELAY_GASLESS`, `ONCHAIN_REGISTRY`, `PERMISSION_MATRIX` and `PENDULUM_SWING` use `rig.bodyEdges(geometry)` (3 px; `rig.bodyEdges(geometry, true)` for the grey "muted" version used by the locked row and the loose seed boxes). `WAVEFORM_PULSE` and `GRID_RIPPLE` have dozens of narrow bars, so they use `rig.barEdges(geometry)` (2 px) to keep them from running together. Left as they were on purpose: `DATA_MATRIX`, `NODE_IGNITE`, `CAMERA_ORBIT_PUSH`, `SIGNAL_ARC` (solid pink bodies), `ORBITAL_ATOM`, `RINGS_ASCEND`, `HOLD_RESOLVE` and `VAULT_LOCK` (glowing rings, or fine sphere wireframes meant to look delicate).

### Fuller sparse rigs

`GRAVITY_CONVERGE` (28 shards that fall into a growing glowing core), `SHATTER_SCATTER` (30 shards flying different distances) and `HELIX_SPIRAL` (40 evenly spaced nodes) are built so the frame is filled: every shard has thick edges.

## Glow and gold

### Calmer gold on big surfaces

the speaker cap, the record label and the cassette label glow at 1.4x the accent (`SURFACE_GLOW` in `src/studio/stage-constants.js`) instead of 2.4x. At 2.4x a light accent such as gold clips to a flat cream-white disc; at 1.4x it stays gold. Small lit parts (bolts, the stylus) keep the full glow.

### Calmer gold on lit shapes

cream-white clipping also affected the halo's centre disc, the prism's note gems, the lit drum pad and the LED peak segments. Three levels in `src/studio/stage-constants.js` cover it: `SURFACE_GLOW` 1.4 (big resting discs, like the halo centre), `SOLID_LIT` 1.8 (solid shapes that light on a beat: the brightest level that stays under the bloom threshold, so they stay gold) and `LIT_GLOW` 2.0 (thin lit rays and beams, which still bloom). `tintScale` shrinks these for light accents such as cyan and white so they stay under the bloom level too; gold and pink are unchanged.

### Calmer free motion rigs

The eleven motion rigs that no built-in template uses (WAVEFORM_PULSE, GRID_RIPPLE, NODE_IGNITE, SIGNAL_ARC, HELIX_SPIRAL, GRAVITY_CONVERGE, PRISM_SPLIT, SHATTER_SCATTER, PENDULUM_SWING, ORBITAL_ATOM, VAULT_LOCK) are tuned for gold and other light accents: their big lit shapes use the calmer glow levels instead of burning out to cream-white, and HELIX_SPIRAL, GRAVITY_CONVERGE and SHATTER_SCATTER keep clear of the caption area at the bottom. GRID_RIPPLE and PENDULUM_SWING fit inside the frame.

### Drum pad pattern and LED fill

the nine armed drum pads keep a dim fill so the pattern can be read between hits, and the EQ LED bars fill in a richer pink with the peak segment still the brightest. `rig.tintMat(multiplier)` gives a rig a glow material at its own brightness that follows the accent colour.

## Labels

### Labels stay in frame

A test (`tests/badgeFrame.test.js`) projects every rig's labels through its real camera shot at 9:16 and fails if any would be cut off at an edge. Six LUKSO rigs with side-by-side labels use a wider shot to fit. `GRID_RIPPLE` columns have edges and glowing caps and are seen from above, so they read on a black background.

### Readable labels

the text on rig labels is large (main label 44 px, small labels 42 px on their canvas) and the small labels are drawn about 16% larger; a long label shrinks a step at a time until it fits its box (`badgeFont` in `src/studio/rigs/badge.js`, checked by `tests/badgeFont.test.js`). The small labels cannot grow further without leaving the frame in the Universal Profile rig. GRID_RIPPLE's 49 caps use the calmer surface level instead of the full 2.4x glow, so gold stays gold on the Lift background. A label that would shrink to 32 px or less keeps all its words and goes on two lines at 36 px instead (`badgeLayout`); `tests/labelSizes.test.js` fails if any built-in LUKSO label would be drawn below 32 px. WAVEFORM_PULSE's bar tips use the same lit level as the other rigs (`tests/waveformTips.test.js`), not the full glow.

### Labels clear of the caption

`tests/captionClear.test.js` checks that no rig label sits under a three-line caption or the brand strip at the top. `KEY_MANAGER_GATE`, `RELAY_GASLESS` and `SOCIAL_GRAPH_LINK` use a shifted camera shot because a label would otherwise sit under the caption.

## Margins and music rigs

### Music rigs keep their margins

every music rig is sized so its widest moment, at full loudness too, leaves about 7% of the frame on each side. A test holds the width to that, so a new music rig cannot sit on the frame edge.

### Music rigs: microphone, keyboard, knobs, metronome, headphones

`MICROPHONE` (a condenser mic behind a pop filter; sound rings spread out and the grille bars light with the loudness), `KEYBOARD_ROLL` (a piano with a falling roll; a fixed 16-step melody, one note per beat, `params.bpm`), `SYNTH_KNOBS` (four rotary knobs with tick rings that follow the loudness, each a little behind the last), `METRONOME` (a pyramid metronome; the arm swings once per two beats, `params.bpm`) and `HEADPHONES` (ear cups whose speaker discs swell, with rings of sound). They give a lyric video a different visual for every line. All five keep to the calmer glow levels, use thick outlines only and keep the same side margins as the older music rigs.

### Music rigs: sequencer ring, DAW timeline, radio dial, DJ decks

`STEP_RING` (a 16-step sequencer ring; a hand sweeps once per bar and lights the armed steps, `params.bpm`), `DAW_TIMELINE` (four tracks of clips and a looping playhead, `params.bpm`), `RADIO_DIAL` (a tuner whose needle hunts and locks on `params.freq`, 88 to 108, default 101.0; the signal lights follow the loudness once it has locked) and `DJ_DECKS` (two platters and a crossfader, level lights per deck). `freq` is a cue setting: the validator clamps it to the FM band with a warning and the edit panel shows it as a station field.
