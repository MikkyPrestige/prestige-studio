// The sheet the "Add template" button opens: a small valid sheet to rewrite and
// then save as a template. No DOM.

export const NEW_TEMPLATE_SHEET = {
  title: "New template",
  accent: "#FF2975",
  duration: 5,
  cues: [
    { start: 0, end: 2.5, action: "MONOLITH_RISE", caption: "First line." },
    { start: 2.5, end: 5, action: "MONOLITH_RISE", caption: "Second line." },
  ],
};

/** The text as the editor shows it (same layout as every other sheet). */
export function newTemplateText() {
  return JSON.stringify(NEW_TEMPLATE_SHEET, null, 2);
}
