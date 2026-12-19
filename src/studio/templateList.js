// What the Templates dialog shows: which tab, which group chip, what the search
// box says and how many cards are out. No DOM, so it can be tested; the dialog in
// src/ui/sheet-library.js only draws what this returns.

export const TABS = ["builtin", "yours"];
export const DEFAULT_TAB = "builtin";

/** The group chips on the Built-in tab, in order. "All" shows every group. */
export const GROUP_CHIPS = ["All", "LUKSO", "Music", "General"];

/** Cards shown at a time; "Show more" adds this many again. */
export const PAGE_SIZE = 6;

/** A tab name from storage or anywhere else; anything unknown is the default. */
export function resolveTab(tab) {
  return TABS.includes(tab) ? tab : DEFAULT_TAB;
}

/** A group chip name; anything unknown is "All". */
export function resolveGroup(group) {
  return GROUP_CHIPS.includes(group) ? group : "All";
}

/** Search words: lower case, split on spaces, empty words dropped. */
export function searchWords(query) {
  return String(query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Cards that pass the chip and the search. Every search word has to appear in the
 * name or the description (any order, any letter case). Order is kept.
 * @param {{ name: string, description?: string, group?: string }[]} items
 * @param {{ group?: string, query?: string }} [o]
 */
export function filterTemplates(items, { group = "All", query = "" } = {}) {
  const g = resolveGroup(group);
  const words = searchWords(query);
  return items.filter((t) => {
    if (g !== "All" && t.group !== g) return false;
    if (words.length === 0) return true;
    const hay = `${t.name ?? ""} ${t.description ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/**
 * The cards to draw now, and how many are still waiting behind "Show more".
 * @param {number} total   how many pass the filters
 * @param {number} shown   how many cards are out (at least PAGE_SIZE)
 */
export function pageOf(total, shown) {
  const out = Math.min(total, Math.max(PAGE_SIZE, shown));
  return { count: out, remaining: total - out };
}

/** How many cards are out after one press of "Show more". */
export function showMore(shown, total) {
  return Math.min(total, Math.max(PAGE_SIZE, shown) + PAGE_SIZE);
}

/** The text on the "Show more" button. */
export function moreLabel(remaining) {
  return `Show more (${Math.min(remaining, PAGE_SIZE)} of ${remaining} left)`;
}

/** The line shown when no card passes the filters. */
export function emptyNote({ query = "", group = "All" } = {}) {
  const q = String(query ?? "").trim();
  if (q && group !== "All") return `No ${group} template matches “${q}”.`;
  if (q) return `No template matches “${q}”.`;
  if (group !== "All") return `No ${group} templates.`;
  return "No templates.";
}
