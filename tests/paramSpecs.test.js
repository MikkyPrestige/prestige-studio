import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig, ACTION_REGISTRY } from "../src/studio/actions.js";
import { PARAM_LIMITS } from "../src/studio/rigs/limits.js";
import { MONOLITH_MAX_COUNT, MONOLITH_SHAPES, NODE_SHAPES } from "../src/studio/rigs/shapes.js";
import { BADGE_DEFAULTS, DEFAULT_BPM, DEFAULT_COUNT, paramSpecs } from "../src/studio/paramSpecs.js";
import { BPM_RANGE, FREQ_RANGE, VINYL_STYLES } from "../src/studio/validate.js";

const IDS = Object.keys(ACTION_REGISTRY);
const LUKSO = IDS.filter((id) => ACTION_REGISTRY[id].category === "lukso");
const keysOf = (id) => paramSpecs(id).fields.map((f) => f.key);
const field = (id, key) => paramSpecs(id).fields.find((f) => f.key === key);

describe("paramSpecs", () => {
  it("is null for anything that is not a rig", () => {
    for (const v of ["NOPE", "toString", "", null, undefined, 5]) expect(paramSpecs(v)).toBeNull();
  });

  it("every rig gets the five shared settings, last, with the limits the renderer uses", () => {
    for (const id of IDS) {
      const f = paramSpecs(id).fields;
      expect(f.slice(-5).map((x) => x.key)).toEqual(["speed", "scale", "intensity", "react", "transition"]);
      for (const x of f.slice(-5)) {
        const L = PARAM_LIMITS[x.key];
        expect(x).toMatchObject({ kind: "number", min: L.min, max: L.max, default: L.default });
        expect(x.step).toBeGreaterThan(0);
        expect(x.label).toBeTruthy();
      }
    }
  });

  it("every setting a rig declares in its registry entry has a field (a new key must be added here)", () => {
    for (const id of IDS) {
      for (const key of ACTION_REGISTRY[id].keys || []) expect(keysOf(id), `${id}.${key}`).toContain(key);
    }
  });

  it("only rigs that declare a setting get its field", () => {
    for (const id of IDS) {
      const declared = new Set(ACTION_REGISTRY[id].keys || []);
      for (const key of ["shape", "count", "style", "bpm", "freq"]) expect(keysOf(id).includes(key), `${id}.${key}`).toBe(declared.has(key));
    }
  });

  it("shape lists match the rig: monolith shapes for the monolith, node shapes for the node rigs, the first is the default", () => {
    expect(field("MONOLITH_RISE", "shape")).toMatchObject({ kind: "choice", choices: MONOLITH_SHAPES });
    expect(field("NODE_IGNITE", "shape").choices).toEqual(NODE_SHAPES);
    expect(field("SIGNAL_ARC", "shape").choices).toEqual(NODE_SHAPES);
    expect(MONOLITH_SHAPES[0]).toBe("slab");
    expect(NODE_SHAPES[0]).toBe("octahedron");
  });

  it("count, style and bpm use the validator's ranges and the rigs' defaults", () => {
    expect(field("MONOLITH_RISE", "count")).toMatchObject({ kind: "int", min: 1, max: MONOLITH_MAX_COUNT, default: DEFAULT_COUNT });
    expect(field("VINYL_RECORD", "style")).toMatchObject({ kind: "choice", choices: VINYL_STYLES });
    for (const id of ["DRUM_PAD_MATRIX", "CHORD_PRISM"]) {
      expect(field(id, "bpm")).toMatchObject({ kind: "int", min: BPM_RANGE[0], max: BPM_RANGE[1], default: DEFAULT_BPM });
    }
  });

  it("freq is a station field limited to the FM band, only on RADIO_DIAL, default 101", () => {
    expect(field("RADIO_DIAL", "freq")).toMatchObject({ kind: "number", min: FREQ_RANGE[0], max: FREQ_RANGE[1], step: 0.1, default: 101 });
    expect(keysOf("RADIO_DIAL")).toEqual(["freq", "speed", "scale", "intensity", "react", "transition"]);
    expect(FREQ_RANGE).toEqual([88, 108]);
  });

  it("fields come in this order: badge text, the rig's own settings, then the shared ones", () => {
    expect(keysOf("LUKSO_NETWORK")).toEqual(["label", "labels", "speed", "scale", "intensity", "react", "transition"]);
    expect(keysOf("MONOLITH_RISE")).toEqual(["shape", "count", "speed", "scale", "intensity", "react", "transition"]);
    expect(keysOf("PORTAL_TUNNEL")).toEqual(["speed", "scale", "intensity", "react", "transition"]);
  });

  it("only LUKSO rigs have badge fields, and every LUKSO rig has defaults listed", () => {
    expect(Object.keys(BADGE_DEFAULTS).sort()).toEqual([...LUKSO].sort());
    for (const id of IDS) {
      const has = keysOf(id).includes("label");
      expect(has, id).toBe(ACTION_REGISTRY[id].category === "lukso");
    }
  });

  it("a rig with only a main badge has no 'labels' field", () => {
    expect(keysOf("SOCIAL_GRAPH_LINK")).not.toContain("labels");
    expect(keysOf("SEED_VS_UP_COMPARE")).toContain("labels");
  });

  it("the permission matrix says it adds ON / LOCKED itself", () => {
    expect(field("PERMISSION_MATRIX", "labels").note).toMatch(/ON/);
    expect(field("LUKSO_NETWORK", "labels").note).toBeNull();
  });
});

// The defaults are written down in paramSpecs.js. Build each LUKSO rig, take the badge
// list it hands to _applyBadgeOverrides, and check the written-down text is what it draws.
describe("badge defaults match what the rigs draw", () => {
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  function drawn(id) {
    const rig = new ActionRig(new THREE.Scene(), new THREE.Color("#FF2975"));
    let seen = null;
    const original = rig._applyBadgeOverrides.bind(rig);
    rig._applyBadgeOverrides = (badges, params) => { seen = badges; return original(badges, params); };
    rig.applyCue({ action: id, start: 0, end: 5, params: {} }, 0.5, 2.5, camera, null);
    return seen;
  }
  const bare = (e) => (e.suffix && e.defaultText.endsWith(e.suffix) ? e.defaultText.slice(0, -e.suffix.length) : e.defaultText);

  for (const id of LUKSO) {
    it(id, () => {
      const list = drawn(id);
      expect(list, "the rig applies badge overrides").toBeTruthy();
      expect(bare(list[0])).toBe(BADGE_DEFAULTS[id].label);
      expect(list.slice(1).map(bare)).toEqual(BADGE_DEFAULTS[id].labels);
    });
  }
});
