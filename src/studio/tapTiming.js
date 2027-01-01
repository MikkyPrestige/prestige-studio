// Tidies Tap along: a tap that lands just off the song's beat is moved onto it.
// Only where the beat can be heard clearly, and never by more than a reaction
// slip, so a line sung off the beat stays where it was tapped. Pure.

const MAX_SLIP_SEC = 0.1;

/** @param song  analyseSong()'s result, or null when there is no beat to use */
export function snapTap(song, seconds) {
  if (!song || !song.clear.some(([from, to]) => seconds >= from && seconds <= to)) return seconds;
  const period = song.periodAt(seconds);
  const half = period / 2;
  const beat = song.beatNear(seconds);
  const near = beat + Math.round((seconds - beat) / half) * half; // beats and the points between them
  return Math.abs(near - seconds) <= Math.min(MAX_SLIP_SEC, period / 6) ? near : seconds;
}
