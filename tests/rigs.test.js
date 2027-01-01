import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ActionRig } from "../src/studio/actions.js";
import { PARTS, RIG_MODULES } from "../src/studio/rigs/modules.js";

const rigsDir = new URL("../src/studio/rigs/", import.meta.url);
const moduleFiles = ["motion", "lukso", "music"].flatMap((dir) =>
  readdirSync(new URL(`${dir}/`, rigsDir)).filter((f) => f.endsWith(".js")).map((f) => `${dir}/${f}`),
);
const source = (rel) => readFileSync(new URL(rel, rigsDir), "utf8");

describe("rig modules", () => {
  it("modules.js lists every rig file exactly once, and nothing else", () => {
    const listed = [...source("modules.js").matchAll(/from "\.\/((?:motion|lukso|music)\/[\w-]+\.js)"/g)].map((m) => m[1]);
    expect(listed.length).toBe(RIG_MODULES.length);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual([...moduleFiles].sort());
  });

  it("every module has parts and entries in the expected shape", () => {
    for (const m of RIG_MODULES) {
      expect(m.parts.length).toBeGreaterThan(0);
      expect(Object.keys(m.entries).length).toBeGreaterThan(0);
      for (const p of m.parts) {
        expect(typeof p.name).toBe("string");
        expect(typeof p.build).toBe("function");
        expect(p.group === null || typeof p.group === "string").toBe(true);
      }
      for (const [id, e] of Object.entries(m.entries)) {
        expect(id, id).toMatch(/^[A-Z][A-Z0-9_]+$/);
        expect(["motion", "lukso", "music"], id).toContain(e.category);
        expect(typeof e.summary, id).toBe("string");
        expect(Array.isArray(e.params), id).toBe(true);
        expect(typeof e.update, id).toBe("function");
      }
    }
  });

  it("rig ids, part names and groups are unique across all modules", () => {
    const ids = RIG_MODULES.flatMap((m) => Object.keys(m.entries));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(PARTS.map((p) => p.name)).size).toBe(PARTS.length);
    const groups = PARTS.map((p) => p.group).filter(Boolean);
    expect(new Set(groups).size).toBe(groups.length);
  });

  it("a rig's category matches the folder its file lives in", () => {
    for (const rel of moduleFiles) {
      const folder = rel.split("/")[0];
      const ids = [...source(rel).matchAll(/\n {2}([A-Z][A-Z0-9_]+): \{\n {4}category: "(\w+)"/g)];
      // moodRig() writes the entry itself, always as a music rig.
      for (const [, id] of source(rel).matchAll(/\bmoodRig\(\s*"([A-Z][A-Z0-9_]+)"/g)) ids.push([id, id, "music"]);
      expect(ids.length, rel).toBeGreaterThan(0);
      for (const [, id, category] of ids) expect(category, `${id} in ${rel}`).toBe(folder);
    }
  });

  it("construction creates every group under the root, in order, plus the monolith groups", () => {
    const scene = new THREE.Scene();
    const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
    const named = PARTS.filter((p) => p.group).map((p) => rig[p.group]);
    expect(named.every((g) => g instanceof THREE.Group)).toBe(true);
    const order = rig.root.children.filter((c) => named.includes(c));
    expect(order).toEqual(named);
    expect(rig.root.children.length).toBe(named.length + rig.monoliths.length);
  });
});

// The point of one-file-per-rig: a rig only touches what it built itself or
// what the shared stage provides. This catches a rig quietly depending on
// another rig's meshes (which would break if that rig changed or moved).
describe("rig modules are self-contained", () => {
  const sharedStage = new Set(
    (() => {
      const rigSrc = readFileSync(new URL("rig.js", rigsDir), "utf8");
      const fields = [...rigSrc.matchAll(/this\.(\w+)\s*=/g)].map((m) => m[1]);
      const methods = [...rigSrc.matchAll(/\n {2}(\w+)\(.*\) \{/g)].map((m) => m[1]);
      return [...fields, ...methods];
    })(),
  );
  // Fields the shared stage assigns for every rig to use.
  for (const f of ["root", "scene", "obsidianMat", "glowMat", "wireMat", "mutedWireMat", "accentColor", "accentHex", "badges", "monoliths"]) {
    sharedStage.add(f);
  }

  it.each(moduleFiles)("%s only reads what it builds or the shared stage provides", (rel) => {
    const src = source(rel);
    const assigned = new Set([...src.matchAll(/\brig\.(\w+)\s*=[^=]/g)].map((m) => m[1]));
    // The stage creates each group named in this module's own `parts`.
    for (const m of src.matchAll(/group: "(\w+)"/g)) assigned.add(m[1]);
    for (const m of src.matchAll(/\brig\.(\w+)\.push\(/g)) assigned.add(m[1]);
    const read = new Set([...src.matchAll(/\brig\.(\w+)/g)].map((m) => m[1]));
    for (const field of read) {
      expect(assigned.has(field) || sharedStage.has(field), `${rel} uses rig.${field}, which it neither builds nor gets from the stage`).toBe(true);
    }
  });

  it("the shared-stage list really comes from rig.js (guards the test itself)", () => {
    for (const f of ["applyCue", "_applyBadgeOverrides", "_registerBadge", "setAccentColor", "signalPulseMat"]) {
      if (f === "signalPulseMat") continue; // built by a part, not the stage
      expect(sharedStage.has(f), f).toBe(true);
    }
  });
});
