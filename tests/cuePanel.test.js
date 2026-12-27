import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCuePanel } from "../src/ui/cue-panel.js";
import { BACKGROUND_CHOICES, swatchCss } from "../src/studio/background.js";
import { ACCENT_SWATCHES } from "../src/studio/looks.js";

// A DOM just big enough for h() and the panel. Node has no document.
class FakeEl {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {};
    this.textContent = ""; this.className = ""; this.hidden = false; this.value = "";
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append(...kids) { this.children.push(...kids); }
  replaceChildren(...kids) { this.children = kids; }
  fire(type) { for (const fn of this.listeners[type] || []) fn({ target: this }); }
}
const walk = (el, out = []) => { out.push(el); for (const c of el.children) if (c instanceof FakeEl) walk(c, out); return out; };

const ACTIONS = [
  { id: "LUKSO_NETWORK", category: "lukso", summary: "Network core." },
  { id: "UP_PROFILE_HUB", category: "lukso", summary: "Profile hub." },
  { id: "PORTAL_TUNNEL", category: "motion", summary: "Tunnel." },
  { id: "VINYL_RECORD", category: "music", summary: "Record." },
];
const baseSheet = () => ({
  title: "My sheet",
  accent: "#ff2975", // lower case on purpose: the match must ignore case
  duration: 12,
  captionStyle: undefined,
  cues: [
    { start: 0, end: 4, action: "LUKSO_NETWORK", caption: "ONE" },
    { start: 4, end: 8, action: "PORTAL_TUNNEL", caption: "" },
  ],
});

