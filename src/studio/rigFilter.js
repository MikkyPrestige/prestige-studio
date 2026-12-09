// Grouping and searching the rig list for the picker. No DOM.

const CATEGORY_LABELS = { lukso: "LUKSO", motion: "Motion", music: "Music" };

/** "LUKSO_NETWORK" -> "lukso network" */
export const rigLabel = (id) => String(id).replace(/_/g, " ").toLowerCase();

/** The heading for a category key: LUKSO, Motion, Music, or the key with a capital. */
export function categoryLabel(key) {
  return CATEGORY_LABELS[key] ?? (key ? key[0].toUpperCase() + key.slice(1) : "Other");
}

/**
 * The rigs split by category, in the order the categories first appear.
 * @param {{ id: string, category?: string, summary?: string }[]} actions
 * @returns {{ key: string, label: string, items: object[] }[]}
 */
export function groupRigs(actions) {
  const groups = new Map();
  for (const a of actions) {
    const key = a.category || "other";
    if (!groups.has(key)) groups.set(key, { key, label: categoryLabel(key), items: [] });
    groups.get(key).items.push(a);
  }
  return [...groups.values()];
}

/**
 * Does this rig match what was typed? Every word typed has to appear somewhere
 * in the name, the description or the category. An empty search matches all.
 */
export function matchesRig(action, query) {
  const words = String(query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = `${rigLabel(action.id)} ${action.id.toLowerCase()} ${action.summary || ""} ${categoryLabel(action.category || "other")}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}
