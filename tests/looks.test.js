import { describe, expect, it } from "vitest";
import { BACKGROUND_CHOICES, BACKGROUNDS, backgroundAt, parseHex } from "../src/studio/background.js";
import {
  ACCENT_GROUPS,
  ACCENT_SWATCHES,
  CHECKED_PALETTES,
  HARD_ON,
  accentNote,
  accentStatus,
  autoAccent,
  backgroundFingerprint,
  backgroundGroup,
  suggestable,
} from "../src/studio/looks.js";
import { TEMPLATES } from "../src/studio/templates.js";

const hex = (id) => ACCENT_SWATCHES.find((s) => s.id === id).hex;
const PINK = hex("pink");
const LUKSO_ONLY = ["pink", "coral", "magenta", "lavender"];
// The background's own colour where the rig sits, as an accent: it cannot be seen against itself.
const sameAsBackground = (id) => "#" + (backgroundAt(id, "#FF2975", 0.5, 0.44) || [5 / 255, 5 / 255, 7 / 255]).map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("");
const ids = (group) => BACKGROUND_CHOICES.filter((b) => b.group === group).map((b) => b.id);

describe("the accent swatches", () => {
  it("are twelve different colours in three groups, LUKSO first", () => {
    expect(ACCENT_SWATCHES.map((s) => s.id)).toEqual(["pink", "coral", "magenta", "lavender", "gold", "yellow", "orange", "lime", "mint", "sky", "cyan", "ivory"]);
    expect(new Set(ACCENT_SWATCHES.map((s) => s.hex.toLowerCase())).size).toBe(12);
    for (const s of ACCENT_SWATCHES) {
      expect(parseHex(s.hex), s.id).not.toBeNull();
      expect(ACCENT_GROUPS, s.id).toContain(s.group);
    }
    expect(ACCENT_SWATCHES.filter((s) => s.group === "LUKSO").map((s) => s.id)).toEqual(LUKSO_ONLY);
    expect(ACCENT_SWATCHES.filter((s) => s.group === "Music")).toHaveLength(6);
    expect(ACCENT_SWATCHES.filter((s) => s.group === "Any").map((s) => s.id)).toEqual(["cyan", "ivory"]);
  });
});

