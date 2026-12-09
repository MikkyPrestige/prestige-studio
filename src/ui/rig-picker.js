// A list of rigs to choose from, with each one's description and a search box.
// Replaces the bare dropdown in the Add cue dialog. Everything is built once and
// searching only hides and shows rows, so the choice and the typing are never lost.

import { h } from "./dom.js";
import { groupRigs, matchesRig, rigLabel } from "../studio/rigFilter.js";

/**
 * @param {object} o
 * @param {{ id: string, category?: string, summary?: string }[]} o.actions
 * @param {string} [o.value]  the rig chosen at the start (the first one if missing)
 * @param {(id: string) => void} [o.onChange]  called when the choice changes
 */
export function createRigPicker({ actions, value, onChange = () => {} }) {
  let chosen = actions.some((a) => a.id === value) ? value : actions[0]?.id ?? null;

  const search = h("input", { type: "search", class: "name-input rig-search", placeholder: "Search: vinyl, permissions, camera…", "aria-label": "Search rigs", autocomplete: "off" });
  const list = h("div", { class: "rig-list", role: "radiogroup", "aria-label": "Rig for the new cue" });
  const none = h("p", { class: "dialog-note", text: "No rig matches that.", hidden: "" });
  const rows = new Map(); // id -> { el, action }
  const titles = []; // { el, ids }

  for (const group of groupRigs(actions)) {
    const title = h("div", { class: "rig-group-title", text: group.label });
    list.append(title);
    titles.push({ el: title, ids: group.items.map((a) => a.id) });
    for (const a of group.items) {
      const el = h("button", { type: "button", class: "rig-option", role: "radio", "aria-checked": "false", title: a.id },
        h("span", { class: "rig-name", text: rigLabel(a.id) }),
        h("span", { class: "rig-summary", text: a.summary || "" }));
      el.addEventListener("click", () => setValue(a.id, true));
      rows.set(a.id, { el, action: a });
      list.append(el);
    }
  }
  const el = h("div", { class: "rig-picker" }, search, list, none);

  function paintChosen() {
    for (const [id, row] of rows) {
      const on = id === chosen;
      row.el.setAttribute("aria-checked", String(on));
      row.el.className = on ? "rig-option selected" : "rig-option";
    }
  }

  function applyFilter() {
    let any = false;
    for (const { el: row, action } of rows.values()) {
      const show = matchesRig(action, search.value);
      row.hidden = !show;
      any = any || show;
    }
    for (const t of titles) t.el.hidden = !t.ids.some((id) => !rows.get(id).el.hidden);
    none.hidden = any;
  }
  search.addEventListener("input", applyFilter);

  function setValue(id, fromUser = false) {
    if (!rows.has(id)) return false;
    const changed = id !== chosen;
    chosen = id;
    paintChosen();
    if (fromUser && changed) onChange(id);
    return true;
  }

  paintChosen();

  return {
    el,
    get value() { return chosen; },
    setValue,
    /** Clear the search and bring the chosen rig into view. */
    reset() {
      search.value = "";
      applyFilter();
      rows.get(chosen)?.el.scrollIntoView?.({ block: "nearest" });
    },
    focusSearch() { search.focus?.(); },
    els: { search, list, none, rows, titles },
  };
}
