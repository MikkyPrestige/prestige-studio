import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NEW_TEMPLATE_SHEET, newTemplateText } from "../src/studio/newSheet.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { DEFAULT_CUE_SHEET } from "../src/studio/schema.js";
import { TEMPLATES, templateText } from "../src/studio/templates.js";

describe("the sheet Add template opens", () => {
  it("is valid with no errors and no warnings", () => {
    const r = validateCueSheet(newTemplateText());
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it("has cues that run from 0 to its length with no gap, so Add cue and the panel work on it", () => {
    const { cues, duration } = NEW_TEMPLATE_SHEET;
    expect(cues[0].start).toBe(0);
    for (let i = 1; i < cues.length; i++) expect(cues[i].start).toBe(cues[i - 1].end);
    expect(cues.at(-1).end).toBe(duration);
  });
  it("is laid out like every other sheet in the editor", () => {
    expect(newTemplateText()).toBe(JSON.stringify(JSON.parse(newTemplateText()), null, 2));
  });
  it("is not one of the built-in templates or the default sheet (so it is its own starting point)", () => {
    expect(newTemplateText()).not.toBe(JSON.stringify(DEFAULT_CUE_SHEET, null, 2));
    for (const t of TEMPLATES) expect(newTemplateText()).not.toBe(templateText(t.id));
  });
  it("returns a fresh text each time", () => {
    expect(newTemplateText()).toBe(newTemplateText());
  });
});

// The dialog needs a real DOM, so the wiring is checked in the browser. These scans
// keep the pieces that make it work from being taken out by accident.
describe("the Templates dialog wiring", () => {
  const src = readFileSync(new URL("../src/ui/sheet-library.js", import.meta.url), "utf8");
  it("has an Add template button that opens the new sheet through replaceEditor", () => {
    expect(src).toMatch(/btn\("Add template", addTemplate/);
    expect(src).toMatch(/replaceEditor\(newTemplateText\(\)/);
  });
  it("Save as starts with the template box ticked only after Add template", () => {
    expect(src).toMatch(/ticked: templateDraft/);
    expect(src).toMatch(/tplCheck\.checked = withTemplate && ticked/);
    expect(src).toMatch(/if \(ok\) templateDraft = true/);
  });
  it("any other replacement of the editor, and a save, clear that", () => {
    expect(src).toMatch(/function replaceEditor\(text, next, message\) \{\s*\n\s*templateDraft = false;/);
    expect(src).toMatch(/templateDraft = false;\s*\n\s*current = \{ id: r\.id/);
  });
  it("an untouched new template sheet is starter text, not work to keep", () => {
    expect(src).toMatch(/newTemplateText\(\),\s*\n\s*\.\.\.TEMPLATES/);
  });
});
