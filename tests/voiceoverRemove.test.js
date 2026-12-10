import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REMOVED_NOTE, removeVoiceover } from "../src/studio/voiceoverRemove.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

function rig() {
  const log = [];
  const deps = {
    pause: () => log.push("pause"),
    cancelLoad: () => log.push("cancel"),
    clearAudio: () => log.push("audio"),
    clearData: () => log.push("data"),
    clearSaved: async () => { await Promise.resolve(); log.push("saved"); },
    refresh: () => log.push("refresh"),
  };
  return { log, deps };
}

describe("removeVoiceover", () => {
  it("stops, cancels a running decode, clears audio and data, clears the saved copy, then refreshes", async () => {
    const { log, deps } = rig();
    await removeVoiceover(deps);
    expect(log).toEqual(["pause", "cancel", "audio", "data", "saved", "refresh"]);
  });

  it("waits for the saved copy to be cleared before it refreshes", async () => {
    const { log, deps } = rig();
    let release;
    deps.clearSaved = () => new Promise((r) => { release = () => { log.push("saved"); r(); }; });
    const done = removeVoiceover(deps);
    await Promise.resolve();
    expect(log).not.toContain("refresh");
    release();
    await done;
    expect(log.at(-1)).toBe("refresh");
  });

  it("returns a note that says it is silent and how to add audio again", async () => {
    const { deps } = rig();
    const note = await removeVoiceover(deps);
    expect(note).toBe(REMOVED_NOTE);
    expect(note).toMatch(/silent/);
    expect(note).toMatch(/Audio or Record/);
  });
});

describe("the page wiring", () => {
  const main = src("../src/main.js");
  const html = src("../index.html");

  it("has a Remove button that starts hidden, next to Record", () => {
    expect(html).toMatch(/<button id="btn-remove-audio"[^>]*\bhidden\b[^>]*>Remove<\/button>/);
    expect(html.indexOf('id="btn-record"')).toBeLessThan(html.indexOf('id="btn-remove-audio"'));
  });

  it("shows the button once audio is loaded", () => {
    expect(main).toMatch(/audioCtrl\.loadFile\(file\);\s*audioRemoveEl\.hidden = !audioCtrl\.hasAudio\(\);/);
  });

  it("removes through removeVoiceover and clears everything it holds", () => {
    const block = main.slice(main.indexOf('audioRemoveEl.addEventListener("click"'), main.indexOf('audioInputEl.addEventListener("change"'));
    expect(block).toMatch(/removeVoiceover\(/);
    expect(block).toMatch(/audioLoadId\+\+/);
    expect(block).toMatch(/audioCtrl\.clearFile\(\)/);
    expect(block).toMatch(/audioBuffer = null; audioEnv = null/);
    expect(block).toMatch(/voiceoverStore\.clear\(\)/);
    expect(block).toMatch(/audioNameEl\.textContent = "No audio"/);
    expect(block).toMatch(/audioRemoveEl\.hidden = true/);
  });
});
