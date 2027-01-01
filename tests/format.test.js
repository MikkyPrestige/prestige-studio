import { LYRIC_CLEAR } from "../src/studio/lyricClear.js";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { FORMATS, VERTICAL, WIDE, formatOf, framingFor } from "../src/studio/format.js";
import { WIDE_FIT } from "../src/studio/wideFit.js";
import { ACTION_REGISTRY } from "../src/studio/actions.js";
import { resolveCaptionY } from "../src/studio/captions.js";
import { fileSuffix } from "../src/studio/exportSize.js";
import { fileNames } from "../src/studio/batch.js";
import { PrestigeStage } from "../src/studio/stage.js";
import { drawCaptionLayers } from "../src/studio/captions.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { applySheetField } from "../src/studio/sheetEdit.js";
import { HEADER_Y } from "../src/studio/stage-constants.js";

const can = vi.hoisted(() => ({ audio: vi.fn() }));
vi.mock("mediabunny", async (real) => ({ ...(await real()), canEncodeAudio: can.audio }));
const { pickAudioBitrate } = await import("../src/studio/exporter.js");

describe("formats", () => {
  it("vertical is 1080x1920 and wide is 1920x1080", () => {
    expect([VERTICAL.width, VERTICAL.height]).toEqual([1080, 1920]);
    expect([WIDE.width, WIDE.height]).toEqual([1920, 1080]);
    expect(Object.keys(FORMATS)).toEqual(["9:16", "16:9"]);
  });
  it("anything unknown is vertical", () => {
    for (const id of [undefined, null, "", "1:1", "toString"]) expect(formatOf(id)).toBe(VERTICAL);
    expect(formatOf("16:9")).toBe(WIDE);
  });
  it("names files by size, and wide has no smaller file", () => {
    expect(fileSuffix(false, WIDE)).toBe("-1920x1080.mp4");
    expect(fileSuffix(true, WIDE)).toBe("-1920x1080-small.mp4");
    expect(fileNames(["a", "b"], true, [WIDE])).toEqual(["a-1920x1080-small.mp4", "b-1080x1920-small.mp4"]);
    expect(fileNames(["a", "b"], (f) => f !== WIDE, [WIDE])).toEqual(["a-1920x1080.mp4", "b-1080x1920-small.mp4"]);
  });
});

describe("audio bitrate", () => {
  const buf = { numberOfChannels: 2, sampleRate: 48000 };
  const accepts = (max) => can.audio.mockImplementation(async (_c, o) => o.quality._toAudioBitrate("aac", 2) <= max);

  it("wide takes 384 kbps, else 192, else 128", async () => {
    for (const max of [384_000, 192_000, 128_000]) {
      accepts(max);
      expect(await pickAudioBitrate(buf, WIDE)).toBe(max);
    }
  });
  it("vertical stays at 128 kbps", async () => {
    accepts(384_000);
    expect(await pickAudioBitrate(buf, VERTICAL)).toBe(128_000);
  });
  it("says so when AAC cannot be encoded at all", async () => {
    accepts(0);
    await expect(pickAudioBitrate(buf, WIDE)).rejects.toThrow(/cannot encode AAC/);
  });
});

// A stage without WebGL: the buffers and camera are stand-ins that note what they are told.
function fakeStage() {
  const sizes = () => {
    const o = { size: [1080, 1920] };
    o.setSize = (w, h) => { o.size = [w, h]; };
    return o;
  };
  const s = Object.create(PrestigeStage.prototype);
  s.format = VERTICAL; s.width = 1080; s.height = 1920;
  s.renderer = sizes(); s.composer = sizes(); s.outgoingTarget = sizes();
  s.camera = { aspect: 1080 / 1920, updates: 0, updateProjectionMatrix() { this.updates++; } };
  return s;
}
const all = (s) => [s.renderer, s.composer, s.outgoingTarget];

