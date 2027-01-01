import { describe, expect, it } from "vitest";
import { ACTION_REGISTRY } from "../src/studio/actions.js";
import { extentOf } from "../src/studio/rigExtent.js";
import { HEADER_CLEAR, LOW_LIMIT, PUNCH_ZOOM, ZOOM_ANCHOR, fitShot } from "../src/studio/shot.js";

// where a point of the normal framing lands under a fitted shot
const placed = (y, fit) => 0.5 + (y - 0.5) * fit.zoom - fit.lift;

describe("a shot and the title", () => {
  it("never puts a rig into the title or lower than the lyrics allow, punched or not", () => {
    for (const format of ["9:16", "16:9"]) {
      for (const id of Object.keys(ACTION_REGISTRY)) {
        const extent = extentOf(format, id);
        if (!extent || extent[1] - extent[0] > 0.8) continue;
        for (const zoom of [1, 1.06, PUNCH_ZOOM]) {
          const fit = fitShot(extent, zoom);
          expect(placed(extent[0], fit), `${format} ${id} top ${zoom}`).toBeGreaterThan(HEADER_CLEAR - 1e-6);
          expect(placed(extent[1], fit), `${format} ${id} bottom ${zoom}`).toBeLessThan(Math.max(extent[1], LOW_LIMIT) + 1e-6);
        }
      }
    }
  });
  it("leaves a rig with room to spare as it was", () => {
    expect(fitShot([0.3, 0.7], PUNCH_ZOOM)).toEqual({ zoom: PUNCH_ZOOM, lift: (PUNCH_ZOOM - 1) * ZOOM_ANCHOR });
    expect(fitShot(null, 1)).toEqual({ zoom: 1, lift: 0 });
  });
  it("knows every rig's extent", () => {
    const missing = Object.keys(ACTION_REGISTRY).filter((id) => !extentOf("16:9", id) || !extentOf("9:16", id));
    expect(missing).toEqual([]);
  });
});
