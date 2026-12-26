// What the Song builder remembers in this browser: the lyrics, the rigs picked
// per section, and for one song the words heard and the lines tapped. Listening
// takes minutes, so a reload must not lose it. No DOM.

import { DEFAULT_SETS, parseSong, timeLines } from "./songBuild.js";

const KEY = "prestige-studio/song-builder";

const read = (storage) => {
  try {
    const v = JSON.parse(storage?.getItem(KEY));
    return v && typeof v === "object" ? v : {};
  } catch { return {}; }
};

export function createSongDraft(storage) {
  const saved = read(storage);
  let lyrics = typeof saved.lyrics === "string" ? saved.lyrics : "";
  let heard = Array.isArray(saved.heard) ? saved.heard : [];
  let taps = saved.taps && typeof saved.taps === "object" ? saved.taps : {};
  let songKey = typeof saved.songKey === "string" ? saved.songKey : "";
  const sets = {};
  for (const [kind, list] of Object.entries(DEFAULT_SETS)) {
    sets[kind] = list.map((id, i) => (typeof saved.sets?.[kind]?.[i] === "string" ? saved.sets[kind][i] : id));
  }
  const save = () => {
    try { storage?.setItem(KEY, JSON.stringify({ lyrics, heard, taps, songKey, sets })); } catch { /* storage full or blocked */ }
  };
  // a tap belongs to a line's place and words, so editing one line keeps the other taps
  const tapKey = (i, line) => `${i}|${line.text}`;

  return {
    sets,
    get lyrics() { return lyrics; },
    setLyrics(text) { lyrics = String(text); save(); },
    /** Times belong to one recording: another file starts clean. */
    useSong(name, seconds) {
      const key = `${name}|${seconds.toFixed(1)}`;
      if (key === songKey) return;
      songKey = key;
      heard = [];
      taps = {};
      save();
    },
    hasHeard: () => heard.length > 0,
    setHeard(words) { heard = words; taps = {}; save(); },
    tap(i, seconds) {
      const line = parseSong(lyrics).lines[i];
      if (!line) return;
      taps[tapKey(i, line)] = Math.round(Math.max(0, seconds) * 100) / 100;
      save();
    },
    setRig(kind, i, id) { sets[kind][i] = id; save(); },
    /** The parsed song and a time for each line. */
    timed(audioSec) {
      const song = parseSong(lyrics);
      const set = song.lines.map((l, i) => taps[tapKey(i, l)]);
      return { song, times: timeLines(song.lines, heard, audioSec, set) };
    },
  };
}
