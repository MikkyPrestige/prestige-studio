import { VERTICAL } from "./format.js";
// The "Smaller file" export: the same clip encoded at a lower video bitrate. A busy
// clip comes out about a third smaller; a simple one barely changes, because the
// encoder already uses less than it is allowed. Whether it is on is remembered in
// the browser, like the last tab in the Templates dialog.

export const BITRATES = { standard: 8_000_000, small: 5_000_000 }; // bits per second, video only
export const SMALLER_KEY = "prestige-studio/smaller-file";

export const bitrateFor = (smaller) => (smaller ? BITRATES.small : BITRATES.standard);

/** The end of an exported file name: "-1080x1920.mp4", or "-1080x1920-small.mp4". */
export const fileSuffix = (smaller, format = VERTICAL) =>
  `-${format.width}x${format.height}${smaller && format.allowSmaller ? "-small" : ""}.mp4`;

export function loadSmaller(storage) {
  try { return storage?.getItem(SMALLER_KEY) === "1"; } catch { return false; }
}

export function saveSmaller(storage, on) {
  try {
    if (on) storage?.setItem(SMALLER_KEY, "1");
    else storage?.removeItem(SMALLER_KEY);
  } catch { /* blocked: it is just not remembered */ }
}