describe("stage shape", () => {
  it("resizes every buffer and the camera, and goes back", () => {
    const s = fakeStage();
    s.setFormat("16:9");
    for (const b of all(s)) expect(b.size).toEqual([1920, 1080]);
    expect(s.camera.aspect).toBeCloseTo(16 / 9);
    expect(s.camera.updates).toBe(1);
    s.setFormat("9:16");
    for (const b of all(s)) expect(b.size).toEqual([1080, 1920]);
    expect(s.camera.aspect).toBeCloseTo(9 / 16);
  });
  it("does nothing when the shape is already right", () => {
    const s = fakeStage();
    s.setFormat(undefined);
    expect(s.camera.updates).toBe(0);
  });
  it("leaves the buffers small while asleep and wakes at the new shape", () => {
    const s = fakeStage();
    s.sleep = PrestigeStage.prototype.sleep;
    s.sleep();
    s.setFormat("16:9");
    for (const b of all(s)) expect(b.size).toEqual([16, 16]);
    expect([s.width, s.height]).toEqual([1920, 1080]);
  });
});

describe("wide captions", () => {
  it("places captions inside the frame it is given", () => {
    for (const style of ["box", "lyric"]) {
      const at = [];
      const ctx = {
        save() {}, restore() {}, fillRect() {}, strokeText() {},
        measureText: (t) => ({ width: t.length * 20 }),
        fillText: (_t, x, y) => at.push([x, y]),
      };
      drawCaptionLayers(ctx, [{ text: "HELLO", alpha: 1, lift: 0 }], { style, frame: WIDE });
      expect(at[0][0]).toBeGreaterThan(800);
      expect(at[0][1]).toBeGreaterThan(700);
      expect(at[0][1]).toBeLessThan(1080);
    }
  });
});

describe("the sheet's format", () => {
  const sheet = (extra) => JSON.stringify({ title: "T", accent: "#D4AF37", duration: 4, ...extra, cues: [{ start: 0, end: 4, action: "MONOLITH_RISE" }] }, null, 2);

  it("keeps wide, drops vertical, and warns about anything else", () => {
    expect(validateCueSheet(sheet({ format: "16:9" })).sheet.format).toBe("16:9");
    expect(validateCueSheet(sheet({ format: "9:16" })).sheet.format).toBeUndefined();
    const bad = validateCueSheet(sheet({ format: "1:1" }));
    expect(bad.sheet.format).toBeUndefined();
    expect(bad.warnings.map((w) => w.field)).toContain("format");
  });
  it("the low-caption warning is for vertical only", () => {
    const warned = (extra) => validateCueSheet(sheet(extra)).warnings.some((w) => w.field === "captionY");
    expect(warned({ captionY: 90 })).toBe(true);
    expect(warned({ captionY: 90, format: "16:9" })).toBe(false);
  });
  it("the panel's edit writes wide and removes the key for vertical", () => {
    const wide = applySheetField(sheet(), "format", "16:9");
    expect(JSON.parse(wide.text).format).toBe("16:9");
    expect("format" in JSON.parse(applySheetField(wide.text, "format", "9:16").text)).toBe(false);
    expect(applySheetField(sheet(), "format", "1:1").error).toBeTruthy();
  });
  it("the wide preview header and captions sit where the export draws them", () => {
    const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
    const block = (sel) => css.slice(css.indexOf(`[data-format="16:9"] ${sel} {`)).split("}")[0];
    const pct = (b, k) => Number(b.match(new RegExp(`\\b${k}:\\s*([\\d.]+)%`))[1]);
    expect((pct(block(".top-header"), "top") / 100) * WIDE.height).toBeCloseTo(HEADER_Y, 0);
    expect((pct(block(".top-header"), "left") / 100) * WIDE.width).toBeCloseTo(84, 0);
    expect((pct(block(".caption-box"), "left") / 100) * WIDE.width).toBeCloseTo(84, 0);
    expect(css).toMatch(new RegExp(`width: ${WIDE.width / 3}px;\\s*height: ${WIDE.height / 3}px;`));
  });
});

