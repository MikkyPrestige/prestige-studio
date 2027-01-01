import { describe, expect, it } from "vitest";
import { LOOK_GROUPS, SONG_LOOKS, applyLook, lookById, orderSets, pickLook } from "../src/studio/songLooks.js";
import { createSongDraft } from "../src/studio/songDraft.js";
import * as THREE from "three";
import { DEFAULT_SETS, buildSong, parseSong, timeLines } from "../src/studio/songBuild.js";
import { accentStatus } from "../src/studio/looks.js";
import { CHORUS_PALETTES, PALETTES, VERSE_PALETTES } from "../src/studio/palettes.js";
import { BACKGROUNDS, accentBlend, isPalette, luminance, paletteAt, resolveBackground } from "../src/studio/background.js";
import { PrestigeStage } from "../src/studio/stage.js";
import { applySheetField } from "../src/studio/sheetEdit.js";
import { FONT_IDS } from "../src/studio/fonts.js";
import { STYLE_IDS } from "../src/studio/transitions.js";
import { validateCueSheet } from "../src/studio/validate.js";

const store = (first) => {
  const m = new Map(first ? [["prestige-studio/song-builder", JSON.stringify(first)]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
const counter = () => { let n = 0.13; return () => (n = (n * 9301 + 0.49297) % 1); };

describe("song looks", () => {
  it("are built from things that exist, with accents that read", () => {
    for (const l of SONG_LOOKS) {
      expect(PALETTES[l.background].group, l.id).toBe(l.group);
      expect(FONT_IDS, l.id).toContain(l.font);
      expect(STYLE_IDS, l.id).toContain(l.transition);
      expect(accentStatus(l.background, l.accent).level, l.id).toBe("good");
    }
    expect(new Set(SONG_LOOKS.map((l) => l.id)).size).toBe(SONG_LOOKS.length);
  });

  it("never pick the current look or a recently built one", () => {
    for (const group of LOOK_GROUPS) {
      const all = SONG_LOOKS.filter((l) => l.group === group).map((l) => l.id);
      const recent = all.slice(0, Math.floor(all.length / 2));
      const current = all[all.length - 1];
      for (let r = 0; r < 1; r += 0.05) {
        const got = pickLook(group, recent, current, () => r);
        expect(got.group).toBe(group);
        expect([...recent, current]).not.toContain(got.id);
      }
    }
  });

  it("dress a sheet that the validator accepts, and clear an old size", () => {
    const base = { title: "x", accent: "#FFFFFF", duration: 5, captionSize: 140, cues: [{ start: 0, end: 5, action: "VINYL_RECORD" }] };
    for (const l of SONG_LOOKS) {
      const sheet = applyLook(base, l);
      expect(sheet).toMatchObject({ background: l.background, accent: l.accent, captionFont: l.font, transitionStyle: l.transition });
      expect(sheet.captionSize).toBe(l.size === 100 ? undefined : l.size);
      const result = validateCueSheet(JSON.stringify(sheet));
      expect(result.errors ?? [], l.id).toEqual([]);
      expect(result.warnings ?? [], l.id).toEqual([]);
    }
    expect(applyLook(base, null)).toBe(base);
  });

  it("carry through a build", () => {
    const song = parseSong("[Verse]\none line here");
    const look = lookById("voltage");
    const { sheet } = buildSong(applyLook({ title: "x" }, look), song, timeLines(song.lines, [], 20), 20);
    expect(sheet).toMatchObject({ background: "azure", captionFont: "montserrat", transitionStyle: "whip" });
  });
});

describe("rig order", () => {
  it("is as given for seed 0 and a reordering of the same rigs otherwise", () => {
    expect(orderSets(DEFAULT_SETS)).toEqual(DEFAULT_SETS);
    const a = orderSets(DEFAULT_SETS, {}, 5);
    expect(a).toEqual(orderSets(DEFAULT_SETS, {}, 5));
    expect(a).not.toEqual(DEFAULT_SETS);
    for (const [kind, list] of Object.entries(DEFAULT_SETS)) expect([...a[kind]].sort()).toEqual([...list].sort());
  });

  it("keeps a hand pick in its place without repeating it", () => {
    for (let seed = 1; seed < 60; seed++) {
      const sets = orderSets(DEFAULT_SETS, { chorus: { 1: "STAGE_LIGHTS" }, verse: { 0: "METRONOME" } }, seed);
      expect(sets.chorus[1]).toBe("STAGE_LIGHTS");
      expect(sets.chorus.filter((id) => id === "STAGE_LIGHTS")).toHaveLength(1);
      expect(sets.verse[0]).toBe("METRONOME");
      expect(new Set(sets.verse).size).toBe(sets.verse.length);
    }
  });
});

describe("the draft's look", () => {
  it("stays for one song, through a reload, and changes for the next", () => {
    const s = store();
    const random = counter();
    const a = createSongDraft(s, random);
    a.useSong("x.wav", 60);
    const first = a.look;
    const sets = a.sets;
    a.markBuilt();
    const b = createSongDraft(s, random);
    b.useSong("x.wav", 60);
    expect(b.look).toBe(first);
    expect(b.sets).toEqual(sets);
    b.useSong("y.wav", 60);
    expect(b.look).not.toBe(first);
    expect(b.sets).not.toEqual(sets);
  });

  it("shuffles to another look and order but keeps hand picks", () => {
    const d = createSongDraft(store(), counter());
    d.useSong("x.wav", 60);
    d.setRig("chorus", 2, "METRONOME");
    for (let i = 0; i < 20; i++) {
      const before = d.look;
      const sets = d.sets;
      d.shuffle();
      expect(d.look).not.toBe(before);
      expect(d.sets).not.toEqual(sets);
      expect(d.sets.chorus[2]).toBe("METRONOME");
    }
  });

  it("offers Music by default, LUKSO on request, or the sheet's own", () => {
    const d = createSongDraft(store(), counter());
    d.useSong("x.wav", 60);
    expect(d.look.group).toBe("Music");
    const music = d.look;
    d.setLookSet("LUKSO");
    expect(d.look.group).toBe("LUKSO");
    d.setLookSet("keep");
    expect(d.look).toBeNull();
    d.setLookSet("Music");
    expect(d.look).toBe(music);
    d.setLookSet("LUKSO");
    d.useSong("y.wav", 60);
    expect(d.lookSet).toBe("Music");
  });

  it("reads rigs saved as whole lists", () => {
    const d = createSongDraft(store({ sets: { chorus: ["METRONOME", ...DEFAULT_SETS.chorus.slice(1)] } }), counter());
    d.useSong("x.wav", 60);
    expect(d.sets.chorus[0]).toBe("METRONOME");
    d.shuffle();
    expect(d.sets.chorus[0]).toBe("METRONOME");
  });
});

describe("chorus backgrounds", () => {
  it("every look has one that differs from its background and keeps the accent readable", () => {
    for (const l of SONG_LOOKS) {
      expect(isPalette(l.chorus), l.id).toBe(true);
      expect(l.chorus, l.id).not.toBe(l.background);
      expect(accentBlend(l.chorus, l.accent).blends, l.id).toBe(false);
    }
  });
  it("a swapped chorus stays in the look's own group", () => {
    for (const l of SONG_LOOKS.filter((x) => !x.chorus.endsWith("-lift"))) expect(PALETTES[l.chorus].group, l.id).toBe(l.group);
  });
  it("a lifted chorus is lighter than its background, and stays out of the picker", () => {
    const mean = (id) => [0.1, 0.5, 0.9].reduce((sum, v) => sum + luminance(paletteAt(id, 0.5, v)), 0);
    for (const [id, pal] of Object.entries(CHORUS_PALETTES)) {
      expect(mean(id), id).toBeGreaterThan(mean(id.replace("-lift", "")));
      expect(pal.group, id).toBe(PALETTES[id.replace("-lift", "")].group);
      expect(BACKGROUNDS, id).not.toContain(id);
      expect(resolveBackground(id), id).toBe(id);
    }
  });
  const song = parseSong("[Verse]\none\n[Chorus]\ntwo\nthree\n[Verse]\nfour");
  const times = [1, 6, 14, 22].map((start) => ({ start, end: start + 2, source: "tap" }));
  const built = () => buildSong({ accent: "#D4AF37", background: "forest" }, song, times, 30, { chorusBackground: "copper" });
  it("goes on the chorus lines and the pause inside the chorus, and nowhere else", () => {
    const { cues } = built().sheet;
    const on = cues.filter((c) => c.background === "copper");
    expect(on.filter((c) => c.caption).map((c) => c.caption)).toEqual(["TWO", "THREE"]);
    expect(on.some((c) => !c.caption)).toBe(true);
    expect(cues.filter((c) => c.section === "verse" && c.background)).toEqual([]);
    for (const c of on) expect(c.start >= 5 && c.end <= 18, `${c.start}-${c.end}`).toBe(true);
  });
  it("survives validation, and a made-up one is dropped with a warning", () => {
    const { sheet } = built();
    const ok = validateCueSheet(JSON.stringify(sheet));
    expect([...ok.errors, ...ok.warnings]).toEqual([]);
    expect(ok.sheet.cues.filter((c) => c.background === "copper").length).toBeGreaterThan(1);
    sheet.cues[0].background = "coper";
    const bad = validateCueSheet(JSON.stringify(sheet));
    expect(bad.warnings.map((p) => p.field)).toEqual(["background"]);
    expect(bad.sheet.cues[0].background).toBeUndefined();
  });
  it("a background picked for the sheet replaces the cues' own", () => {
    const out = applySheetField(JSON.stringify(built().sheet), "background", "ocean");
    const sheet = JSON.parse(out.text);
    expect(sheet.background).toBe("ocean");
    expect(sheet.cues.filter((c) => c.background)).toEqual([]);
  });
});

describe("the stage behind a cue with its own background", () => {
  const stage = () => {
    const s = Object.create(PrestigeStage.prototype);
    s.scene = { background: new THREE.Color("#050507"), fog: new THREE.FogExp2("#050507", 0.03) };
    s.camera = { zoom: 1, updateProjectionMatrix() {} };
    s.renderer = { setRenderTarget() {}, render: () => s.seen.push(s.scene.background) };
    s.composer = { render: () => s.seen.push(s.scene.background) };
    s.actionRig = { applyCue() {} };
    s.mixPass = { uniforms: { uMix: {}, uMode: {}, uEdge: { value: { copy() {} } }, uAspect: {} } };
    s.bloomPass = {};
    s.seen = [];
    return s;
  };
  const plain = { start: 0, end: 4, action: "HEADPHONES" };
  const own = { ...plain, background: "copper" };
  it("wears it for that cue, returns to the sheet's, and reuses the textures", () => {
    const s = stage();
    s.setBackground("forest", "#D4AF37");
    const forest = s.scene.background;
    s.renderAt(1, own);
    s.renderAt(1, plain);
    s.renderAt(1, own);
    expect(s.seen[0]).not.toBe(forest);
    expect(s.seen[1]).toBe(forest);
    expect(s.seen[2]).toBe(s.seen[0]);
  });
  it("draws each side of a crossfade on its own background", () => {
    const s = stage();
    s.setBackground("forest", "#D4AF37");
    const forest = s.scene.background;
    s.renderAt(1, own, null, null, { from: plain, k: 0.5 });
    expect(s.seen[0]).toBe(forest);
    expect(s.seen[1]).not.toBe(forest);
  });
});

describe("a background for each part of the song", () => {
  const mean = (id) => [0.1, 0.5, 0.9].reduce((sum, v) => sum + luminance(paletteAt(id, 0.5, v)), 0);

  it("every look has three that differ and keep the accent readable", () => {
    for (const l of SONG_LOOKS) {
      expect(new Set([l.verse, l.chorus, l.rest]).size, l.id).toBe(3);
      for (const id of [l.verse, l.chorus, l.rest]) {
        expect(isPalette(id), `${l.id} ${id}`).toBe(true);
        expect(accentStatus(id, l.accent).level, `${l.id} ${id}`).toBe("good");
        expect(accentBlend(id, l.accent).blends, `${l.id} ${id}`).toBe(false);
      }
      expect(PALETTES[l.rest].group, l.id).toBe(l.group);
    }
  });

  it("makes a deeper verse darker, and keeps it out of the picker", () => {
    for (const id of Object.keys(VERSE_PALETTES)) {
      expect(mean(id), id).toBeLessThan(mean(id.replace("-deep", "")));
      expect(BACKGROUNDS, id).not.toContain(id);
    }
  });

  it("is what the builder puts on verses, choruses and instrumentals", () => {
    const song = parseSong("[Verse]\none\n[Chorus]\ntwo\n[Verse]\nthree");
    const times = [12, 16, 20].map((start) => ({ start, end: start + 2, source: "tap" }));
    const { sheet } = buildSong({ background: "cobalt" }, song, times, 40, { verseBackground: "cobalt-deep", chorusBackground: "cobalt-lift", restBackground: "midnight" });
    for (const c of sheet.cues) {
      const want = !c.caption ? "midnight" : c.section === "chorus" ? "cobalt-lift" : "cobalt-deep";
      expect(c.background, `${c.start} ${c.caption}`).toBe(want);
    }
    expect(sheet.cues.some((c) => !c.caption)).toBe(true);
    const checked = validateCueSheet(JSON.stringify(sheet));
    expect([...checked.errors, ...checked.warnings]).toEqual([]);
  });
});
