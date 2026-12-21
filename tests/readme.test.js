import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ACTION_REGISTRY } from "../src/studio/actions.js";
import { TEMPLATES } from "../src/studio/templates.js";
import { validateCueSheet } from "../src/studio/validate.js";
import { BACKGROUNDS, PALETTE_IDS } from "../src/studio/background.js";
import { PALETTES } from "../src/studio/palettes.js";

// The README and the docs folder are read by visitors, so they are held to the
// code: counts, links, the sample sheet and the file tree cannot drift quietly.

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    if (["node_modules", "dist", ".git", ".wrangler"].includes(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
};

const docsDir = join(root, "docs");
const DOCS = [
  "README.md",
  ...walk(docsDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.slice(root.length + 1)),
];

const entries = Object.values(ACTION_REGISTRY);
const byCategory = (c) => entries.filter((e) => e.category === c).length;

const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");

const headingSlugs = (text) => {
  const slugs = new Set();
  let inFence = false;
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = /^#{1,6}\s+(.*)$/.exec(line);
    if (m) slugs.add(slug(m[1].replace(/`/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")));
  }
  return slugs;
};

describe("README and docs: structure", () => {
  it.each(DOCS)("%s has balanced code fences", (file) => {
    const fences = read(file)
      .split("\n")
      .filter((l) => /^\s*```/.test(l)).length;
    expect(fences % 2).toBe(0);
  });

  it.each(DOCS)("%s has no patch-history wording", (file) => {
    expect(read(file)).not.toMatch(/\bpatch\s+\d+\b/i);
  });

  it.each(DOCS)("%s links only to files and headings that exist", (file) => {
    const text = read(file).replace(/```[\s\S]*?```/g, "");
    const bad = [];
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1];
      if (/^(https?:|mailto:)/.test(target)) continue;
      const [path, anchor] = target.split("#");
      const dest = path ? resolve(root, dirname(file), path) : join(root, file);
      if (!existsSync(dest)) {
        bad.push(`${target} (no such file)`);
        continue;
      }
      if (anchor && dest.endsWith(".md") && !headingSlugs(readFileSync(dest, "utf8")).has(anchor)) {
        bad.push(`${target} (no such heading)`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("the README stays a short front page", () => {
    expect(Buffer.byteLength(read("README.md"))).toBeLessThan(12 * 1024);
  });

  it("the README points to every doc", () => {
    const readme = read("README.md");
    for (const f of DOCS.filter((d) => d !== "README.md")) {
      expect(readme, f).toContain(f);
    }
  });

  it("the README has no licence or open-source wording (not decided)", () => {
    expect(read("README.md")).not.toMatch(/\blicen[sc]e\b|open[- ]source/i);
  });

  it("the README screenshots exist", () => {
    const imgs = [...read("README.md").matchAll(/src="(docs\/img\/[^"]+)"/g)].map((m) => m[1]);
    expect(imgs.length).toBeGreaterThanOrEqual(3);
    for (const i of imgs) expect(existsSync(join(root, i)), i).toBe(true);
  });
});

describe("README: counts match the code", () => {
  const readme = read("README.md");

  it("rig counts", () => {
    const m = /\*\*(\d+) rigs\*\* \((\d+) motion, (\d+) LUKSO[^,]*, (\d+) music\)/.exec(readme);
    expect(m, "rig count line").not.toBeNull();
    expect(Number(m[1])).toBe(entries.length);
    expect(Number(m[2])).toBe(byCategory("motion"));
    expect(Number(m[3])).toBe(byCategory("lukso"));
    expect(Number(m[4])).toBe(byCategory("music"));
    expect(byCategory("motion") + byCategory("lukso") + byCategory("music")).toBe(entries.length);
  });

  it("template counts", () => {
    const m = /\*\*(\d+) built-in templates\*\* \((\d+) LUKSO, (\d+) music, (\d+) general\)/.exec(readme);
    expect(m, "template count line").not.toBeNull();
    const g = (name) => TEMPLATES.filter((t) => t.group === name).length;
    expect(Number(m[1])).toBe(TEMPLATES.length);
    expect(Number(m[2])).toBe(g("LUKSO"));
    expect(Number(m[3])).toBe(g("Music"));
    expect(Number(m[4])).toBe(g("General"));
  });

  it("background counts", () => {
    const m = /\*\*(\d+) backgrounds\.\*\*[^()]*?(\d+) fixed-colour palettes \((\d+) for LUKSO, (\d+) for music\)/.exec(
      readme,
    );
    expect(m, "background count line").not.toBeNull();
    expect(Number(m[1])).toBe(BACKGROUNDS.length);
    expect(Number(m[2])).toBe(PALETTE_IDS.length);
    const g = (name) => PALETTE_IDS.filter((id) => PALETTES[id].group === name).length;
    expect(Number(m[3])).toBe(g("LUKSO"));
    expect(Number(m[4])).toBe(g("Music"));
  });

  it("the sample cue sheet is valid, with no warnings", () => {
    const block = /```json\n([\s\S]*?)\n```/.exec(readme);
    expect(block, "json sample").not.toBeNull();
    const r = validateCueSheet(block[1]);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.ok).toBe(true);
  });
});

describe("docs/architecture.md matches the tree", () => {
  const arch = read("docs/architecture.md");
  const files = walk(root).filter((f) => !f.includes(`${root}/docs/`));
  const names = new Set(files.map((f) => f.split("/").pop()));

  it("the file counts per rig folder match the disk and the registry", () => {
    for (const cat of ["motion", "lukso", "music"]) {
      const onDisk = readdirSync(join(root, "src/studio/rigs", cat)).filter((f) => f.endsWith(".js")).length;
      const line = arch.split("\n").find((l) => new RegExp(`${cat}/\\s`).test(l));
      expect(line, cat).toBeDefined();
      const fileCount = /(\d+) files/.exec(line);
      expect(fileCount, `${cat} files`).not.toBeNull();
      expect(Number(fileCount[1])).toBe(onDisk);
      const rigCount = new RegExp(`(\\d+) (?:${cat}|LUKSO[^)]*?) rigs`, "i").exec(line);
      expect(rigCount, `${cat} rigs`).not.toBeNull();
      expect(Number(rigCount[1])).toBe(byCategory(cat));
    }
  });

  it("every source file in src/, src/studio and src/ui is named in the tree", () => {
    const missing = [];
    for (const dir of ["src", "src/studio", "src/ui"]) {
      for (const f of readdirSync(join(root, dir))) {
        if (!f.endsWith(".js")) continue;
        if (!arch.includes(f)) missing.push(`${dir}/${f}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("every file named in the tree exists", () => {
    const tree = /```text\n([\s\S]*?)\n```/.exec(arch);
    expect(tree, "tree block").not.toBeNull();
    const gone = [];
    for (const line of tree[1].split("\n")) {
      const m = /[├└]── ([\w.-]+\.(?:js|mjs|json|html|yml|jpg|md))\b/.exec(line);
      if (m && !names.has(m[1])) gone.push(m[1]);
    }
    expect(gone).toEqual([]);
  });
});

describe("docs/templates.md matches the built-in templates", () => {
  const doc = read("docs/templates.md");

  it("has a section for every template, with its rigs in cue order", () => {
    const sections = doc.split(/^### /m).slice(1);
    for (const t of TEMPLATES) {
      const sec = sections.find((s) => s.startsWith(t.name));
      expect(sec, t.name).toBeDefined();
      const rigs = [...sec.matchAll(/^\|\s*\d+\s*\|[^|]*\|\s*`([A-Z0-9_]+)`/gm)].map((m) => m[1]);
      expect(rigs, t.name).toEqual(t.sheet.cues.map((c) => c.action));
    }
  });

  it("has no section for a template that no longer exists", () => {
    const headings = [...doc.matchAll(/^### (.*)$/gm)].map((m) => m[1]);
    expect(headings.length).toBe(TEMPLATES.length);
    for (const h of headings) {
      expect(TEMPLATES.some((t) => h.startsWith(t.name)), h).toBe(true);
    }
  });
});
