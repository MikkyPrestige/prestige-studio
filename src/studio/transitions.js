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
  { id: "cut", label: "Cut", hint: "Instant, on the beat." },
]);

export const AUTO = Object.freeze({ id: "auto", label: "Auto", hint: "Follows the song's sections, or takes turns if there are none." });

export const STYLE_IDS = Object.freeze(TRANSITION_STYLES.map((s) => s.id));
export const SHEET_STYLE_IDS = Object.freeze([...STYLE_IDS, AUTO.id]);

const BY_SECTION = Object.freeze({
  intro: "black",
  verse: "fade",
  prechorus: "wipe",
  chorus: "zoom",
  bridge: "black",
  break: "slide",
  outro: "black",
});

const ROTATION = Object.freeze(["fade", "slide", "wipe", "zoom", "black"]);

/**
 * The style used to enter `cue`: its own choice, else the sheet's, else "fade".
 * `index` is the cue's place on the timeline, for the rotation.
 */
export function resolveStyle(cue, sheetStyle, index = 0) {
  if (STYLE_IDS.includes(cue?.transitionStyle)) return cue.transitionStyle;
  if (sheetStyle === AUTO.id) {
    return Object.hasOwn(BY_SECTION, cue?.section) ? BY_SECTION[cue.section] : ROTATION[Math.max(0, index - 1) % ROTATION.length];
  }
  return STYLE_IDS.includes(sheetStyle) ? sheetStyle : "fade";
}
