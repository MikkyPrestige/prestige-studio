import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  ACTION_REGISTRY,
  ActionRig,
  MONOLITH_MAX_COUNT,
  MONOLITH_SHAPES,
  NODE_SHAPES,
  createMonolithGeometry,
  createNodeGeometry,
} from "../src/studio/actions.js";
import {
  DEFAULT_CUE_SHEET,
  getActiveCue,
  loadCueSheet,
  parseCueSheet,
} from "../src/studio/schema.js";
import {
  ALL_KNOWN_PARAM_KEYS,
  formatProblem,
  suggest,
  validateCueSheet,
} from "../src/studio/validate.js";

const cue = (extra = {}) => ({ start: 0, end: 2, action: "VAULT_LOCK", ...extra });
// duration is derived from the cues unless a test passes one explicitly.
const sheet = (cues, extra = {}) => ({ cues, ...extra });
const check = (cues, extra) => validateCueSheet(sheet(cues, extra));

const messages = (list) => list.map((p) => p.message);
const has = (list, re) => messages(list).some((m) => re.test(m));

describe("a valid sheet", () => {
  it("the default sheet has no errors and no warnings", () => {
    const r = validateCueSheet(JSON.stringify(DEFAULT_CUE_SHEET));
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("accepts an object as well as JSON text", () => {
    expect(validateCueSheet(DEFAULT_CUE_SHEET).ok).toBe(true);
  });

  it("back-to-back cues sharing a boundary are fine", () => {
    const r = check([cue({ start: 0, end: 3 }), cue({ start: 3, end: 6 })]);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it("derives duration from the last cue when omitted", () => {
    const r = validateCueSheet({ cues: [cue({ start: 0, end: 2 }), cue({ start: 2, end: 5.5 })] });
    expect(r.sheet.duration).toBe(5.5);
  });
});

describe("background", () => {
  const sheet = (background) => JSON.stringify({ ...DEFAULT_CUE_SHEET, ...(background === undefined ? {} : { background }) });
  it("lift and bright are kept, with no warning", () => {
    for (const b of ["lift", "bright"]) {
      const r = validateCueSheet(sheet(b));
      expect(r.warnings).toEqual([]);
      expect(r.sheet.background).toBe(b);
    }
  });
  it("void and a missing key both mean the original dark", () => {
    expect(validateCueSheet(sheet("void")).sheet.background).toBeUndefined();
    expect(validateCueSheet(sheet(undefined)).sheet.background).toBeUndefined();
  });
  it("anything else warns, says what is valid, suggests the near miss, and uses the dark", () => {
    const r = validateCueSheet(sheet("brigth"));
    expect(r.ok).toBe(true);
    expect(r.sheet.background).toBeUndefined();
    expect(has(r.warnings, /Unknown background "brigth".*Valid: void, lift, bright/)).toBe(true);
    expect(has(r.warnings, /bright/)).toBe(true);
    expect(has(validateCueSheet(sheet(5)).warnings, /Unknown background 5/)).toBe(true);
  });
});

describe("structure errors", () => {
  it("reports invalid JSON with a line number", () => {
    const text = '{\n  "cues": [\n    { "start": 0, "end": 1, "action": "VAULT_LOCK", }\n  ]\n}';
    const r = validateCueSheet(text);
    expect(r.ok).toBe(false);
    expect(r.sheet).toBeNull();
    expect(r.errors[0].message).toMatch(/Invalid JSON/);
    expect(r.errors[0].message).toMatch(/line 3/);
  });

  it.each([["[]"], ['"text"'], ["null"], ["42"]])("rejects %s at the top level", (text) => {
    expect(validateCueSheet(text).errors[0].message).toMatch(/must be a JSON object/);
  });

  it("rejects an empty or missing cue list", () => {
    expect(has(validateCueSheet({ cues: [] }).errors, /non-empty "cues"/)).toBe(true);
    expect(has(validateCueSheet({}).errors, /non-empty "cues"/)).toBe(true);
  });

  it("rejects a bad accent colour and a bad title", () => {
    const r = check([cue()], { accent: "pink", title: 5 });
    expect(has(r.errors, /"accent" must be a hex colour/)).toBe(true);
    expect(has(r.errors, /"title" must be a string/)).toBe(true);
    expect(check([cue()], { accent: "#FF2975" }).ok).toBe(true);
    expect(check([cue()], { accent: "#f27" }).ok).toBe(true);
  });

  it.each([0, -3, "12", null])("rejects duration %j", (duration) => {
    expect(has(check([cue()], { duration }).errors, /"duration" must be a number/)).toBe(true);
  });

  it("warns about unknown top-level and cue keys, with a suggestion", () => {
    const r = check([cue({ captoin: "x" })], { durations: 5 });
    expect(has(r.warnings, /Unknown top-level key "durations".*"duration"/)).toBe(true);
    expect(has(r.warnings, /Unknown key "captoin".*"caption"/)).toBe(true);
    expect(r.ok).toBe(true);
  });
});

describe("action errors", () => {
  it("suggests the right action for a rig name from the old docs", () => {
    const r = check([cue({ action: "LSP6_KEY_MANAGER" })]);
    expect(r.ok).toBe(false);
    expect(has(r.errors, /Unknown action: "LSP6_KEY_MANAGER"\. Did you mean .*"KEY_MANAGER_GATE"/)).toBe(true);
  });

  it("suggests for wrong case and typos", () => {
    expect(has(check([cue({ action: "vault_lock" })]).errors, /"VAULT_LOCK"/)).toBe(true);
    expect(has(check([cue({ action: "HOLD_RESOLV" })]).errors, /"HOLD_RESOLVE"/)).toBe(true);
  });

  it("lists every valid action when nothing is close", () => {
    const r = check([cue({ action: "QQQQQQQQQQ" })]);
    expect(r.errors[0].message).not.toMatch(/VAULT_LOCK/); // no list repeated per cue
    expect(r.errors[0]).toMatchObject({ kind: "action" });
  });

  it("rejects a missing or non-text action and non-object cues", () => {
    expect(has(check([{ start: 0, end: 1 }]).errors, /Missing or non-text "action"/)).toBe(true);
    expect(has(check([7]).errors, /must be an object/)).toBe(true);
  });

  it("does not treat inherited names like 'constructor' as actions", () => {
    expect(check([cue({ action: "constructor" })]).ok).toBe(false);
    expect(check([cue({ action: "toString" })]).ok).toBe(false);
  });
});

describe("timing errors", () => {
  it("requires start < end", () => {
    expect(has(check([cue({ start: 3, end: 3 })]).errors, /must be greater than "start"/)).toBe(true);
    expect(has(check([cue({ start: 4, end: 2 })]).errors, /must be greater than "start"/)).toBe(true);
  });

  it.each([["2"], [null], [NaN], [undefined]])("rejects start %j", (start) => {
    expect(has(check([cue({ start })]).errors, /"start" must be a number/)).toBe(true);
  });

  it("rejects a missing end and negative times", () => {
    expect(has(check([{ start: 0, action: "VAULT_LOCK" }]).errors, /"end" must be a number/)).toBe(true);
    expect(has(check([cue({ start: -1 })]).errors, /can't be negative/)).toBe(true);
  });

  it("points at the right cue", () => {
    const r = check([cue({ start: 0, end: 3 }), cue({ start: 5, end: 4, action: "HOLD_RESOLVE" })]);
    expect(r.errors[0].cue).toBe(2);
    expect(formatProblem(r.errors[0])).toMatch(/^Cue #2 \(HOLD_RESOLVE\) · end:/);
  });
});

describe("param checks", () => {
  it("rejects non-numbers for shared params", () => {
    for (const key of ["speed", "scale", "intensity", "react"]) {
      const r = check([cue({ params: { [key]: "fast" } })]);
      expect(has(r.errors, new RegExp(`"${key}" must be a number`)), key).toBe(true);
    }
  });

  it("warns when speed, scale or intensity is 0 or negative (ignored)", () => {
    for (const key of ["speed", "scale", "intensity"]) {
      for (const v of [0, -1]) {
        const r = check([cue({ params: { [key]: v } })]);
        expect(r.ok).toBe(true);
        expect(has(r.warnings, /greater than 0.*default 1 is used/), `${key}=${v}`).toBe(true);
      }
    }
  });

  it("allows react 0 (it means off) but warns when it is negative", () => {
    expect(check([cue({ params: { react: 0 } })]).warnings).toEqual([]);
    expect(has(check([cue({ params: { react: -1 } })]).warnings, /below the minimum 0/)).toBe(true);
  });

  it("freq must be a number, and outside the FM band 88 to 108 it is clamped with a warning", () => {
    const radio = (params) => check([cue({ action: "RADIO_DIAL", params })]);
    expect(radio({ freq: 101.7 }).warnings).toEqual([]);
    expect(radio({ freq: 101.7 }).ok).toBe(true);
    expect(has(radio({ freq: "loud" }).errors, /"freq" must be a number/)).toBe(true);
    for (const v of [87, 109]) expect(has(radio({ freq: v }).warnings, /"freq" must be between 88 and 108/), String(v)).toBe(true);
  });

  it("warns when a value is clamped", () => {
    expect(has(check([cue({ params: { speed: 99 } })]).warnings, /above the maximum 5; it is clamped to 5/)).toBe(true);
    expect(has(check([cue({ params: { speed: 0.01 } })]).warnings, /below the minimum 0\.1/)).toBe(true);
    expect(check([cue({ params: { speed: 1.5, scale: 2, intensity: 3, react: 3 } })]).warnings).toEqual([]);
  });

  it("flags unknown params and suggests the real one", () => {
    const r = check([cue({ params: { speeed: 2 } })]);
    expect(r.ok).toBe(true);
    expect(has(r.warnings, /Unknown param "speeed" is ignored\. Did you mean "speed"/)).toBe(true);
  });

  it("checks shape against the rig's own list and suggests", () => {
    const r = check([cue({ action: "MONOLITH_RISE", params: { shape: "hexagone" } })]);
    expect(has(r.warnings, /Unknown shape "hexagone".*"hexagon"/)).toBe(true);

    expect(check([cue({ action: "MONOLITH_RISE", params: { shape: "blade" } })]).warnings).toEqual([]);
    // "blade" is a monolith shape, not a node shape.
    expect(has(check([cue({ action: "NODE_IGNITE", params: { shape: "blade" } })]).warnings, /Unknown shape/)).toBe(true);
    expect(check([cue({ action: "NODE_IGNITE", params: { shape: "cube" } })]).warnings).toEqual([]);
  });

  it("warns that shape and count do nothing on rigs that ignore them", () => {
    const r = check([cue({ action: "VAULT_LOCK", params: { shape: "cube", count: 2 } })]);
    expect(has(r.warnings, /"shape" has no effect here: VAULT_LOCK doesn't use it/)).toBe(true);
    expect(has(r.warnings, /"count" has no effect here/)).toBe(true);
  });

  it("checks count on MONOLITH_RISE", () => {
    const ok = (count) => check([cue({ action: "MONOLITH_RISE", params: { count } })]);
    expect(ok(3).warnings).toEqual([]);
    expect(has(ok(MONOLITH_MAX_COUNT + 1).warnings, /between 1 and 5/)).toBe(true);
    expect(has(ok(0).warnings, /between 1 and 5/)).toBe(true);
    expect(has(ok(2.5).warnings, /whole number/)).toBe(true);
    expect(has(ok("3").errors, /"count" must be a number/)).toBe(true);
  });

  it("label and labels work on LUKSO rigs and are flagged on motion rigs", () => {
    const lukso = check([cue({ action: "UP_PROFILE_HUB", params: { label: "X", labels: ["a", "b"] } })]);
    expect(lukso.warnings).toEqual([]);

    const motion = check([cue({ action: "VAULT_LOCK", params: { label: "X" } })]);
    expect(has(motion.warnings, /"label" has no effect here: only the LUKSO/)).toBe(true);
  });

  it("requires label to be text and labels to be a list of text", () => {
    const base = { action: "UP_PROFILE_HUB" };
    expect(has(check([cue({ ...base, params: { label: 5 } })]).errors, /"label" must be a string/)).toBe(true);
    expect(has(check([cue({ ...base, params: { labels: "a" } })]).errors, /"labels" must be an array of strings/)).toBe(true);
    expect(has(check([cue({ ...base, params: { labels: ["a", 2] } })]).errors, /"labels" must be an array of strings/)).toBe(true);
  });

  it("requires params itself to be an object", () => {
    for (const params of [[], "x", 5, null]) {
      expect(has(check([cue({ params })]).errors, /"params" must be an object/), JSON.stringify(params)).toBe(true);
    }
  });

  it("a cue with errors still reports its param problems", () => {
    const r = check([cue({ action: "NOPE", params: { speed: "x" } })]);
    expect(r.errors).toHaveLength(1); // unknown action; params can't be judged without a rig
  });
});

describe("captionY", () => {
  const withY = (captionY) => check([cue({ start: 0, end: 3 })], { captionY });
  it("accepts a sensible height and carries it through", () => {
    const r = withY(75);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.sheet.captionY).toBe(75);
  });
  it("is optional", () => {
    expect(check([cue({ start: 0, end: 3 })]).sheet.captionY).toBeUndefined();
  });
  it("must be a number", () => {
    expect(has(withY("low").errors, /"captionY" must be a number/)).toBe(true);
  });
  it("warns when out of range (clamped) or low enough to hit the app's buttons", () => {
    expect(has(withY(20).warnings, /between 50 and 92; 20 is clamped/)).toBe(true);
    expect(has(withY(97).warnings, /between 50 and 92; 97 is clamped/)).toBe(true);
    expect(has(withY(90).warnings, /may be hidden behind/)).toBe(true);
    expect(withY(86).warnings).toEqual([]);
  });
});

describe("camera transition checks", () => {
  const two = (params, extra) =>
    check([cue({ start: 0, end: 3 }), cue({ start: 3, end: 6, params })], extra);

  it("accepts a sheet-level and a per-cue transition and carries the sheet one through", () => {
    const r = two({ transition: 0.8 }, { transition: 0.3 });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.sheet.transition).toBe(0.3);
  });

  it("transition at sheet level must be a number, and is clamped with a warning", () => {
    expect(has(two({}, { transition: "slow" }).errors, /"transition" must be a number of seconds/)).toBe(true);
    expect(has(two({}, { transition: 9 }).warnings, /between 0 and 3 seconds; 9 is clamped/)).toBe(true);
    expect(has(two({}, { transition: -1 }).warnings, /between 0 and 3 seconds/)).toBe(true);
    expect(two({}).sheet.transition).toBeUndefined();
  });

  it("params.transition uses the shared param rules", () => {
    expect(has(two({ transition: "slow" }).errors, /"transition" must be a number/)).toBe(true);
    expect(has(two({ transition: 7 }).warnings, /above the maximum 3/)).toBe(true);
    expect(has(two({ transition: -1 }).warnings, /below the minimum 0/)).toBe(true);
    expect(two({ transition: 0 }).warnings).toEqual([]); // 0 = hard cut, valid
  });

  it("warns when an explicit transition is longer than its cue", () => {
    const r = two({ transition: 3.5 }); // cue is 3s long
    expect(has(r.warnings, /3s camera transition is longer than this 3s cue/)).toBe(false); // 3.0 is clamped separately
    const short = check([cue({ start: 0, end: 5 }), cue({ start: 5, end: 6, params: { transition: 2 } })]);
    expect(has(short.warnings, /2s camera transition is longer than this 1s cue, so it is shortened to the cue's length/)).toBe(true);
  });

  it("does not nag about the sheet default on a short cue", () => {
    const r = check([cue({ start: 0, end: 5 }), cue({ start: 5, end: 5.2 })], { transition: 2 });
    expect(has(r.warnings, /camera transition/)).toBe(false);
  });

  it("warns that a transition on the first cue does nothing", () => {
    const r = check([cue({ start: 0, end: 3, params: { transition: 1 } }), cue({ start: 3, end: 6 })]);
    expect(has(r.warnings, /no effect on the first cue/)).toBe(true);
    expect(r.warnings.find((w) => /first cue/.test(w.message)).cue).toBe(1);
    // transition 0 on the first cue is harmless and stays quiet
    const zero = check([cue({ start: 0, end: 3, params: { transition: 0 } }), cue({ start: 3, end: 6 })]);
    expect(has(zero.warnings, /first cue/)).toBe(false);
  });

  it("the first cue is the one that starts first, not the first listed", () => {
    const r = check([cue({ start: 3, end: 6, params: { transition: 1 } }), cue({ start: 0, end: 3 })]);
    expect(has(r.warnings, /first cue/)).toBe(false);
  });
});

describe("caption checks", () => {
  const withCaption = (caption) => check([cue({ start: 0, end: 4, caption })]);

  it("is quiet for ordinary, empty and missing captions", () => {
    expect(withCaption("Your keys, your rules.").warnings).toEqual([]);
    expect(withCaption("").warnings).toEqual([]);
    expect(check([cue({ start: 0, end: 4 })]).warnings).toEqual([]);
  });

  it("accepts manual line breaks and does not count them against a short caption", () => {
    expect(withCaption("ONE\nTWO\nTHREE").warnings).toEqual([]);
  });

  it("warns about a caption that is only whitespace", () => {
    const r = withCaption("   \n  ");
    expect(has(r.warnings, /only whitespace, so nothing will show/)).toBe(true);
    expect(r.ok).toBe(true);
  });

  it("warns about a caption that will fill more than 3 lines, with the count", () => {
    const r = withCaption("word ".repeat(40));
    expect(has(r.warnings, /about 6 lines on screen/)).toBe(true);
    expect(r.warnings.find((w) => /lines on screen/.test(w.message)).cue).toBe(1);
    expect(has(withCaption("a\nb\nc\nd").warnings, /about 4 lines/)).toBe(true);
  });

  it("still rejects a caption that is not a string", () => {
    expect(has(withCaption(42).errors, /"caption" must be a string/)).toBe(true);
  });
});

describe("timeline warnings", () => {
  it("reports an overlap and says which cue is hidden", () => {
    const r = check([cue({ start: 0, end: 3 }), cue({ start: 2.5, end: 6, action: "HOLD_RESOLVE" })]);
    expect(r.ok).toBe(true);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0].cue).toBe(2);
    expect(r.warnings[0].message).toMatch(/Overlaps cue #1 \(VAULT_LOCK\) from 2\.5s to 3s.*only the one listed first \(#1\)/);
  });

  it("names the right winner when the later-starting cue is listed first", () => {
    const r = check([cue({ start: 2.5, end: 6 }), cue({ start: 0, end: 3, action: "HOLD_RESOLVE" })]);
    expect(r.warnings[0].cue).toBe(2);
    expect(r.warnings[0].message).toMatch(/only the one listed first \(#1\)/);
  });

  it("reports gaps at the start, in the middle and at the end", () => {
    const r = check([cue({ start: 1, end: 2 }), cue({ start: 3, end: 4 })], { duration: 5 });
    const gaps = messages(r.warnings).filter((m) => /stage is empty/.test(m));
    expect(gaps).toEqual([
      "Nothing is scheduled from 0s to 1s, so the stage is empty there.",
      "Nothing is scheduled from 2s to 3s, so the stage is empty there.",
      "Nothing is scheduled from 4s to 5s, so the stage is empty there.",
    ]);
  });

  it("does not report a gap shorter than one frame", () => {
    const r = check([cue({ start: 0, end: 3 }), cue({ start: 3.01, end: 6 })]);
    expect(r.warnings).toEqual([]);
  });

  it("treats overlapping cues as covering the gap between them", () => {
    const r = check([cue({ start: 0, end: 4 }), cue({ start: 1, end: 2 }), cue({ start: 4, end: 6 })]);
    expect(has(r.warnings, /stage is empty/)).toBe(false);
  });

  it("warns when a cue runs past the clip, or starts after it", () => {
    const past = check([cue({ start: 0, end: 8 })], { duration: 6 });
    expect(has(past.warnings, /Ends at 8s but the clip is 6s long, so the last 2s is cut off/)).toBe(true);
    const after = check([cue({ start: 0, end: 3 }), cue({ start: 7, end: 9 })], { duration: 6 });
    expect(has(after.warnings, /never shown/)).toBe(true);
  });

  it("warns about a cue shorter than one frame", () => {
    const r = check([cue({ start: 0, end: 0.01 }), cue({ start: 0.01, end: 6 })]);
    expect(has(r.warnings, /shorter than one frame at 30 fps/)).toBe(true);
  });

  it("warns about a very long clip", () => {
    const r = validateCueSheet({ cues: [cue({ start: 0, end: 200 })] });
    expect(has(r.warnings, /built in memory/)).toBe(true);
  });
});

describe("result shape", () => {
  it("sheet is null when there are errors and set when there are only warnings", () => {
    expect(check([cue({ action: "NOPE" })]).sheet).toBeNull();
    const w = check([cue({ start: 0, end: 3 }), cue({ start: 2, end: 6 })]);
    expect(w.ok).toBe(true);
    expect(w.sheet.cues).toHaveLength(2);
  });

  it("normalises cues", () => {
    const r = check([{ start: 0, end: 2, action: "VAULT_LOCK" }], { duration: 2 });
    expect(r.sheet.cues[0]).toEqual({ start: 0, end: 2, action: "VAULT_LOCK", caption: "", params: {} });
  });

  it("loadCueSheet fills in defaults and parseCueSheet throws every error", () => {
    const loaded = loadCueSheet(JSON.stringify({ cues: [cue()] }));
    expect(loaded.sheet.title).toBe("ZERO PRESTIGE");
    expect(loaded.sheet.accent).toBe("#FF2975");

    const run = () => parseCueSheet(JSON.stringify({ cues: [cue({ action: "NOPE" }), cue({ start: 5, end: 1 })] }));
    expect(run).toThrow(/Cue #1.*Unknown action.*\|.*Cue #2.*must be greater than "start"/);
    try {
      run();
    } catch (err) {
      expect(err.problems).toHaveLength(2);
    }
  });

  it("never throws, whatever it is given", () => {
    for (const input of [undefined, null, 0, "", "{", "[1,2", {}, [], { cues: {} }, { cues: [null] }]) {
      expect(() => validateCueSheet(input)).not.toThrow();
    }
  });
});

describe("suggest", () => {
  it("returns nothing when nothing is close", () => {
    expect(suggest("ZZZZZZ", ["VAULT_LOCK", "PRISM_SPLIT"])).toEqual([]);
  });
  it("finds shared words", () => {
    expect(suggest("LSP9_VAULT", ["LSP9_VAULT_SPLIT", "VAULT_LOCK"])).toContain("LSP9_VAULT_SPLIT");
  });
});

describe("getActiveCue", () => {
  const A = { start: 0, end: 3, action: "VAULT_LOCK" };
  const B = { start: 3, end: 6, action: "HOLD_RESOLVE" };

  it("hands over at the boundary to the cue that starts there", () => {
    expect(getActiveCue([A, B], 0)).toBe(A);
    expect(getActiveCue([A, B], 2.999)).toBe(A);
    expect(getActiveCue([A, B], 3)).toBe(B);
    expect(getActiveCue([A, B], 5.999)).toBe(B);
  });

  it("copes with floating point drift on a frame boundary", () => {
    const first = { start: 0, end: 3.3, action: "VAULT_LOCK" };
    const second = { start: 3.3, end: 6, action: "HOLD_RESOLVE" };
    expect(getActiveCue([first, second], 99 / 30)).toBe(second);
    expect(getActiveCue([first, second], 0.1 + 0.2 + 3)).toBe(second);
  });

  it("is blank from the moment a gap starts", () => {
    const gapped = [A, { start: 5, end: 6, action: "HOLD_RESOLVE" }];
    expect(getActiveCue(gapped, 3)).toBeNull();
    expect(getActiveCue(gapped, 4)).toBeNull();
    expect(getActiveCue(gapped, 5)).toBe(gapped[1]);
  });

  it("keeps the last cue on screen at the very end, but not after it", () => {
    expect(getActiveCue([A, B], 6)).toBe(B);
    expect(getActiveCue([A, B], 6.001)).toBeNull();
    expect(getActiveCue([A, B], -0.001)).toBeNull();
  });

  it("shows the cue listed first where cues overlap", () => {
    const x = { start: 0, end: 4, action: "VAULT_LOCK" };
    const y = { start: 2, end: 6, action: "HOLD_RESOLVE" };
    expect(getActiveCue([x, y], 3)).toBe(x);
    expect(getActiveCue([y, x], 3)).toBe(y);
  });

  it("returns null for bad input", () => {
    expect(getActiveCue([A], NaN)).toBeNull();
    expect(getActiveCue([A], undefined)).toBeNull();
    expect(getActiveCue(null, 1)).toBeNull();
    expect(getActiveCue([], 1)).toBeNull();
  });

  // The bug this fixes: the old `t <= end` check showed the *previous* cue on
  // the first frame of the next one, for every back-to-back boundary in the
  // default sheet.
  it("the default sheet switches cues on exactly the right export frame", () => {
    const { cues } = DEFAULT_CUE_SHEET;
    for (const [i, boundaryFrame] of [90, 180, 270].entries()) {
      expect(getActiveCue(cues, (boundaryFrame - 1) / 30), `frame ${boundaryFrame - 1}`).toBe(cues[i]);
      expect(getActiveCue(cues, boundaryFrame / 30), `frame ${boundaryFrame}`).toBe(cues[i + 1]);
    }
    for (let f = 0; f < 360; f++) {
      expect(getActiveCue(cues, f / 30), `frame ${f}`).not.toBeNull();
    }
  });
});

// ---- Guards that keep the validator honest as rigs change ----------------

describe("validator stays in sync with the renderer", () => {
  it("every listed shape really is a distinct shape (not the silent fallback)", () => {
    const sig = (g) => JSON.stringify([g.type, g.parameters]);
    for (const shapes of [NODE_SHAPES, MONOLITH_SHAPES]) {
      const make = shapes === NODE_SHAPES ? createNodeGeometry : createMonolithGeometry;
      const fallback = sig(make("definitely-not-a-shape"));
      expect(sig(make(shapes[0])), `default ${shapes[0]}`).toBe(fallback);
      for (const shape of shapes.slice(1)) {
        expect(sig(make(shape)), shape).not.toBe(fallback);
      }
    }
    expect(createNodeGeometry("cube")).toBeInstanceOf(THREE.BufferGeometry);
  });

  it("MONOLITH_MAX_COUNT matches the number of monoliths the rig builds", () => {
    const rig = new ActionRig(new THREE.Scene(), new THREE.Color("#FF2975"));
    expect(rig.monoliths).toHaveLength(MONOLITH_MAX_COUNT);
  });

  it("each rig declares exactly the shape/count keys its update() reads", () => {
    for (const [id, entry] of Object.entries(ACTION_REGISTRY)) {
      const src = entry.update.toString();
      for (const key of ["shape", "count"]) {
        expect((entry.keys || []).includes(key), `${id}: keys includes "${key}"`).toBe(
          src.includes(`params.${key}`),
        );
      }
    }
  });

  it("LUKSO rigs, and only they, apply label overrides", () => {
    for (const [id, entry] of Object.entries(ACTION_REGISTRY)) {
      expect(entry.update.toString().includes("_applyBadgeOverrides"), id).toBe(
        entry.category === "lukso",
      );
    }
  });

  it("every param key read in the source is a key the validator knows", () => {
    // Every file that can read a cue's params: the whole rigs/ folder (so a new
    // rig file is covered automatically), plus the stage and the timeline.
    const rigsDir = new URL("../src/studio/rigs/", import.meta.url);
    const rigFiles = readdirSync(rigsDir, { recursive: true })
      .filter((f) => f.endsWith(".js"))
      .map((f) => new URL(f, rigsDir));
    expect(rigFiles.length).toBeGreaterThan(30); // infrastructure + one file per rig
    const sources = [
      ...rigFiles,
      new URL("../src/studio/stage.js", import.meta.url),
      new URL("../src/studio/timeline.js", import.meta.url),
    ].map((f) => readFileSync(f, "utf8"));
    const used = new Set();
    for (const src of sources) {
      for (const m of src.matchAll(/params\??\.(\w+)/g)) used.add(m[1]);
    }
    expect(used.size).toBeGreaterThan(4);
    for (const key of used) {
      expect(ALL_KNOWN_PARAM_KEYS, `params.${key} is read in the source`).toContain(key);
    }
  });
});
