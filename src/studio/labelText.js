// The badge texts a tap on the preview can edit. Slot 0 is the main badge and
// slot n the n-th of the others, as the rig registers them.

import { paramSpecs } from "./paramSpecs.js";

/** `{ key, name, value, placeholder, max }` for one label of a cue, or null when it cannot be edited. */
export function labelField(cue, slot) {
  const fields = paramSpecs(cue?.action)?.fields ?? [];
  if (slot === 0) {
    const f = fields.find((x) => x.key === "label");
    if (!f) return null;
    const v = cue.params?.label;
    return { key: "label", name: f.label, value: typeof v === "string" ? v : "", placeholder: f.default, max: f.max };
  }
  const f = fields.find((x) => x.key === "labels");
  if (!f || !f.slots[slot - 1]) return null;
  const v = cue.params?.labels?.[slot - 1];
  return { key: "labels", name: `Badge ${slot + 1}`, value: typeof v === "string" ? v : "", placeholder: f.slots[slot - 1].default, max: f.max };
}

/** The value to write for that label: the text itself, or the whole list with one entry changed. */
export function labelValue(cue, slot, text) {
  if (slot === 0) return text;
  const slots = paramSpecs(cue.action).fields.find((x) => x.key === "labels").slots;
  return slots.map((_, i) => {
    if (i === slot - 1) return text;
    const v = cue.params?.labels?.[i];
    return typeof v === "string" ? v : "";
  });
}
