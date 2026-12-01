import { describe, expect, it } from "vitest";
import { MAX_BATCH, fileNames, formatBytes, progressLabel, runBatch } from "../src/studio/batch.js";

describe("fileNames", () => {
  it("makes safe, distinct names", () => {
    expect(fileNames(["My Clip!", "my clip", "../x", "", "日本"])).toEqual([
      "my-clip-1080x1920.mp4", "my-clip-2-1080x1920.mp4", "x-1080x1920.mp4", "clip-1080x1920.mp4", "clip-2-1080x1920.mp4",
    ]);
  });
  it("limits long names", () => {
    expect(fileNames(["a".repeat(200)])[0].length).toBeLessThan(80);
  });
});
describe("formatBytes / progressLabel / limits", () => {
  it("formats", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(-1)).toBe("?");
    expect(progressLabel(1, 5, "A")).toBe("2 of 5 · A");
    expect(MAX_BATCH).toBeGreaterThan(1);
  });
});

describe("runBatch", () => {
  const items = ["a", "b", "c"].map((n) => ({ id: n, name: n.toUpperCase(), sheet: {} }));
  it("exports in order and reports each state", async () => {
    const log = [];
    const r = await runBatch(items, async (it) => new Blob([it.id]), { onItem: (i, s) => log.push(`${i}:${s}`) });
    expect(r.map((x) => x.status)).toEqual(["done", "done", "done"]);
    expect(r[1].blob.size).toBe(1);
    expect(log).toEqual(["0:running", "0:done", "1:running", "1:done", "2:running", "2:done"]);
  });
  it("records a failure and carries on", async () => {
    const r = await runBatch(items, async (it) => { if (it.id === "b") throw new Error("codec"); return new Blob(["x"]); });
    expect(r.map((x) => x.status)).toEqual(["done", "failed", "done"]);
    expect(r[1].error).toBe("codec");
  });
  it("stops on abort: the current one is cancelled, the rest skipped", async () => {
    const ctl = new AbortController();
    const r = await runBatch(items, async (it) => {
      if (it.id === "b") { ctl.abort(); throw Object.assign(new Error("x"), { name: "AbortError" }); }
      return new Blob(["x"]);
    }, { signal: ctl.signal });
    expect(r.map((x) => x.status)).toEqual(["done", "cancelled", "skipped"]);
  });
  it("an already-aborted run does nothing", async () => {
    const ctl = new AbortController(); ctl.abort();
    const r = await runBatch(items, async () => { throw new Error("should not run"); }, { signal: ctl.signal });
    expect(r.every((x) => x.status === "skipped")).toBe(true);
  });
  it("passes progress through with the item index", async () => {
    const seen = [];
    await runBatch(items.slice(0, 2), async (it, { onProgress }) => { onProgress(0.5); return new Blob(["x"]); }, { onProgress: (i, p) => seen.push([i, p]) });
    expect(seen).toEqual([[0, 0.5], [1, 0.5]]);
  });
});
