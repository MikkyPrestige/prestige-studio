// Turns the validator's one-problem-per-cue list into one entry per kind of
// problem, and finds or renames things in the sheet's own text. No DOM.

/**
 * Unknown rigs go together whatever their names; other problems go together
 * when they say the same thing about the same field. Order of first appearance.
 */
export function groupProblems(problems) {
  const groups = new Map();
  for (const p of problems) {
    const key = p.kind === "action" ? "action" : JSON.stringify([p.field, p.message]);
    if (!groups.has(key)) groups.set(key, { kind: p.kind ?? null, items: [] });
    groups.get(key).items.push(p);
  }
  return [...groups.values()];
}

/** The distinct one-tap renames in a group: [{ from, to }]. */
export function fixesIn(items) {
  const fixes = new Map();
  for (const p of items) if (p.fix) fixes.set(p.value, p.fix);
  return [...fixes].map(([from, to]) => ({ from, to }));
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Renames a rig everywhere it is used, leaving the rest of the text as typed. */
export function renameAction(text, from, to) {
  // the name as it appears inside the quotes of a JSON string
  const written = JSON.stringify(from).slice(1, -1);
  return text.replace(new RegExp(`("action"\\s*:\\s*")${escape(written)}(")`, "g"), (_, a, b) => a + to + b);
}

/** Where cue `n` (1-based) sits in the sheet text: [start, end], or null. */
export function cueSpan(text, n) {
  let depth = 0;
  let key = null; // the last key read at the top level
  let inCues = false;
  let count = 0;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      if (depth === 1 && /^\s*:/.test(text.slice(j + 1, j + 40))) key = text.slice(i + 1, j);
      i = j;
    } else if (c === "{" || c === "[") {
      depth++;
      if (c === "[" && depth === 2 && key === "cues") inCues = true;
      else if (inCues && depth === 3) start = i;
    } else if (c === "}" || c === "]") {
      depth--;
      if (inCues && depth === 2 && ++count === n) return [start, i + 1];
      if (inCues && depth === 1) return null;
    }
  }
  return null;
}
