// The "paste your script" route for languages the speech models cannot caption
// reliably (Igbo, Yoruba). The person pastes what they said, one line for each
// cue, and the lines are placed using the pauses in the recording, the same
// way "Time to voiceover" finds cue changes. No model runs. Pure.

import { LEAD_SEC, MIN_CUE_SEC, proposeStarts } from "./voTiming.js";

export const MAX_SCRIPT_LINES = 60;
export const MAX_LINE_CHARS = 300; // the same limit as an edited caption line

/** The non-empty lines of a pasted script, trimmed, in order. */
export function scriptLines(text) {
  return String(text ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l !== "")
    .slice(0, MAX_SCRIPT_LINES)
    .map((l) => Array.from(l).slice(0, MAX_LINE_CHARS).join(""));
}

/**
 * Phrases shaped like the recogniser's ({ text, start, end }) with each line
 * placed after the pauses of the recording. `pauses` is detectPauses().pauses.
 * A line has no word times, so its caption shows without the word highlight.
 * @returns {{ phrases: {text:string,start:number,end:number}[], found: number, filled: number }}
 */
export function scriptPhrases(lines, pauses, duration) {
  if (lines.length === 0) return { phrases: [], found: 0, filled: 0 };
  const usable = pauses.filter((p) => p.start < duration - MIN_CUE_SEC);
  const { starts, found, filled } = proposeStarts(usable, lines.length, duration);
  const phrases = lines.map((text, i) => ({
    text,
    // A cue starts LEAD_SEC before its line is spoken; the line starts there.
    start: i === 0 ? 0 : Math.round((starts[i] + LEAD_SEC) * 100) / 100,
    end: i + 1 < lines.length ? Math.round((starts[i + 1] + LEAD_SEC) * 100) / 100 : duration,
  }));
  return { phrases, found, filled };
}
