// The list of errors and warnings under the editor: one box per kind of
// problem, cue numbers that jump to their line, and one-tap fixes for typos.
// Built with textContent, never innerHTML: the messages contain typed text.

import { cueSpan, fixesIn, groupProblems, renameAction } from "../studio/problemGroups.js";

const CATEGORIES = [["music", "Music"], ["lukso", "LUKSO"], ["motion", "Motion"]];
const SHOWN = 6; // cue numbers before "N more"

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text, onClick) {
  const b = el("button", className, text);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

// Selects the cue in the editor and scrolls it into view.
function jumpTo(editor, n) {
  const span = cueSpan(editor.value, n);
  if (!span) return;
  const cue = editor.value.slice(...span);
  const rig = /"action"\s*:\s*"[^"]*"/.exec(cue);
  const from = span[0] + (rig?.index ?? 0);
  const to = rig ? from + rig[0].length : span[1];
  // a copy holding only the text above the cue says how far down it is, wrapped lines included
  const probe = editor.cloneNode();
  probe.removeAttribute("id");
  probe.style.cssText = `position:absolute;visibility:hidden;height:0;min-height:0;width:${editor.offsetWidth}px`;
  probe.value = editor.value.slice(0, from);
  editor.after(probe);
  const above = probe.scrollHeight;
  probe.remove();
  editor.focus({ preventScroll: true });
  editor.setSelectionRange(from, to);
  editor.scrollTop = Math.max(0, above - editor.clientHeight / 2);
  editor.scrollIntoView({ block: "nearest" });
}

/**
 * @param {HTMLElement} list  the <ul> under the editor
 * @param {object} o  editor (textarea), rigs [{id, category}], say(problem) -> line,
 *                    canJump (false when the editor is hidden), onFixed(message)
 */
export function renderProblemList(list, { errors, warnings }, { editor, rigs, say, canJump, onFixed }) {
  const rename = (fixes) => {
    const text = fixes.reduce((t, { from, to }) => renameAction(t, from, to), editor.value);
    if (text === editor.value) return;
    editor.value = text;
    editor.dispatchEvent(new Event("input", { bubbles: true })); // rechecks and marks unsaved
    onFixed(fixes.length === 1 ? `Changed ${fixes[0].from} to ${fixes[0].to}.` : `Fixed ${fixes.length} rig names.`);
  };

  const fixButtons = (items) => {
    const fixes = fixesIn(items);
    if (!fixes.length) return [];
    const box = el("div", "problem-fixes");
    for (const fix of fixes) box.append(button("problem-fix", `Fix: ${fix.from} → ${fix.to}`, () => rename([fix])));
    if (fixes.length > 1) box.append(button("problem-fix", "Fix all", () => rename(fixes)));
    return [box];
  };

  const cueButtons = (items, label) => {
    const box = el("div", "problem-cues");
    const chips = items.map((p) =>
      canJump ? button("problem-cue", label(p), () => jumpTo(editor, p.cue)) : el("span", "problem-cue", label(p)));
    box.append(...chips.slice(0, SHOWN));
    if (chips.length > SHOWN) {
      const more = button("problem-more", `${chips.length - SHOWN} more`, () => more.replaceWith(...chips.slice(SHOWN)));
      box.append(more);
    }
    return box;
  };

  const rigNames = () => {
    const details = el("details", "problem-rigs");
    details.append(el("summary", null, "Show all rig names"));
    for (const [id, name] of CATEGORIES) {
      const names = rigs.filter((r) => r.category === id).map((r) => r.id);
      const line = el("p", null, names.join(", "));
      line.prepend(el("strong", null, `${name}: `));
      details.append(line);
    }
    return details;
  };

  const box = (level, group) => {
    const { items, kind } = group;
    const li = el("li", level);
    li.append(el("span", "tag", level.toUpperCase()));
    const inCues = items.every((p) => p.cue);
    // fixes go first, so they are in view without scrolling the list
    if (items.length === 1) {
      li.append(say(items[0]), ...fixButtons(items));
      if (canJump && inCues) li.append(cueButtons(items, (p) => `Go to cue ${p.cue}`));
    } else if (kind === "action") {
      li.append(`${items.length} cues use rigs this studio doesn't have.`, ...fixButtons(items));
      li.append(cueButtons(items, (p) => `#${p.cue} ${p.value}`));
    } else {
      // say it once, without naming a single cue, then list the cues
      li.append(say({ ...items[0], cue: null, field: inCues ? null : items[0].field }));
      if (inCues) li.append(cueButtons(items, (p) => `#${p.cue}`));
    }
    if (kind === "action" && items.some((p) => !p.fix)) {
      li.append(el("p", "problem-hint", "Check the spelling, or this site may be older than your sheet."), rigNames());
    }
    return li;
  };

  list.replaceChildren(
    ...groupProblems(errors).map((g) => box("error", g)),
    ...groupProblems(warnings).map((g) => box("warning", g)),
  );
  list.hidden = errors.length + warnings.length === 0;
}