describe("the checked table", () => {
  it("has a row for every accent and only names real backgrounds", () => {
    expect(Object.keys(HARD_ON).sort()).toEqual(ACCENT_SWATCHES.map((s) => s.id).sort());
    for (const [accent, list] of Object.entries(HARD_ON)) {
      expect(new Set(list).size, accent).toBe(list.length);
      for (const bg of list) expect(BACKGROUNDS, `${accent} on ${bg}`).toContain(bg);
    }
  });

  it("flags nothing on the plain dark and Lift backgrounds", () => {
    for (const list of Object.values(HARD_ON)) {
      expect(list).not.toContain("void");
      expect(list).not.toContain("lift");
    }
  });

  it("was looked at for every background as it is now: a changed palette needs the accent sheets looked at again", () => {
    expect(Object.keys(CHECKED_PALETTES).sort()).toEqual([...BACKGROUNDS].sort());
    for (const id of BACKGROUNDS) {
      expect(backgroundFingerprint(id), `${id} changed since the accent table was checked: look at its accent sheet again, then update CHECKED_PALETTES in looks.js`).toBe(CHECKED_PALETTES[id]);
    }
  });

  it("fingerprints tell two backgrounds apart", () => {
    expect(new Set(BACKGROUNDS.map(backgroundFingerprint)).size).toBe(BACKGROUNDS.length);
  });

  it("pins the pairs people reported, so a slip in the table is caught", () => {
    const low = [["cobalt", "gold"], ["azure", "gold"], ["copper", "ivory"], ["bright", "pink"], ["ocean", "cyan"], ["royal", "yellow"], ["forest", "lime"], ["ember", "orange"]];
    for (const [bg, a] of low) expect(accentStatus(bg, hex(a)).level, `${a} on ${bg}`).toBe("low");
    const good = [["forest", "gold"], ["copper", "gold"], ["void", "ivory"], ["dusk", "pink"], ["ember", "pink"], ["azure", "cyan"], ["cobalt", "orange"], ["lift", "gold"]];
    for (const [bg, a] of good) expect(accentStatus(bg, hex(a)).level, `${a} on ${bg}`).toBe("good");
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

describe("accentStatus", () => {
  it("is null for something that is not a colour", () => {
    expect(accentStatus("dusk", "pink")).toBeNull();
    expect(accentStatus("dusk", undefined)).toBeNull();
    expect(accentStatus("dusk", "#12")).toBeNull();
  });

  it("ignores the case of the colour, and an unknown background reads as Dark", () => {
    expect(accentStatus("cobalt", hex("gold").toLowerCase()).level).toBe("low");
    expect(accentStatus("nope", hex("ivory")).level).toBe("good");
    expect(accentStatus(undefined, hex("ivory")).swatch.id).toBe("ivory");
  });

  it("locks the four LUKSO colours on every Music background, and nowhere else", () => {
    for (const a of LUKSO_ONLY) {
      for (const id of ids("Music")) expect(accentStatus(id, hex(a)).level, `${a} on ${id}`).toBe("locked");
      for (const id of [...ids("Basic"), ...ids("LUKSO")]) expect(accentStatus(id, hex(a)).level, `${a} on ${id}`).not.toBe("locked");
    }
    for (const s of ACCENT_SWATCHES.filter((x) => !LUKSO_ONLY.includes(x.id))) {
      for (const id of BACKGROUNDS) expect(accentStatus(id, s.hex).level, `${s.id} on ${id}`).not.toBe("locked");
    }
  });

  it("calls a custom colour unchecked, unless it is the colour of the wall", () => {
    expect(accentStatus("dusk", "#88CCFF")).toMatchObject({ level: "unchecked", swatch: null });
    for (const id of BACKGROUNDS.filter((b) => b !== "lift" && b !== "bright")) expect(accentStatus(id, sameAsBackground(id)).level, id).toBe("low");
  });
});

describe("accentNote", () => {
  it("says nothing about an accent that reads", () => {
    expect(accentNote("dusk", PINK)).toBeNull();
    expect(accentNote("dusk", "nope")).toBeNull();
  });
  it("warns about one that does not, and points to Auto colour", () => {
    expect(accentNote("bright", PINK)).toEqual({ kind: "warn", text: "Pink is hard to see on Bright. Press Auto colour." });
    expect(accentNote("forest", PINK)).toEqual({ kind: "warn", text: "Pink is for LUKSO clips. Press Auto colour." });
    expect(accentNote("copper", hex("coral")).text).toBe("Coral is for LUKSO clips. Press Auto colour.");
  });
  it("says a custom colour has not been checked", () => {
    expect(accentNote("ocean", "#88CCFF")).toEqual({ kind: "info", text: "Custom colour: not checked against Ocean." });
  });
});

describe("suggestable", () => {
  it("allows the four LUKSO colours only on the LUKSO backgrounds, and the rest anywhere", () => {
    for (const a of LUKSO_ONLY) {
      const s = ACCENT_SWATCHES.find((x) => x.id === a);
      for (const id of ids("LUKSO")) expect(suggestable(id, s), `${a} ${id}`).toBe(true);
      for (const id of [...ids("Basic"), ...ids("Music")]) expect(suggestable(id, s), `${a} ${id}`).toBe(false);
    }
    for (const s of ACCENT_SWATCHES.filter((x) => !LUKSO_ONLY.includes(x.id))) for (const b of BACKGROUNDS) expect(suggestable(b, s), `${s.id} ${b}`).toBe(true);
  });
});

describe("autoAccent", () => {
  it("keeps an accent that reads, and says so", () => {
    const r = autoAccent("dusk", PINK);
    expect(r).toMatchObject({ accent: PINK, name: "Pink", changed: false, kind: "kept" });
    expect(r.text).toBe("Pink already reads fine on Dusk.");
  });

  it("moves an accent that cannot be seen to the first colour in the group's order that can", () => {
    const r = autoAccent("bright", PINK);
    expect(r).toMatchObject({ changed: true, kind: "changed" });
    expect(r.accent).toBe(hex("cyan"));
    expect(r.text).toBe("Switched to Cyan. Pink was hard to see on Bright.");
    expect(autoAccent("cobalt", hex("gold")).text).toBe("Switched to Cyan. Gold was hard to see on Cobalt.");
    expect(autoAccent("copper", hex("ivory"))).toMatchObject({ accent: hex("gold"), name: "Gold" });
  });

  it("never leaves a LUKSO colour on a Music background and says why", () => {
    for (const id of ids("Music")) {
      for (const a of LUKSO_ONLY) {
        const r = autoAccent(id, hex(a).toLowerCase());
        expect(r.changed, `${a} on ${id}`).toBe(true);
        expect(LUKSO_ONLY, `${a} on ${id}`).not.toContain(ACCENT_SWATCHES.find((s) => s.hex === r.accent).id);
        expect(r.text, `${a} on ${id}`).toMatch(/is for LUKSO clips\.$/);
      }
    }
    expect(autoAccent("forest", PINK).text).toBe("Switched to Gold. Pink is for LUKSO clips.");
  });

  it("never suggests a LUKSO colour outside the LUKSO backgrounds, from any starting accent", () => {
    const starts = [...ACCENT_SWATCHES.map((s) => s.hex), "#0A0A18", "#ffffff", "#888888", ...BACKGROUNDS.map(sameAsBackground)];
    for (const id of [...ids("Basic"), ...ids("Music")]) {
      for (const cur of starts) {
        const r = autoAccent(id, cur);
        if (r.changed) expect(LUKSO_ONLY, `${id} from ${cur}`).not.toContain(ACCENT_SWATCHES.find((s) => s.hex === r.accent).id);
      }
    }
  });

  it("leads with pink on a LUKSO background and gold elsewhere", () => {
    expect(autoAccent("dusk", sameAsBackground("dusk")).accent).toBe(PINK);
    expect(autoAccent("forest", sameAsBackground("forest")).accent).toBe(hex("gold"));
    expect(autoAccent("void", sameAsBackground("void")).accent).toBe(hex("gold"));
  });

  it("keeps a custom colour, because it cannot say it is wrong, and replaces one that is the wall's own colour", () => {
    expect(autoAccent("dusk", "#88CCFF")).toMatchObject({ accent: "#88CCFF", changed: false, kind: "kept", name: "Your colour" });
    expect(autoAccent("dusk", "#88CCFF").text).toBe("Custom colour kept. It has not been checked against Dusk.");
    const r = autoAccent("void", sameAsBackground("void"));
    expect(r.changed).toBe(true);
    expect(accentStatus("void", r.accent).level).toBe("good");
  });

  it("always finds a colour that reads, on every background, from any starting point", () => {
    for (const id of BACKGROUNDS) {
      for (const cur of [sameAsBackground(id), ...ACCENT_SWATCHES.map((s) => s.hex)]) {
        const r = autoAccent(id, cur);
        expect(r.kind, `${id} from ${cur}`).not.toBe("stuck");
        expect(["good", "unchecked"], `${id} from ${cur}`).toContain(accentStatus(id, r.accent).level);
      }
    }
  });

  it("copes with an accent that is not a colour", () => {
    const r = autoAccent("dusk", "pink");
    expect(r.changed).toBe(true);
    expect(accentStatus("dusk", r.accent)).not.toBeNull();
    expect(r.text).toMatch(/^Switched to /);
  });
});

describe("the built-in templates", () => {
  // These three are flagged by the table: gold on Cobalt and Azure, cyan on Ocean. Their
  // backgrounds are to be changed once approved; this list then goes to zero.
  const PENDING = ["camera-showcase", "lyric-video", "release-announcement"];
  it("are all fine except the ones waiting for a new background", () => {
    const flagged = TEMPLATES.filter((t) => accentStatus(t.sheet.background ?? "void", t.sheet.accent).level !== "good").map((t) => t.id).sort();
    expect(flagged).toEqual(PENDING);
  });
});
