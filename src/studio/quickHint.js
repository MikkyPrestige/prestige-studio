// Whether the "Tap the preview to edit" hint has done its job: once the quick-edit card
// has been opened, the hint stays away. Remembered in the browser, like the other
// switches; if the browser blocks storage the hint just shows again next time.

export const HINT_KEY = "prestige-studio/quick-hint-seen";

export function hintSeen(storage) {
  try { return storage?.getItem(HINT_KEY) === "1"; } catch { return false; }
}

export function markHintSeen(storage) {
  try { storage?.setItem(HINT_KEY, "1"); } catch { /* blocked: it is just not remembered */ }
}
