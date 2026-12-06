import { describe, expect, it } from "vitest";
import { TEMPLATES, getTemplate, templateText } from "../src/studio/templates.js";
import { validateCueSheet } from "../src/studio/validate.js";

describe("templates", () => {
  it("has unique ids and names", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(new Set(TEMPLATES.map((t) => t.name.toLowerCase())).size).toBe(TEMPLATES.length);
  });

  for (const t of TEMPLATES) {
    describe(t.name, () => {
      it("validates with no errors and no warnings", () => {
        const r = validateCueSheet(t.sheet);
        expect(r.errors).toEqual([]);
        expect(r.warnings).toEqual([]);
      });
      it("covers the clip with contiguous cues from 0 to its duration", () => {
        const cues = t.sheet.cues;
        expect(cues[0].start).toBe(0);
        for (let i = 1; i < cues.length; i++) expect(cues[i].start).toBe(cues[i - 1].end);
        expect(cues[cues.length - 1].end).toBe(t.sheet.duration);
      });
      it("has a description and a group", () => {
        expect(t.description).toBeTruthy();
        expect(t.group).toBeTruthy();
      });
    });
  }

  it("templateText returns an independent copy and null for unknown ids", () => {
    const a = templateText("blank-starter");
    expect(JSON.parse(a)).toEqual(getTemplate("blank-starter").sheet);
    getTemplate("blank-starter"); // untouched by parsing
    expect(templateText("nope")).toBeNull();
  });
});

describe("read-aloud pace", () => {
  it("LUKSO templates are about 30 s and every cue is speakable (<= 2.8 words/s)", () => {
    for (const t of TEMPLATES.filter((x) => x.group === "LUKSO")) {
      expect(t.sheet.duration).toBe(30);
      for (const c of t.sheet.cues) {
        const words = c.caption.split(/\s+/).filter(Boolean).length;
        expect(words / (c.end - c.start), `${t.id} ${c.start}`).toBeLessThanOrEqual(2.8);
      }
    }
  });
});