describe("cue panel", () => {
  const realDoc = globalThis.document;
  let doc;
  beforeEach(() => {
    vi.useFakeTimers();
    doc = { createElement: (t) => new FakeEl(t), activeElement: null };
    globalThis.document = doc;
  });
  afterEach(() => {
    vi.useRealTimers();
    globalThis.document = realDoc;
  });

  function setup({ sheet = baseSheet(), onSheet = () => true, onCue = () => true, onParam = () => true } = {}) {
    const container = new FakeEl("div");
    const state = { sheet };
    const calls = { sheet: [], cue: [], param: [] };
    const panel = createCuePanel({
      container,
      actions: ACTIONS,
      getState: () => state,
      onSheet: (f, v) => { calls.sheet.push([f, v]); return onSheet(f, v); },
      onCue: (i, f, v) => { calls.cue.push([i, f, v]); return onCue(i, f, v); },
      onParam: (i, k, v) => { calls.param.push([i, k, v]); return onParam(i, k, v); },
    });
    panel.refresh();
    return { panel, container, state, calls, e: panel.els };
  }

  it("builds a sheet group, a cue group and a note, in that order", () => {
    const { container, e } = setup();
    expect(container.children).toHaveLength(3);
    expect(container.children[2]).toBe(e.noteEl);
    expect(e.noteEl.attrs.role).toBe("alert");
    expect(e.noteEl.hidden).toBe(true);
    expect(e.swatchBtns).toHaveLength(12);
  });

  it("lists the rigs in groups with readable names", () => {
    const { e } = setup();
    const groups = e.rig.children;
    expect(groups.map((g) => g.attrs.label)).toEqual(["LUKSO", "Motion", "Music"]);
    expect(groups[0].children.map((o) => o.attrs.value)).toEqual(["LUKSO_NETWORK", "UP_PROFILE_HUB"]);
    expect(groups[0].children[0].textContent).toBe("lukso network");
  });

  describe("showing the sheet", () => {
    it("fills title, length, accent and caption style", () => {
      const { e } = setup();
      expect(e.title.value).toBe("My sheet");
      expect(e.duration.value).toBe("12");
      expect(e.swatchBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", ...Array(11).fill("false")]);
      expect(e.styleBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", "false"]);
      expect(e.custom.value).toBe("#ff2975");
    });
    it("marks the lyric style and another accent", () => {
      const { e } = setup({ sheet: { ...baseSheet(), accent: "#D4AF37", captionStyle: "lyric", duration: 7.5 } });
      expect(e.swatchBtns.map((b) => b.attrs["aria-pressed"])).toEqual([...Array(4).fill("false"), "true", ...Array(7).fill("false")]);
      expect(e.styleBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["false", "true"]);
      expect(e.duration.value).toBe("7.5");
    });
    it("an accent that is not a palette colour marks no swatch", () => {
      const { e } = setup({ sheet: { ...baseSheet(), accent: "#22CC88" } });
      expect(e.swatchBtns.every((b) => b.attrs["aria-pressed"] === "false")).toBe(true);
      expect(e.custom.value).toBe("#22cc88");
    });
    it("follows the sheet when it changes", () => {
      const { panel, state, e } = setup();
      state.sheet = { ...baseSheet(), title: "Other", duration: 30 };
      panel.refresh();
      expect(e.title.value).toBe("Other");
      expect(e.duration.value).toBe("30");
    });
    it("a control being typed in keeps its text", () => {
      const { panel, state, e } = setup();
      doc.activeElement = e.title;
      e.title.value = "half typed";
      state.sheet = { ...baseSheet(), title: "From sheet" };
      panel.refresh();
      expect(e.title.value).toBe("half typed");
      doc.activeElement = null;
      panel.refresh();
      expect(e.title.value).toBe("From sheet");
    });
  });

  describe("caption position slider", () => {
    it("shows the style's default, or the sheet's own value", () => {
      const { panel, state, e } = setup();
      expect(e.height.value).toBe("86");
      expect(e.heightReset.disabled).toBe(true);
      state.sheet = { ...baseSheet(), captionY: 70 };
      panel.refresh();
      expect(e.height.value).toBe("70");
      expect(e.heightReset.disabled).toBe(false);
    });
    it("writes the number, and Default removes it", () => {
      const { e, calls } = setup();
      e.height.value = "64";
      e.height.fire("change");
      e.heightReset.fire("click");
      expect(calls.sheet).toContainEqual(["captionY", 64]);
      expect(calls.sheet).toContainEqual(["captionY", null]);
    });
  });

  it("leads with format and clip length, and keeps the three switches on one row", () => {
    const { container, e } = setup();
    const rows = walk(container).filter((el) => el.className.startsWith("panel-row"));
    expect(walk(rows[0])).toEqual(expect.arrayContaining([...e.formatBtns, e.duration]));
    expect(walk(rows[1])).toEqual(expect.arrayContaining([...e.logoBtns, ...e.brandBtns, ...e.styleBtns]));
    expect(container.children[0].children[1]).toBe(rows[0]);
  });

  describe("transition pickers", () => {
    it("shows the choices, and the first cue has none to make", () => {
      const { panel, state, e } = setup({ sheet: { ...baseSheet(), transitionStyle: "auto" } });
      expect(e.transitionSel.value).toBe("auto");
      state.sheet = baseSheet();
      panel.setActive(0);
      expect(e.enter.disabled).toBe(true);
      panel.setActive(1);
      expect(e.enter.disabled).toBe(false);
    });
    it("writes the sheet's and the cue's choice", () => {
      const { panel, e, calls } = setup();
      e.transitionSel.value = "slide";
      e.transitionSel.fire("change");
      panel.setActive(1);
      e.enter.value = "wipe";
      e.enter.fire("change");
      expect(calls.sheet).toContainEqual(["transitionStyle", "slide"]);
      expect(calls.cue).toContainEqual([1, "transitionStyle", "wipe"]);
    });
  });

  describe("showing the cue at the playhead", () => {
    it("starts with no cue", () => {
      const { e } = setup();
      expect(e.noCue.hidden).toBe(false);
      expect(e.cueBody.hidden).toBe(true);
    });
    it("shows its number, times, rig, summary and caption", () => {
      const { panel, e } = setup();
      panel.setActive(0);
      expect(e.cueHeading.textContent).toBe("Cue 1 of 2 · 0s to 4s");
      expect(e.rig.value).toBe("LUKSO_NETWORK");
      expect(e.rigSummary.textContent).toBe("Network core.");
      expect(e.caption.value).toBe("ONE");
      expect(e.noCue.hidden).toBe(true);
      expect(e.cueBody.hidden).toBe(false);
    });
    it("shows times and clip length to 10 ms, not as raw floats", () => {
      const sheet = { ...baseSheet(), duration: 7.123456, cues: [{ start: 1.23456, end: 4.98765, action: "LUKSO_NETWORK" }] };
      const { panel, e } = setup({ sheet });
      panel.setActive(0);
      expect(e.duration.value).toBe("7.12");
      expect(e.cueHeading.textContent).toBe("Cue 1 of 1 · 1.23s to 4.99s");
    });
    it("a cue without a caption shows an empty box", () => {
      const { panel, e } = setup();
      panel.setActive(1);
      expect(e.caption.value).toBe("");
      expect(e.rig.value).toBe("PORTAL_TUNNEL");
    });
    it("-1 hides the cue fields again", () => {
      const { panel, e } = setup();
      panel.setActive(0);
      panel.setActive(-1);
      expect(e.cueBody.hidden).toBe(true);
      expect(e.noCue.hidden).toBe(false);
      expect(e.cueHeading.textContent).toBe("Cue");
    });
    it("refresh repaints the active cue from the new sheet", () => {
      const { panel, state, e } = setup();
      panel.setActive(0);
      state.sheet = { ...baseSheet(), cues: [{ start: 0, end: 4, action: "VINYL_RECORD", caption: "NEW" }] };
      panel.refresh();
      expect(e.rig.value).toBe("VINYL_RECORD");
      expect(e.caption.value).toBe("NEW");
      expect(e.cueHeading.textContent).toBe("Cue 1 of 1 · 0s to 4s");
    });
    it("an active index the new sheet no longer has shows no cue and does not throw", () => {
      const { panel, state, e } = setup();
      panel.setActive(1);
      state.sheet = { ...baseSheet(), cues: [baseSheet().cues[0]] };
      expect(() => panel.refresh()).not.toThrow();
      expect(e.cueBody.hidden).toBe(true);
    });
  });

  describe("changes go out through the callbacks", () => {
    it("a swatch sends the accent", () => {
      const { e, calls } = setup();
      e.swatchBtns[4].fire("click");
      expect(calls.sheet).toEqual([["accent", "#D4AF37"]]);
    });
    it("the custom colour sends its value", () => {
      const { e, calls } = setup();
      e.custom.value = "#22cc88";
      e.custom.fire("change");
      expect(calls.sheet).toEqual([["accent", "#22cc88"]]);
    });
    it("title and clip length send what was typed", () => {
      const { e, calls } = setup();
      e.title.value = "New title";
      e.title.fire("change");
      e.duration.value = "20";
      e.duration.fire("change");
      expect(calls.sheet).toEqual([["title", "New title"], ["duration", "20"]]);
    });
    it("Box and Lyric send the style", () => {
      const { e, calls } = setup();
      e.styleBtns[1].fire("click");
      e.styleBtns[0].fire("click");
      expect(calls.sheet).toEqual([["captionStyle", "lyric"], ["captionStyle", "box"]]);
    });
  it("has a Format row that follows the sheet", () => {
    const { e, calls } = setup();
    expect(e.formatBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", "false"]);
    e.formatBtns[1].fire("click");
    expect(calls.sheet).toEqual([["format", "16:9"]]);
    const wide = setup({ sheet: { ...baseSheet(), format: "16:9" } });
    expect(wide.e.formatBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["false", "true"]);
  });

    it("the Prestige tag row shows On unless the sheet says false, and sends true or false", () => {
      const { e, calls } = setup();
      expect(e.brandBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", "false"]);
      e.brandBtns[1].fire("click");
      e.brandBtns[0].fire("click");
      expect(calls.sheet).toEqual([["brand", false], ["brand", true]]);
      const off = setup({ sheet: { ...baseSheet(), brand: false } });
      expect(off.e.brandBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["false", "true"]);
    });
    it("the Logo row shows On unless the sheet says false, and sends true or false", () => {
      const { e, calls } = setup();
      expect(e.logoBtns.map((b) => b.textContent)).toEqual(["On", "Off"]);
      expect(e.logoBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", "false"]);
      e.logoBtns[1].fire("click");
      e.logoBtns[0].fire("click");
      expect(calls.sheet).toEqual([["logo", false], ["logo", true]]);
      const off = setup({ sheet: { ...baseSheet(), logo: false } });
      expect(off.e.logoBtns.map((b) => b.attrs["aria-pressed"])).toEqual(["false", "true"]);
    });
    it("one swatch per background, grouped Basic / LUKSO / Music, each sending its own name", () => {
      const { panel, state, e, calls } = setup();
      const ids = e.backdropBtns.map((b) => b.attrs["data-background"]);
      expect(ids).toEqual(BACKGROUND_CHOICES.map((c) => c.id));
      expect(ids.slice(0, 3)).toEqual(["void", "lift", "bright"]);
      expect(ids).toContain("dusk");
      expect(ids).toContain("velvet");
      for (const b of e.backdropBtns) {
        expect(b.attrs.title, b.attrs["data-background"]).toMatch(/: /);
        expect(b.attrs["aria-label"], b.attrs["data-background"]).toMatch(/, /);
      }
      expect(e.backdropBtns.map((b) => b.attrs["aria-pressed"])).toEqual(ids.map((id) => String(id === "void")));
      const idx = (id) => ids.indexOf(id);
      for (const id of ["lift", "bright", "dusk", "emerald", "void"]) e.backdropBtns[idx(id)].fire("click");
      expect(calls.sheet).toEqual(["lift", "bright", "dusk", "emerald", "void"].map((id) => ["background", id]));
      for (const id of ["bright", "dusk", "rosewood"]) {
        state.sheet = { ...state.sheet, background: id };
        panel.refresh();
        expect(e.backdropBtns.map((b) => b.attrs["aria-pressed"]), id).toEqual(ids.map((x) => String(x === id)));
      }
    });
    it("each swatch shows a picture of its gradient and its name", () => {
      const { e } = setup();
      for (const b of e.backdropBtns) {
        const id = b.attrs["data-background"];
        const sw = walk(b).find((x) => x.className === "backdrop-swatch");
        expect(sw.attrs.style, id).toBe(`background:${swatchCss(id)}`);
        const label = walk(b).find((x) => x.className === "backdrop-name");
        expect(label.textContent, id).toBe(BACKGROUND_CHOICES.find((c) => c.id === id).label);
      }
    });
    describe("accent hints and Auto colour", () => {
      const PINK = "#FF2975";
      const GOLD = "#D4AF37";
      // Like the page: a written field changes the sheet and the panel is refreshed.
      function live(sheet) {
        const holder = {};
        holder.ctx = setup({ sheet, onSheet: (f, v) => { holder.ctx.state.sheet = { ...holder.ctx.state.sheet, [f]: v }; holder.ctx.panel.refresh(); return true; } });
        return holder.ctx;
      }
      const marks = (e) => e.swatchBtns.map((b) => b.attrs["data-fit"]);
      const at = (id) => ACCENT_SWATCHES.findIndex((s) => s.id === id);
      const shown = (e) => ({ hidden: e.accentCard.hidden, kind: e.accentCard.attrs["data-kind"], text: e.fitNote.textContent });

      it("has twelve accents in three rows, each with its name", () => {
        const { e } = setup();
        const picker = walk(e.swatchBtns[0].parentNode ?? e.swatchBtns[0]);
        expect(picker.length).toBeGreaterThan(0);
        const names = e.swatchBtns.map((b) => walk(b).find((x) => x.className === "accent-name").textContent);
        expect(names).toEqual(["Pink", "Coral", "Magenta", "Lavender", "Gold", "Yellow", "Orange", "Lime", "Mint", "Sky", "Cyan", "Ivory"]);
      });

      it("marks no swatch on the plain dark background and shows no card", () => {
        const { e } = live({ ...baseSheet(), accent: PINK });
        expect(marks(e).every((m) => m === "ok")).toBe(true);
        expect(shown(e).hidden).toBe(true);
        expect(e.undoBtn.hidden).toBe(true);
        expect(e.swatchBtns[0].attrs["aria-label"]).toBe("Pink #FF2975");
      });

      it("marks the accents that cannot be seen, in their label and title, and warns in an amber card", () => {
        const { e } = live({ ...baseSheet(), accent: PINK, background: "bright" });
        expect(marks(e)[at("pink")]).toBe("low");
        expect(marks(e)[at("gold")]).toBe("low");
        expect(marks(e)[at("cyan")]).toBe("ok");
        expect(e.swatchBtns[at("pink")].attrs["aria-label"]).toBe("Pink #FF2975, hard to see on this background");
        expect(e.swatchBtns[at("pink")].attrs.title).toBe("Pink: hard to see on this background");
        expect(e.swatchBtns[at("cyan")].attrs["aria-label"]).toBe("Cyan #3DD6F5");
        expect(shown(e)).toEqual({ hidden: false, kind: "warn", text: "Pink is hard to see on Bright. Press Auto colour." });
        expect(e.undoBtn.hidden).toBe(true);
      });

      it("marks the LUKSO colours as locked on a Music background", () => {
        const { e } = live({ ...baseSheet(), accent: GOLD, background: "forest" });
        for (const id of ["pink", "coral", "magenta", "lavender"]) {
          expect(marks(e)[at(id)], id).toBe("locked");
          expect(e.swatchBtns[at(id)].attrs.title, id).toMatch(/: for LUKSO clips$/);
        }
        expect(marks(e)[at("gold")]).toBe("ok");
        expect(shown(e).hidden).toBe(true);
      });

      it("changes the marks when the background changes", () => {
        const { panel, state, e } = live({ ...baseSheet(), accent: PINK, background: "bright" });
        state.sheet = { ...state.sheet, background: "dusk" };
        panel.refresh();
        expect(marks(e)[at("pink")]).toBe("ok");
        expect(shown(e).hidden).toBe(true);
      });

      it("Auto colour switches an accent that cannot be seen, and says what it did in a card with Undo", () => {
        const { state, e, calls } = live({ ...baseSheet(), accent: PINK, background: "bright" });
        e.autoBtn.fire("click");
        expect(calls.sheet).toEqual([["accent", "#3DD6F5"]]);
        expect(state.sheet.accent).toBe("#3DD6F5");
        expect(shown(e)).toEqual({ hidden: false, kind: "changed", text: "Switched to Cyan. Pink was hard to see on Bright." });
        expect(e.undoBtn.hidden).toBe(false);
      });

      it("Undo puts the old colour back and clears the card down to the warning", () => {
        const { state, e, calls } = live({ ...baseSheet(), accent: PINK, background: "bright" });
        e.autoBtn.fire("click");
        e.undoBtn.fire("click");
        expect(calls.sheet).toEqual([["accent", "#3DD6F5"], ["accent", PINK]]);
        expect(state.sheet.accent).toBe(PINK);
        expect(shown(e).kind).toBe("warn");
        expect(e.undoBtn.hidden).toBe(true);
      });

      it("Auto colour leaves a good accent alone, writes nothing, and says so without an Undo", () => {
        const { e, calls } = live({ ...baseSheet(), accent: PINK, background: "dusk" });
        e.autoBtn.fire("click");
        expect(calls.sheet).toEqual([]);
        expect(shown(e)).toEqual({ hidden: false, kind: "kept", text: "Pink already reads fine on Dusk." });
        expect(e.undoBtn.hidden).toBe(true);
      });

      it("Auto colour moves pink off a Music background", () => {
        const { state, e } = live({ ...baseSheet(), accent: PINK, background: "forest" });
        e.autoBtn.fire("click");
        expect(state.sheet.accent).toBe(GOLD);
        expect(shown(e).text).toBe("Switched to Gold. Pink is for LUKSO clips.");
      });

      it("scrolls the card into view after Auto colour", () => {
        const { e } = live({ ...baseSheet(), accent: PINK, background: "bright" });
        const seen = [];
        e.accentCard.scrollIntoView = (o) => seen.push(o);
        e.autoBtn.fire("click");
        expect(seen).toEqual([{ block: "nearest", behavior: "smooth" }]);
      });

      it("tells a custom colour it has not been checked", () => {
        const { e } = live({ ...baseSheet(), accent: "#22CC88", background: "ocean" });
        expect(shown(e)).toEqual({ hidden: false, kind: "info", text: "Custom colour: not checked against Ocean." });
      });

      it("never changes the accent on its own: picking a background writes only the background", () => {
        const { e, calls } = live({ ...baseSheet(), accent: PINK });
        e.backdropBtns[BACKGROUND_CHOICES.findIndex((b) => b.id === "forest")].fire("click");
        expect(calls.sheet).toEqual([["background", "forest"]]);
      });

      it("drops its message when the background or the accent changes afterwards", () => {
        const { panel, state, e } = live({ ...baseSheet(), accent: PINK, background: "dusk" });
        e.autoBtn.fire("click");
        expect(shown(e).text).toBe("Pink already reads fine on Dusk.");
        state.sheet = { ...state.sheet, background: "nightfall" };
        panel.refresh();
        expect(shown(e).hidden).toBe(true);
        e.autoBtn.fire("click");
        expect(shown(e).text).toBe("Pink already reads fine on Nightfall.");
        state.sheet = { ...state.sheet, accent: "#3DD6F5" };
        panel.refresh();
        expect(shown(e).hidden).toBe(true);
      });

      it("copes with a sheet that has no accent or an odd background", () => {
        const { panel, state, e } = live({ ...baseSheet(), accent: undefined, background: 42 });
        expect(() => e.autoBtn.fire("click")).not.toThrow();
        state.sheet = { ...state.sheet, accent: "#abc", background: "nope" };
        expect(() => panel.refresh()).not.toThrow();
      });
    });
    it("rig and caption send the active cue's index", () => {
      const { panel, e, calls } = setup();
      panel.setActive(1);
      e.rig.value = "VINYL_RECORD";
      e.rig.fire("change");
      e.caption.value = "Hello";
      e.caption.fire("change");
      expect(calls.cue).toEqual([[1, "action", "VINYL_RECORD"], [1, "caption", "Hello"]]);
    });
  });

  describe("when a change is refused", () => {
    it("shows the reason and puts the sheet's value back", () => {
      const { e } = setup({ onSheet: () => "Clip length must be between 1 and 600 seconds." });
      e.duration.value = "0";
      e.duration.fire("change");
      expect(e.noteEl.hidden).toBe(false);
      expect(e.noteEl.textContent).toBe("Clip length must be between 1 and 600 seconds.");
      expect(e.duration.value).toBe("12");
    });
    it("puts the cue's rig back too", () => {
      const { panel, e } = setup({ onCue: () => "That would leave an error." });
      panel.setActive(0);
      e.rig.value = "VINYL_RECORD";
      e.rig.fire("change");
      expect(e.noteEl.textContent).toBe("That would leave an error.");
      expect(e.rig.value).toBe("LUKSO_NETWORK");
    });
    it("a change that works clears an old refusal", () => {
      let answer = "No.";
      const { e } = setup({ onSheet: () => answer });
      e.styleBtns[1].fire("click");
      expect(e.noteEl.hidden).toBe(false);
      answer = true;
      e.styleBtns[1].fire("click");
      expect(e.noteEl.hidden).toBe(true);
    });
    it("the note goes away by itself", () => {
      const { e } = setup({ onSheet: () => "No." });
      e.styleBtns[1].fire("click");
      vi.advanceTimersByTime(8100);
      expect(e.noteEl.hidden).toBe(true);
    });
    it("moving to another cue clears it; staying on the same cue does not", () => {
      const { panel, e } = setup({ onCue: () => "No." });
      panel.setActive(0);
      e.caption.value = "x";
      e.caption.fire("change");
      panel.setActive(0);
      expect(e.noteEl.hidden).toBe(false);
      panel.setActive(1);
      expect(e.noteEl.hidden).toBe(true);
    });
  });

  describe("settings", () => {
    const find = (root, label) => walk(root).find((n) => n.attrs?.["aria-label"] === label);
    const withParams = (action, params, extra = {}) => ({ ...baseSheet(), ...extra, cues: [{ start: 0, end: 4, action, caption: "", params }] });
    const open = (action, params = {}, extra = {}, opts = {}) => {
      const r = setup({ sheet: withParams(action, params, extra), ...opts });
      r.panel.setActive(0);
      return r;
    };

    it("a LUKSO rig gets badge rows and the five shared sliders", () => {
      const { e } = open("LUKSO_NETWORK");
      expect(e.settingsBody.children).toHaveLength(2 + 5);
      expect(find(e.settingsBody, "Main badge").attrs.placeholder).toBe("LUKSO NETWORK");
      expect([1, 2, 3].map((i) => find(e.settingsBody, `Other badge ${i}`).attrs.placeholder)).toEqual(["LYX NATIVE", "LSP STANDARDS", "CREATIVE ECONOMY"]);
      expect(find(e.settingsBody, "Other badge 4")).toBeUndefined();
      expect(["Speed", "Size", "Intensity", "Audio reaction", "Transition length (s)"].every((l) => find(e.settingsBody, l))).toBe(true);
    });
    it("a plain motion rig gets only the shared sliders", () => {
      const { e } = open("PORTAL_TUNNEL");
      expect(e.settingsBody.children).toHaveLength(5);
    });
    it("the settings are closed to start with", () => {
      const { e } = open("PORTAL_TUNNEL");
      expect(e.settings.attrs.open).toBeUndefined();
    });
    it("shows what the cue has set, and the default for the rest", () => {
      const { e } = open("LUKSO_NETWORK", { speed: 2, label: "MY BADGE", labels: ["A", "", "C"] });
      const speed = find(e.settingsBody, "Speed");
      expect(speed.value).toBe("2");
      const out = walk(e.settingsBody).filter((n) => n.tag === "output");
      expect(out[0].textContent).toBe("2");
      expect(out[1].textContent).toBe("1 (default)"); // size
      expect(find(e.settingsBody, "Main badge").value).toBe("MY BADGE");
      expect([1, 2, 3].map((i) => find(e.settingsBody, `Other badge ${i}`).value)).toEqual(["A", "", "C"]);
    });
    it("Reset shows only for a setting the cue has set", () => {
      const { e } = open("PORTAL_TUNNEL", { speed: 2 });
      const resets = walk(e.settingsBody).filter((n) => n.tag === "button");
      expect(resets.map((b) => b.hidden)).toEqual([false, true, true, true, true]);
    });
    it("counts the settings that are set in the summary", () => {
      expect(open("LUKSO_NETWORK").e.settingsSummary.textContent).toBe("Settings");
      expect(open("LUKSO_NETWORK", { speed: 2, label: "X", labels: ["A"] }).e.settingsSummary.textContent).toBe("Settings · 3 changed");
      expect(open("LUKSO_NETWORK", { label: "  ", labels: ["", ""] }).e.settingsSummary.textContent).toBe("Settings");
    });
    it("the sheet's own camera ease is the default shown for the cue", () => {
      const { e } = open("PORTAL_TUNNEL", {}, { transition: 1.5 });
      const out = walk(e.settingsBody).filter((n) => n.tag === "output");
      expect(out[4].textContent).toBe("1.5 (default)");
      expect(find(e.settingsBody, "Transition length (s)").value).toBe("1.5");
    });
    it("dragging a slider only updates its number; letting go sends the value", () => {
      const { e, calls } = open("PORTAL_TUNNEL");
      const speed = find(e.settingsBody, "Speed");
      speed.value = "3.5";
      speed.fire("input");
      expect(calls.param).toEqual([]);
      expect(walk(e.settingsBody).filter((n) => n.tag === "output")[0].textContent).toBe("3.5");
      speed.fire("change");
      expect(calls.param).toEqual([[0, "speed", 3.5]]);
    });
    it("Reset sends null for that setting", () => {
      const { e, calls } = open("PORTAL_TUNNEL", { scale: 2 });
      walk(e.settingsBody).filter((n) => n.tag === "button")[1].fire("click");
      expect(calls.param).toEqual([[0, "scale", null]]);
    });
    it("a choice sends its value, and Default sends null", () => {
      const { e, calls } = open("MONOLITH_RISE", { shape: "blade" });
      const shape = find(e.settingsBody, "Shape");
      expect(shape.value).toBe("blade");
      shape.value = "pillar";
      shape.fire("change");
      shape.value = "";
      shape.fire("change");
      expect(calls.param).toEqual([[0, "shape", "pillar"], [0, "shape", null]]);
      expect(shape.children.map((o) => o.textContent)).toEqual(["Default (slab)", "slab", "pillar", "hexagon", "blade"]);
    });
    it("a choice with a value the rig does not know shows Default", () => {
      expect(find(open("MONOLITH_RISE", { shape: "sphere" }).e.settingsBody, "Shape").value).toBe("");
    });
    it("count and bpm are sliders with the rig's ranges", () => {
      const m = find(open("MONOLITH_RISE").e.settingsBody, "How many");
      expect(m.attrs).toMatchObject({ type: "range", min: "1", max: "5", step: "1" });
      const d = find(open("DRUM_PAD_MATRIX").e.settingsBody, "Tempo (BPM)");
      expect(d.attrs).toMatchObject({ min: "40", max: "200" });
      expect(d.value).toBe("96");
    });
    it("the main badge sends what was typed", () => {
      const { e, calls } = open("LUKSO_NETWORK");
      const badge = find(e.settingsBody, "Main badge");
      badge.value = "Hello";
      badge.fire("change");
      expect(calls.param).toEqual([[0, "label", "Hello"]]);
    });
    it("editing one other badge sends all of them, in order", () => {
      const { e, calls } = open("LUKSO_NETWORK", { labels: ["A", "B"] });
      const third = find(e.settingsBody, "Other badge 3");
      third.value = "C";
      third.fire("change");
      expect(calls.param).toEqual([[0, "labels", ["A", "B", "C"]]]);
    });
    it("the permission matrix shows its note about ON and LOCKED", () => {
      const { e } = open("PERMISSION_MATRIX");
      const hints = walk(e.settingsBody).filter((n) => n.className === "setting-hint").map((n) => n.textContent);
      expect(hints.some((t) => /ON/.test(t) && /LOCKED/.test(t))).toBe(true);
    });
    it("the rows are kept for the same rig, so focus is not lost, and rebuilt for another", () => {
      const { panel, state, e } = open("PORTAL_TUNNEL");
      const before = [...e.settingsBody.children];
      state.sheet = withParams("PORTAL_TUNNEL", { speed: 3 });
      panel.refresh();
      expect(e.settingsBody.children).toEqual(before);
      expect(find(e.settingsBody, "Speed").value).toBe("3");
      state.sheet = withParams("MONOLITH_RISE", {});
      panel.refresh();
      expect(e.settingsBody.children).not.toEqual(before);
      expect(e.settingsBody.children).toHaveLength(2 + 5);
    });
    it("a refused setting puts the slider back and shows why", () => {
      const { e } = open("PORTAL_TUNNEL", { speed: 2 }, {}, { onParam: () => "Speed must be between 0.1 and 5." });
      const speed = find(e.settingsBody, "Speed");
      speed.value = "4";
      speed.fire("change");
      expect(e.noteEl.textContent).toBe("Speed must be between 0.1 and 5.");
      expect(speed.value).toBe("2");
    });
    it("an other-badge box being typed in keeps its text, while the others follow the sheet", () => {
      const { panel, state, e } = open("LUKSO_NETWORK", { labels: ["A", "B"] });
      const second = find(e.settingsBody, "Other badge 2");
      doc.activeElement = second;
      second.value = "half typed";
      state.sheet = withParams("LUKSO_NETWORK", { labels: ["X", "Y", "Z"] });
      panel.refresh();
      expect(second.value).toBe("half typed");
      expect(find(e.settingsBody, "Other badge 1").value).toBe("X");
      expect(find(e.settingsBody, "Other badge 3").value).toBe("Z");
    });
    it("a badge box being typed in keeps its text", () => {
      const { panel, state, e } = open("LUKSO_NETWORK");
      const badge = find(e.settingsBody, "Main badge");
      doc.activeElement = badge;
      badge.value = "half typed";
      state.sheet = withParams("LUKSO_NETWORK", { label: "FROM SHEET" });
      panel.refresh();
      expect(badge.value).toBe("half typed");
    });
  });
});
