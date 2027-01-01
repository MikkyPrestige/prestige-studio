// The ways one cue can hand over to the next. "fade" (a crossfade) is what a
// sheet with no choice gets. "auto" is a sheet-level choice that picks a style
// per cue: by song section on Song builder sheets, otherwise in a fixed rotation.
// Pure: the same cue and position always give the same style.

export const TRANSITION_STYLES = Object.freeze([
  { id: "fade", label: "Crossfade", hint: "One rig dissolves into the next." },
  { id: "black", label: "Fade through black", hint: "Fade out, then fade in." },
  { id: "slide", label: "Slide", hint: "The new rig pushes the old one off." },
  { id: "zoom", label: "Zoom punch", hint: "A quick push in on the change." },
  { id: "wipe", label: "Wipe", hint: "A line sweeps across and reveals the next rig." },
  { id: "flash", label: "Flash", hint: "A soft burst of accent light hides the swap." },
  { id: "iris", label: "Iris", hint: "A circle opens on the next rig." },
  { id: "glitch", label: "Glitch", hint: "Torn slices and split colour." },
  { id: "pixelate", label: "Pixelate", hint: "Breaks into blocks and rebuilds." },
  { id: "whip", label: "Whip up", hint: "A fast, blurred pan upward." },
  { id: "zoomin", label: "Zoom in", hint: "The next rig rushes up from far away." },
  { id: "blinds", label: "Blinds", hint: "Slats open onto the next rig." },
  { id: "doors", label: "Split doors", hint: "The picture parts in the middle." },
  { id: "flip", label: "Tile flip", hint: "Tiles turn over from corner to corner." },
  { id: "spin", label: "Spin", hint: "Whirls up, swaps and settles." },
  { id: "ripple", label: "Ripple", hint: "A ring spreads out and leaves the next rig behind." },
  { id: "clock", label: "Clock sweep", hint: "A lit hand wipes once round." },
  { id: "confetti", label: "Confetti drop", hint: "The next rig falls in under a shower of paper." },
  { id: "tilt", label: "Tilt snap", hint: "The frame leans over and snaps back on the next rig." },
  { id: "ink", label: "Ink flow", hint: "The next rig bleeds in along a flowing edge." },
  { id: "leak", label: "Light leak", hint: "A warm band of light drifts across the change." },
  { id: "bloom", label: "Slow bloom", hint: "The picture softens into glow and clears again." },
  { id: "cut", label: "Cut", hint: "Instant, on the beat." },
]);

// A crossfade keeps the usual half second. The other styles move something
// across the frame, so they get longer unless a length is set.
export const STYLED_SEC = 0.8;

/** Progress through a styled transition: a gentle start and end, never much faster than average in between. */
export const easeSine = (k) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, k)));

export const AUTO = Object.freeze({ id: "auto", label: "Auto", hint: "Follows the song's sections, or takes turns if there are none." });

export const STYLE_IDS = Object.freeze(TRANSITION_STYLES.map((s) => s.id));
export const SHEET_STYLE_IDS = Object.freeze([...STYLE_IDS, AUTO.id]);

// Sections take turns among their styles, so a long verse does not repeat one move.
const BY_SECTION = Object.freeze({
  intro: ["black", "zoomin"],
  verse: ["fade", "slide", "blinds"],
  prechorus: ["wipe", "iris", "clock"],
  chorus: ["zoom", "flash", "zoomin"],
  bridge: ["pixelate", "ripple"],
  break: ["whip", "glitch", "spin", "flip"],
  outro: ["black", "doors", "confetti"],
});

const ROTATION = Object.freeze(["fade", "slide", "wipe", "zoom", "black", "iris", "whip", "flash", "glitch", "pixelate", "zoomin", "blinds", "doors", "flip", "spin", "ripple", "clock", "confetti", "tilt", "ink", "leak", "bloom"]);

/**
 * The style used to enter `cue`: its own choice, else the sheet's, else "fade".
 * `index` is the cue's place on the timeline, for the rotation.
 */
export function resolveStyle(cue, sheetStyle, index = 0) {
  if (STYLE_IDS.includes(cue?.transitionStyle)) return cue.transitionStyle;
  if (sheetStyle === AUTO.id) {
    if (!Object.hasOwn(BY_SECTION, cue?.section)) return ROTATION[Math.max(0, index - 1) % ROTATION.length];
    const choices = BY_SECTION[cue.section];
    return choices[Math.max(0, index) % choices.length];
  }
  return STYLE_IDS.includes(sheetStyle) ? sheetStyle : "fade";
}
