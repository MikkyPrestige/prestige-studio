// Generates rigs_and_shapes_reference.md from ACTION_REGISTRY.
//
//   npm run docs:rigs          write the file
//   npm run docs:rigs:check    exit 1 if the file is out of date (use in CI)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { ACTION_REGISTRY } from "../src/studio/actions.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = resolve(root, "rigs_and_shapes_reference.md");

const entries = Object.entries(ACTION_REGISTRY);
const motion = entries.filter(([, e]) => e.category === "motion");
const lukso = entries.filter(([, e]) => e.category === "lukso");

const esc = (s) => String(s).replace(/\|/g, "\\|");

function table(rows) {
  const lines = [
    "| Action ID | What you see | Rig-specific `params` |",
    "| :--- | :--- | :--- |",
  ];
  for (const [id, e] of rows) {
    const params = e.params.length
      ? e.params.map((p) => esc(p)).join("<br>")
      : "none";
    lines.push(`| \`${id}\` | ${esc(e.summary)} | ${params} |`);
  }
  return lines.join("\n");
}

const doc = `# ZERO PRESTIGE STUDIO: Rigs & Shapes Reference

> Generated from \`ACTION_REGISTRY\` in \`src/studio/actions.js\` by \`npm run docs:rigs\`. Do not edit by hand.

All **${entries.length} action rigs** (${motion.length} motion, ${lukso.length} LUKSO / Universal Profile) accepted in a cue sheet.

---

## Cue structure

\`\`\`json
{
  "title": "01 LUKSO ARCHITECTURE",
  "accent": "#FF2975",
  "duration": 12,
  "cues": [
    {
      "start": 0,
      "end": 4,
      "action": "UP_PROFILE_HUB",
      "caption": "On-screen caption text",
      "params": {
        "label": "CUSTOM PRIMARY LABEL",
        "labels": ["NODE A", "NODE B", "NODE C"],
        "speed": 1,
        "scale": 1,
        "intensity": 1
      }
    }
  ]
}
\`\`\`

An unknown \`action\` makes the cue sheet fail validation and the error lists every valid ID.

## Params that work on every rig

| Key | Type | Range | Effect |
| :--- | :--- | :--- | :--- |
| \`speed\` | number | 0.1 to 5 (default 1) | Multiplies continuous motion: spin, pulse, orbit, wave. Does not change cue timing or the 0 to 1 progress of rise, split, travel and similar one-shot moves. |
| \`scale\` | number | 0.2 to 3 (default 1) | Uniform scale of the rig. The camera is not scaled. |
| \`intensity\` | number | 0.2 to 3 (default 1) | Multiplies the bloom glow for the duration of the cue. \`NODE_IGNITE\` also scales node emission. |

## Badge overrides (LUKSO rigs only)

The ${lukso.length} LUKSO / Universal Profile rigs draw text badges. The ${motion.length} motion rigs have no text, so \`label\` and \`labels\` do nothing there.

| Key | Type | Effect |
| :--- | :--- | :--- |
| \`label\` | string | Replaces the primary badge text. |
| \`labels\` | string[] | Replaces the secondary badges in the order listed in each rig's row. Missing or blank entries keep their defaults. |

Text is uppercased automatically.

---

## Motion & geometry rigs (${motion.length})

${table(motion)}

## LUKSO & Universal Profile rigs (${lukso.length})

${table(lukso)}

---

## Determinism

Every rig is a pure function of \`(cue, progress, time)\`. Nothing carries over from the previous frame, so scrubbing, preview and the 1080x1920 @ 30fps MP4 export render identical frames for the same time.
`;

if (process.argv.includes("--check")) {
  const current = existsSync(outPath) ? readFileSync(outPath, "utf8") : "";
  if (current !== doc) {
    console.error(
      "rigs_and_shapes_reference.md is out of date. Run: npm run docs:rigs",
    );
    process.exit(1);
  }
  console.log("rigs_and_shapes_reference.md is up to date.");
} else {
  writeFileSync(outPath, doc);
  console.log(`Wrote ${outPath} (${entries.length} rigs).`);
}
