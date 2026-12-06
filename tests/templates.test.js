import { describe, expect, it } from "vitest";
import { TEMPLATES, getTemplate, templateText } from "../src/studio/templates.js";
import { BRAND_PALETTE } from "../src/studio/schema.js";
import { ACTION_REGISTRY } from "../src/studio/actions.js";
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

describe("music templates", () => {
  const music = TEMPLATES.filter((x) => x.group === "Music");
  it("there are three, and the set is ten in all", () => {
    expect(music.map((t) => t.id)).toEqual(["track-teaser", "lyric-video", "release-announcement"]);
    expect(TEMPLATES).toHaveLength(10);
  });
  it("are gold (pink is kept for LUKSO) and use only music rigs", () => {
    for (const t of music) {
      expect(t.sheet.accent, t.id).toBe(BRAND_PALETTE.gold);
      for (const c of t.sheet.cues) expect(ACTION_REGISTRY[c.action].category, `${t.id} ${c.action}`).toBe("music");
    }
  });
  it("do not share a rig with each other, so each has its own look", () => {
    const seen = new Map();
    for (const t of music) {
      for (const a of new Set(t.sheet.cues.map((c) => c.action))) {
        expect(seen.has(a), `${a} is in ${seen.get(a)} and ${t.id}`).toBe(false);
        seen.set(a, t.id);
      }
    }
  });
  it("the lyric video uses the lyric caption style and the others the box", () => {
    expect(getTemplate("lyric-video").sheet.captionStyle).toBe("lyric");
    expect(getTemplate("track-teaser").sheet.captionStyle).toBeUndefined();
    expect(getTemplate("release-announcement").sheet.captionStyle).toBeUndefined();
  });
  it("never mention a place or nationality", () => {
    const text = JSON.stringify(music).toLowerCase();
    for (const w of ["nigeria", "nigerian", "lagos", "africa", "african", "naija"]) expect(text).not.toContain(w);
  });
});