describe("wide: wired into the page", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  it("the preview, the export and Batch export take the sheet's shape, but not while exporting", () => {
    expect(main).toMatch(/if \(exportAbort \|\| batchRunning\) return;\s*stage\.setFormat\(format\.id\);/);
    expect(main).toMatch(/stage\.setFormat\(sheet\.format\);/);
    expect(main).toMatch(/function renderFrameAt\(t\) \{[\s\S]{0,120}syncFormat\(\);/);
  });
  it("a wide preview edits through the full page card only", () => {
    expect(main).toMatch(/isFullPage: isWide/);
    expect(main).toMatch(/isOff: isWide/);
    expect(main).toMatch(/isBlocked: \(\) => isWide\(\) \|\|/);
  });
});

describe("startup order", () => {
  it("what the first frame reads is declared before it is drawn", () => {
    const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
    const firstDraw = main.indexOf("\nrenderFrameAt(0);");
    expect(firstDraw).toBeGreaterThan(0);
    for (const name of ["let exportAbort", "let batchRunning", "const overlayEl", "let shownFormat", "const exportBtnTitle", "const smallerEl"]) {
      expect(main.indexOf(name), name).toBeGreaterThan(0);
      expect(main.indexOf(name), name).toBeLessThan(firstDraw);
    }
  });
});

describe("wide framing", () => {
  it("vertical is left alone", () => {
    expect(framingFor(VERTICAL, "UP_PROFILE_HUB")).toEqual({ zoom: 1, badgeScale: 1 });
  });
  it("wide moves in and enlarges labels, except where a rig says otherwise", () => {
    expect(framingFor(WIDE, "UP_PROFILE_HUB")).toEqual({ zoom: 1.25, badgeScale: 1.35 });
    expect(framingFor(WIDE, undefined)).toEqual({ zoom: 1.25, badgeScale: 1.35 });
    expect(framingFor(WIDE, "PORTAL_TUNNEL")).toEqual({ zoom: WIDE_FIT.PORTAL_TUNNEL?.zoom ?? 1.25, badgeScale: 1.35 });
    expect(framingFor(WIDE, "LSP9_VAULT_SPLIT")).toEqual({ zoom: 1.25, badgeScale: 1.15 });
  });
  it("every exception names a real rig and only ever does less", () => {
    for (const [id, own] of Object.entries(WIDE_FIT)) {
      expect(Object.hasOwn(ACTION_REGISTRY, id), id).toBe(true);
      for (const [key, value] of Object.entries(own)) {
        expect(value, `${id} ${key}`).toBeGreaterThanOrEqual(1);
        expect(value, `${id} ${key}`).toBeLessThan(WIDE[key]);
      }
    }
  });
  it("captions sit lower by default in wide; a sheet's captionY still wins", () => {
    expect([resolveCaptionY(undefined, "box", WIDE), resolveCaptionY(undefined, "lyric", WIDE)]).toEqual([89, 87]);
    expect([resolveCaptionY(undefined, "box"), resolveCaptionY(undefined, "lyric")]).toEqual([86, 86]);
    expect(resolveCaptionY(70, "box", WIDE)).toBe(70);
  });
});

