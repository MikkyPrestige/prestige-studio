// Problem lines in everyday words, for the Simple view. Only the "where" part
// changes ("Cue #2 (X) · params.speed" becomes "Cue 2 (X) · Speed"); the message
// after it is the validator's own (what formatProblem in validate.js gives). No DOM.

import { paramSpecs } from "./paramSpecs.js";

const SHEET_FIELDS = {
  title: "Title",
  accent: "Accent colour",
  duration: "Clip length",
  transition: "Transition length",
  transitionStyle: "Transition",
  captionY: "Caption height",
  captionHighlight: "Word highlight",
  captionStyle: "Caption style",
  background: "Background",
  logo: "Logo",
  audioStart: "Audio start",
  brand: "Prestige tag",
  format: "Format",
  cues: "Cues",
};

const CUE_FIELDS = {
  start: "Start",
  end: "End",
  action: "Rig",
  caption: "Caption",
  wordStarts: "Word timing",
  params: "Settings",
};

/** A field path in words: "params.speed" -> "Speed". Unknown fields come back as they are. */
export function plainField(field, action) {
  if (typeof field !== "string" || field === "") return "";
  const m = /^params\.([A-Za-z]+)(.*)$/.exec(field);
  if (m) {
    const spec = paramSpecs(action)?.fields.find((f) => f.key === m[1]);
    const name = spec?.label ?? { label: "Main badge", labels: "Other badges", transition: "Transition length" }[m[1]] ?? m[1];
    return name + m[2];
  }
  return CUE_FIELDS[field] ?? field;
}

/** formatProblem, with the "where" part in words. */
export function plainProblem(p) {
  if (!p || typeof p !== "object") return "";
  const where = p.cue
    ? `Cue ${p.cue}${p.action ? ` (${p.action})` : ""}${p.field ? ` · ${plainField(p.field, p.action)}` : ""}`
    : p.field
      ? `Sheet · ${SHEET_FIELDS[p.field] ?? p.field}`
      : "";
  return where ? `${where}: ${p.message}` : p.message;
}
