// What a cue shows at one moment. A cue may punch in part way through
// ("punch", seconds), swap to a second rig there ("punchRig"), or close in
// slowly over its length ("drift").

export const PUNCH_ZOOM = 1.15;
export const DRIFT_ZOOM = 0.06;
// The height, as a share of the frame below its middle, that a zoom leaves in
// place: where the lyrics begin, so a closer shot grows away from them.
export const ZOOM_ANCHOR = 0.26;

export function shotAt(cue, timeSec) {
  if (!cue) return { cue, zoom: 1 };
  if (Number.isFinite(cue.punch) && timeSec >= cue.punch) {
    // a second rig is change enough, so it is not also zoomed
    if (cue.punchRig) return { cue: { ...cue, action: cue.punchRig, start: cue.punch, params: {} }, zoom: 1 };
    return { cue, zoom: PUNCH_ZOOM };
  }
  if (cue.drift === true && cue.end > cue.start) {
    const k = Math.min(1, Math.max(0, (timeSec - cue.start) / (cue.end - cue.start)));
    return { cue, zoom: 1 + DRIFT_ZOOM * k };
  }
  return { cue, zoom: 1 };
}

/** How far up the frame is shifted so a zoom grows away from the lyrics. */
export const shotLift = (zoom, lift = 0) => (zoom - 1) * ZOOM_ANCHOR + lift * zoom;

// How high and how low a shot may put a rig, as shares of the frame's height:
// under the title strip, and no lower than where the lyrics begin.
export const HEADER_CLEAR = 0.095;
export const LOW_LIMIT = 0.78;
// a rig taller than this fills the frame on purpose
const FULL_FRAME = 0.8;

/**
 * Keeps a zoomed rig out of the title. `extent` is [top, bottom] of the rig as
 * it is normally framed. Returns the zoom to use and how far to lift the frame
 * (share of its height; negative moves the picture down).
 */
export function fitShot(extent, zoom = 1, lift = 0) {
  const plain = { zoom, lift: shotLift(zoom, lift) };
  if (!extent) return plain;
  const [top, bottom] = extent;
  if (bottom - top > FULL_FRAME) return plain;
  const floor = Math.max(bottom, LOW_LIMIT);
  const z = Math.min(zoom, (floor - HEADER_CLEAR) / (bottom - top));
  const anchor = 0.5 + ZOOM_ANCHOR;
  const newTop = anchor - (anchor - top) * z;
  const newBottom = anchor - (anchor - bottom) * z;
  const down = newTop < HEADER_CLEAR ? HEADER_CLEAR - newTop : newBottom > floor ? floor - newBottom : 0;
  return { zoom: z, lift: shotLift(z, lift) - down };
}
