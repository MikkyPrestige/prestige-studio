// What the Song builder remembers in this browser: the lyrics, the rigs picked
// per section, the looks built lately, and for one song its look, its rig
// order, the words heard and the lines tapped. Listening takes minutes, so a
// reload must not lose it. No DOM.

import { DEFAULT_SETS, parseSong, timeLines } from "./songBuild.js";
import { LOOK_GROUPS, lookById, orderSets, pickLook } from "./songLooks.js";
import { MOODS, moodById, moodRigs } from "./moods.js";

const KEY = "prestige-studio/song-builder";
const KEEP = "keep"; // leave the sheet's own look alone
const USED_MAX = 12;

const read = (storage) => {
  try {
    const v = JSON.parse(storage?.getItem(KEY));
    return v && typeof v === "object" ? v : {};
  } catch { return {}; }
};

export function createSongDraft(storage, random = Math.random) {
  const saved = read(storage);
  const object = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  let lyrics = typeof saved.lyrics === "string" ? saved.lyrics : "";
  let heard = Array.isArray(saved.heard) ? saved.heard : [];
  let taps = object(saved.taps);
  let songKey = typeof saved.songKey === "string" ? saved.songKey : "";
  let lookSet = [...LOOK_GROUPS, KEEP].includes(saved.lookSet) ? saved.lookSet : LOOK_GROUPS[0];
  let looks = { ...object(saved.looks) }; // this song's look in each group
  let seed = Number.isInteger(saved.seed) && saved.seed > 0 ? saved.seed : 0;
  let mood = moodById(saved.mood) ? saved.mood : "";
  const moodPicks = { ...object(saved.moodPicks) }; // rigs chosen by hand, per mood
  const used = Array.isArray(saved.used) ? saved.used.filter((id) => lookById(id)) : [];

  // rigs chosen by hand; a draft saved with whole lists keeps what differs
  const picks = {};
  for (const [kind, list] of Object.entries(DEFAULT_SETS)) {
    picks[kind] = {};
    list.forEach((id, i) => {
      const own = saved.picks ? saved.picks[kind]?.[i] : saved.sets?.[kind]?.[i];
      if (typeof own === "string" && (saved.picks || own !== id)) picks[kind][i] = own;
    });
  }

  const save = () => {
    try { storage?.setItem(KEY, JSON.stringify({ lyrics, heard, taps, songKey, picks, lookSet, looks, seed, used, mood, moodPicks })); } catch { /* storage full or blocked */ }
  };
  const newSeed = () => 1 + Math.floor(random() * 0x7fffffff);
  /** The look this song wears, choosing one the first time; null keeps the sheet's. */
  const currentLook = () => {
    if (lookSet === KEEP) return null;
    const only = lookSet === "Music" ? moodById(mood)?.looks ?? null : null;
    const slot = only ? `${lookSet}:${mood}` : lookSet;
    let chosen = lookById(looks[slot]);
    if (chosen?.group !== lookSet || (only && !only.includes(chosen.id))) {
      chosen = pickLook(lookSet, used, null, random, only);
      looks[slot] = chosen.id;
      save();
    }
    return chosen;
  };
  // a tap belongs to a line's place and words, so editing one line keeps the other taps
  const tapKey = (i, line) => `${i}|${line.text}`;

  return {
    get sets() {
      const m = moodById(mood);
      return m ? orderSets(m.sets, moodPicks[mood], seed) : orderSets(DEFAULT_SETS, picks, seed);
    },
    /** "" is no mood: the usual rigs and looks. */
    get mood() { return mood; },
    setMood(id) { mood = moodById(id) ? id : ""; save(); },
    /** With a mood: rigs to move on to once a section's own have all been shown. */
    get spares() {
      const m = moodById(mood);
      return m ? [...new Set([...moodRigs(m), ...MOODS.flatMap(moodRigs)])] : null;
    },
    get lookSet() { return lookSet; },
    get look() { return currentLook(); },
    setLookSet(set) {
      lookSet = [...LOOK_GROUPS, KEEP].includes(set) ? set : LOOK_GROUPS[0];
      save();
    },
    /** Another look and another rig order. Rigs picked by hand stay. */
    shuffle() {
      if (lookSet !== KEEP) {
        const only = lookSet === "Music" ? moodById(mood)?.looks ?? null : null;
        const slot = only ? `${lookSet}:${mood}` : lookSet;
        looks[slot] = pickLook(lookSet, used, looks[slot], random, only).id;
      }
      seed = newSeed();
      save();
    },
    /** A sheet was built: its look waits a while before it comes up again. */
    markBuilt() {
      const chosen = currentLook();
      if (!chosen) return;
      const at = used.indexOf(chosen.id);
      if (at >= 0) used.splice(at, 1);
      used.push(chosen.id);
      used.splice(0, used.length - USED_MAX);
      save();
    },
    get lyrics() { return lyrics; },
    setLyrics(text) { lyrics = String(text); save(); },
    /** Times belong to one recording: another file starts clean. */
    useSong(name, seconds) {
      const key = `${name}|${seconds.toFixed(1)}`;
      if (key === songKey) return;
      songKey = key;
      heard = [];
      taps = {};
      lookSet = LOOK_GROUPS[0];
      looks = {};
      mood = "";
      for (const k of Object.keys(moodPicks)) delete moodPicks[k];
      seed = newSeed();
      save();
    },
    hasHeard: () => heard.length > 0,
    setHeard(words) { heard = words; taps = {}; save(); },
    /** Sets a line's start by hand; no number clears it. */
    tap(i, seconds) {
      const line = parseSong(lyrics).lines[i];
      if (!line) return;
      if (Number.isFinite(seconds)) taps[tapKey(i, line)] = Math.round(Math.max(0, seconds) * 100) / 100;
      else delete taps[tapKey(i, line)];
      save();
    },
    tapAt(i) {
      const line = parseSong(lyrics).lines[i];
      return line ? taps[tapKey(i, line)] : undefined;
    },
    setRig(kind, i, id) {
      if (mood) moodPicks[mood] = { ...moodPicks[mood], [kind]: { ...moodPicks[mood]?.[kind], [i]: id } };
      else picks[kind][i] = id;
      save();
    },
    /** The parsed song and a time for each line. */
    timed(audioSec, options) {
      const song = parseSong(lyrics);
      const set = song.lines.map((l, i) => taps[tapKey(i, l)]);
      return { song, times: timeLines(song.lines, heard, audioSec, set, options) };
    },
  };
}
