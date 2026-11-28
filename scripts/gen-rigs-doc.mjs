// Generates rigs_and_shapes_reference.md from ACTION_REGISTRY.
//
//   npm run docs:rigs          write the file
//   npm run docs:rigs:check    exit 1 if the file is out of date (use in CI)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { ACTION_REGISTRY, PARAM_LIMITS } from "../src/studio/actions.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = resolve(root, "rigs_and_shapes_reference.md");

const entries = Object.entries(ACTION_REGISTRY);
const motion = entries.filter(([, e]) => e.category === "motion");
const lukso = entries.filter(([, e]) => e.category === "lukso");

const range = (key) => {
  const l = PARAM_LIMITS[key];
  return `${l.min} to ${l.max} (default ${l.default})`;
};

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
  "transition": 0.5,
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
        "intensity": 1,
        "transition": 0.5
      }
    }
  ]
}
\`\`\`

The editor checks the sheet as you type and lists problems under it. **Errors** (bad JSON, unknown action, \`start\` not before \`end\`, wrong types) stop the sheet from being applied. **Warnings** (overlapping cues, gaps where the stage is empty, cues cut off by \`duration\`, params that are clamped, ignored or do nothing on that rig, unknown \`shape\` names) still apply, but are probably not what you meant. Cue times are half-open: a cue runs from \`start\` up to but not including \`end\`, so a cue that starts at 3.0 takes over from one that ends at 3.0 on exactly that frame. If cues overlap, the one listed first is shown.

## Params that work on every rig

| Key | Type | Range | Effect |
| :--- | :--- | :--- | :--- |
| \`speed\` | number | ${range("speed")} | Multiplies continuous motion: spin, pulse, orbit, wave. Does not change cue timing, the 0 to 1 progress of rise, split and travel moves, or audio-driven motion. |
| \`scale\` | number | ${range("scale")} | Uniform scale of the rig. The camera is not scaled. |
| \`intensity\` | number | ${range("intensity")} | Multiplies the bloom glow for the duration of the cue. \`NODE_IGNITE\` also scales node emission. |
| \`react\` | number | ${range("react")} | How strongly the cue follows a loaded voiceover or track: the glow swells and the rig pulses slightly with the loudness. \`0\` turns audio reactivity off for the cue. Has no effect when no audio is loaded. |
| \`transition\` | number | ${range("transition")} | Seconds the camera takes to ease into this cue, and the previous rig takes to crossfade into it. \`0\` is a hard cut. Overrides the sheet-level \`transition\`. See Cue transitions below. |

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

## Cue transitions

Each rig has its own camera shot: most use the default front view, while \`CARTOGRAPHY_TRACE\`, \`CAMERA_ORBIT_PUSH\` and \`HOLD_RESOLVE\` move it. When one cue hands over to the next, nothing jumps. The camera eases (slow in, slow out) from where the previous shot ended to the new cue's shot, and the previous rig crossfades into the new one, both over \`transition\` seconds, default ${PARAM_LIMITS.transition.default}. The old rig is drawn at the end of its cue and keeps its time-based motion going while it fades. A cue that follows a gap fades in from an empty stage; the first cue of the clip starts fully on screen; a cue followed by a gap still cuts to the empty stage.

- Set \`"transition"\` at the top of the sheet for every cue, or in a cue's \`params\` to override it. \`0\` gives a hard cut.
- The camera sweeps around the subject on an arc instead of cutting a straight line through the middle of the scene, so a swing from one side to the other keeps its distance.
- It eases from wherever the camera actually was, including mid-move, and holds still through a gap between cues. The first cue has nothing to ease from.
- The rigs themselves still switch on the cue boundary; only the camera is eased.
- It is a pure function of time, so scrubbing, preview and export show the same camera.

## Audio reactivity

When a voiceover or track is loaded, its loudness envelope is computed once from the decoded audio (windowed RMS, normalised so quiet and loud files behave alike, fast attack and slow release). The preview and the MP4 export read the same envelope at the same time, so what you see is what exports. The bloom glow and a small scale pulse follow it on every rig, and \`WAVEFORM_PULSE\` draws it directly as bars. Set \`react\` to 0 on a cue to switch this off.

## Determinism

Every rig is a pure function of \`(cue, progress, time, audio loudness)\`. Nothing carries over from the previous frame, so scrubbing, preview and export render identical frames for the same time. Only the encoded MP4 bytes can differ slightly between runs, because H.264 encoders are not bit-exact.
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
