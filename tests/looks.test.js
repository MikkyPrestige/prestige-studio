import { describe, expect, it } from "vitest";
import { BACKGROUND_CHOICES, BACKGROUNDS, backgroundAt } from "../src/studio/background.js";
import { ACCENT_SWATCHES, GOOD_RATIO, OK_RATIO, accentFit, autoAccent, backgroundGroup, levelOf, suggestable } from "../src/studio/looks.js";
import { TEMPLATES } from "../src/studio/templates.js";

const hex = (id) => ACCENT_SWATCHES.find((s) => s.id === id).hex;
const PINK = hex("pink");
// The background's own colour where the rig sits, as an accent: it cannot be seen against itself.
const sameAsBackground = (id) => "#" + (backgroundAt(id, "#FF2975", 0.5, 0.44) || [5 / 255, 5 / 255, 7 / 255]).map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("");
const ids = (group) => BACKGROUND_CHOICES.filter((b) => b.group === group).map((b) => b.id);

describe("levels", () => {
  it("good from 3.0, ok from 1.9, low below", () => {
    expect([GOOD_RATIO, OK_RATIO]).toEqual([3.0, 1.9]);
    expect(levelOf(3)).toBe("good");
    expect(levelOf(2.99)).toBe("ok");
    expect(levelOf(1.9)).toBe("ok");
    expect(levelOf(1.89)).toBe("low");
    expect(levelOf(GOOD_RATIO)).toBe("good");
    expect(levelOf(GOOD_RATIO - 0.01)).toBe("ok");
    expect(levelOf(OK_RATIO)).toBe("ok");
    expect(levelOf(OK_RATIO - 0.01)).toBe("low");
    expect(levelOf(1)).toBe("low");
  });
});

describe("backgroundGroup", () => {
  it("names the picker group, and treats anything unknown as Basic", () => {
    for (const id of ["void", "lift", "bright"]) expect(backgroundGroup(id)).toBe("Basic");
    expect(backgroundGroup("dusk")).toBe("LUKSO");
    expect(backgroundGroup("velvet")).toBe("LUKSO");
    expect(backgroundGroup("forest")).toBe("Music");
    expect(backgroundGroup("copper")).toBe("Music");
    expect(backgroundGroup("nope")).toBe("Basic");
    expect(backgroundGroup(undefined)).toBe("Basic");
  });
});

describe("accentFit", () => {
  it("is null for something that is not a colour", () => {
    expect(accentFit("dusk", "pink")).toBeNull();
    expect(accentFit("dusk", undefined)).toBeNull();
    expect(accentFit("dusk", "#12345")).toBeNull();
  });

  it("calls every swatch good on the plain dark background", () => {
    for (const s of ACCENT_SWATCHES) expect(accentFit("void", s.hex).level, s.id).toBe("good");
  });

  it("rates pink on Dusk as ok and on Velvet as good, so good is not handed out too easily", () => {
    expect(accentFit("dusk", PINK).level).toBe("ok");
    expect(accentFit("velvet", PINK).level).toBe("good");
  });

  it("flags pink on Bright, and no other swatch there", () => {
    expect(accentFit("bright", PINK).level).toBe("low");
    for (const id of ["gold", "cyan", "ivory"]) expect(accentFit("bright", hex(id)).level, id).toBe("good");
  });

  it("ignores the case of the colour, and an unknown background reads as Dark", () => {
    expect(accentFit("dusk", PINK.toLowerCase())).toEqual(accentFit("dusk", PINK));
    expect(accentFit("nope", PINK)).toEqual(accentFit("void", PINK));
  });

  it("calls an accent as dark as the background low", () => {
    for (const bg of BACKGROUNDS.filter((b) => b !== "lift" && b !== "bright")) expect(accentFit(bg, sameAsBackground(bg)).level, bg).toBe("low");
  });

  it("never flags a built-in template's own colours", () => {
    for (const t of TEMPLATES) {
      const f = accentFit(t.sheet.background ?? "void", t.sheet.accent);
      expect(f, t.id).not.toBeNull();
      expect(f.level, `${t.id}: ${t.sheet.background} with ${t.sheet.accent}`).not.toBe("low");
    }
  });

  it("gives ivory the best ratio on every background", () => {
    for (const b of BACKGROUNDS) {
      const best = Math.max(...ACCENT_SWATCHES.map((s) => accentFit(b, s.hex).ratio));
      expect(accentFit(b, hex("ivory")).ratio, b).toBe(best);
    }
  });
});