describe("wide lyric lines", () => {
  const fontUsed = (frame) => {
    let font = "";
    const ctx = { save() {}, restore() {}, fillRect() {}, strokeText() {}, fillText() {}, measureText: (t) => ({ width: t.length * 20 }), set font(v) { font = v; } };
    drawCaptionLayers(ctx, [{ text: "HELLO", alpha: 1, lift: 0 }], { style: "lyric", frame });
    return font;
  };
  it("are 80% size in wide, in the export and the preview", () => {
    expect(fontUsed(VERTICAL)).toContain("800 76px");
    expect(fontUsed(WIDE)).toContain("800 60.8");
    const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
    const size = Number(css.match(/\[data-format="16:9"\] \.caption-box\.lyric \{\s*font-size: ([\d.]+)px/)[1]);
    expect(size * 3).toBeCloseTo(76 * WIDE.lyricScale * (28.5 * 3 / 76), 0);
  });
});

describe("drawing with a framing", () => {
  function drawingStage(format) {
    const badge = { userData: { badge: true }, scale: { x: 2, y: 0.5 } };
    const other = { userData: {}, scale: { x: 3, y: 3 } };
    const seen = [];
    const s = Object.create(PrestigeStage.prototype);
    s.format = format;
    s.camera = { zoom: 1, updates: 0, updateProjectionMatrix() { this.updates++; }, setViewOffset() {}, clearViewOffset() {} };
    s.scene = { traverse: (f) => [badge, other].forEach(f) };
    const note = () => seen.push({ zoom: s.camera.zoom, badge: badge.scale.x, other: other.scale.x });
    s.actionRig = { applyCue() {} };
    s.composer = { render: note };
    s.renderer = { setRenderTarget() {}, render: note };
    s.bloomPass = {};
    s.mixPass = { uniforms: { uMix: {}, uMode: {}, uEdge: { value: { copy() {} } }, uAspect: {} } };
    return { s, badge, seen };
  }
  const cue = (action) => ({ action, start: 0, end: 4 });

  it("zooms, enlarges only the labels, and puts them back", () => {
    const { s, badge, seen } = drawingStage(WIDE);
    s.renderAt(1, cue("UP_PROFILE_HUB"));
    expect(seen).toEqual([{ zoom: 1.25, badge: 2.7, other: 3 }]);
    expect(badge.scale).toEqual({ x: 2, y: 0.5 });
  });
  it("a crossfade gives each side its own framing", () => {
    const { s, badge, seen } = drawingStage(WIDE);
    s.renderAt(1, cue("UP_PROFILE_HUB"), null, null, { from: cue("MONOLITH_RISE"), k: 0.5 });
    expect(seen.map((d) => d.zoom)).toEqual([framingFor(WIDE, "MONOLITH_RISE").zoom, 1.25]);
    expect(seen.map((d) => d.badge)).toEqual([2.7, 2.7]);
    expect(badge.scale.x).toBe(2);
  });
  it("goes back to no zoom when the sheet is vertical again", () => {
    const { s, seen } = drawingStage(VERTICAL);
    s.camera.zoom = 1.25;
    s.renderAt(1, cue("UP_PROFILE_HUB"));
    expect(seen).toEqual([{ zoom: 1, badge: 2, other: 3 }]);
  });
  it("labels carry the mark the stage looks for", () => {
    const src = readFileSync(new URL("../src/studio/rigs/badge.js", import.meta.url), "utf8");
    expect(src).toMatch(/sprite\.userData\.badge = true/);
  });
});

describe("keeping rigs clear of the lyrics", () => {
  it("lifts, and if needed shrinks, a rig that would sit behind three lines", () => {
    const kit = framingFor(WIDE, "DRUM_KIT");
    expect(kit.lift).toBeGreaterThan(0);
    expect(kit.zoom).toBeLessThan(WIDE.zoom);
  });

  it("names only real rigs and only ever shrinks or lifts", () => {
    for (const [format, rigs] of Object.entries(LYRIC_CLEAR)) {
      for (const [id, { scale, lift }] of Object.entries(rigs)) {
        expect(Object.hasOwn(ACTION_REGISTRY, id), `${format} ${id}`).toBe(true);
        expect(scale > 0.8 && scale <= 1 && lift >= 0 && lift < 0.2, `${format} ${id}`).toBe(true);
      }
    }
  });
  it("leaves other rigs alone", () => {
    expect(framingFor(WIDE, "VINYL_RECORD").lift).toBeUndefined();
  });
});
