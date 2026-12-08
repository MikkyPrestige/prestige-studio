// Two lines of text that used to be fixed strings and went stale. No DOM.

export const RECOVERED_TAIL = "Your previous text is kept under My sheets → Recovered, and Undo replace brings it back.";
export const UNDO_TAIL = "Undo replace brings back what was there.";

/**
 * What to say after a sheet replaces the editor's text. `kept` is true only
 * when the old text was really saved as a Recovered copy; when nothing was
 * lost (untouched starter text, or the same sheet) there is no copy to point to.
 */
export function loadedNote(what, kept) {
  return `${what} ${kept ? RECOVERED_TAIL : UNDO_TAIL}`;
}

/** The status line at start-up, with the real number of rigs. */
export function readyNote(rigCount) {
  return `Ready — ${rigCount} rig${rigCount === 1 ? "" : "s"} & voiceover sync active`;
}

/**
 * True when `text` is starter text nobody has worked on: the default sheet, a
 * built-in template, or one of the user's own templates, exactly as loaded.
 * Replacing that loses nothing, so no "Recovered" copy is made for it.
 * @param {string[]} starters  the texts that count as starter text
 */
export function isStarterText(text, starters) {
  return starters.includes(text);
}