describe("suggestable", () => {
  it("allows pink only on the LUKSO backgrounds", () => {
    const pink = ACCENT_SWATCHES[0];
    for (const id of ids("LUKSO")) expect(suggestable(id, pink), id).toBe(true);
    for (const id of [...ids("Basic"), ...ids("Music")]) expect(suggestable(id, pink), id).toBe(false);
    for (const s of ACCENT_SWATCHES.slice(1)) for (const b of BACKGROUNDS) expect(suggestable(b, s), `${s.id} ${b}`).toBe(true);
  });
});

describe("autoAccent", () => {
  it("keeps an accent that reads, and says so", () => {
    const r = autoAccent("dusk", PINK);
    expect(r).toMatchObject({ accent: PINK, name: "Pink", changed: false });
    expect(r.text).toBe("Pink already reads fine on Dusk.");
  });

  it("moves pink off Bright to a colour that reads, and says why", () => {
    const r = autoAccent("bright", PINK);
    expect(r.changed).toBe(true);
    expect(r.accent).toBe(hex("cyan"));
    expect(r.text).toBe("Switched to Cyan. Pink was hard to see on Bright.");
  });

  it("never leaves pink on a Music background, whatever the contrast, and goes to gold", () => {
    for (const id of ids("Music")) {
      const r = autoAccent(id, PINK.toLowerCase());
      expect(r.changed, id).toBe(true);
      expect(r.accent, id).toBe(hex("gold"));
      expect(r.text, id).toBe("Switched to Gold. Pink is for LUKSO clips.");
    }
  });

  it("never suggests pink outside LUKSO, from any starting accent", () => {
    const starts = [...ACCENT_SWATCHES.map((s) => s.hex), "#0A0A18", "#ffffff", "#888888", ...BACKGROUNDS.map(sameAsBackground)];
    for (const id of [...ids("Basic"), ...ids("Music")]) {
      for (const cur of starts) {
        const r = autoAccent(id, cur);
        if (r.changed) expect(r.accent.toLowerCase(), `${id} from ${cur}`).not.toBe(PINK.toLowerCase());
      }
    }
  });

  it("leaves a pink accent alone on Dark, Lift and every LUKSO background", () => {
    for (const id of ["void", "lift", ...ids("LUKSO")]) expect(autoAccent(id, PINK).changed, id).toBe(false);
  });

  it("keeps gold, cyan and ivory on the music backgrounds", () => {
    for (const id of ids("Music")) for (const s of ACCENT_SWATCHES.slice(1)) expect(autoAccent(id, s.hex).changed, `${id} ${s.id}`).toBe(false);
  });

  it("tries the group's own colour first when the accent cannot be seen: pink on LUKSO, gold on Music", () => {
    expect(autoAccent("dusk", sameAsBackground("dusk")).accent).toBe(PINK);
    expect(autoAccent("forest", sameAsBackground("forest")).accent).toBe(hex("gold"));
  });

  it("keeps a custom colour that reads, and replaces one that does not", () => {
    expect(autoAccent("dusk", "#88CCFF")).toMatchObject({ accent: "#88CCFF", changed: false, name: "Your colour" });
    const r = autoAccent("void", sameAsBackground("void"));
    expect(r.changed).toBe(true);
    expect(accentFit("void", r.accent).level).toBe("good");
  });

  it("always lands on something that is not low when such a colour exists", () => {
    for (const id of BACKGROUNDS) {
      for (const cur of [sameAsBackground(id), PINK, hex("gold")]) {
        const r = autoAccent(id, cur);
        if (r.changed) expect(accentFit(id, r.accent).level, `${id} from ${cur}`).not.toBe("low");
      }
    }
  });

  it("copes with an accent that is not a colour", () => {
    const r = autoAccent("dusk", "pink");
    expect(r.changed).toBe(true);
    expect(accentFit("dusk", r.accent)).not.toBeNull();
    expect(r.text).toMatch(/^Switched to /);
  });
});
