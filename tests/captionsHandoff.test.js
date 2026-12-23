import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JOB_KEY, JOB_MAX_AGE_MS, RESULT_KEY, RESULT_MAX_AGE_MS, queueJob, saveResult, takeJob, takeResult } from "../src/studio/captionsHandoff.js";

const memStorage = (seed = {}) => {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), has: (k) => m.has(k) };
};
const brokenStorage = () => ({ getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } });
const memKv = (seed = {}) => {
  const m = new Map(Object.entries(seed));
  return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); }, has: (k) => m.has(k) };
};
const brokenKv = () => ({ get: async () => { throw new Error("x"); }, set: async () => { throw new Error("x"); }, del: async () => { throw new Error("x"); } });

describe("job for the captions page", () => {
  it("is handed over once, with its settings", () => {
    const s = memStorage();
    expect(queueJob(s, { model: "quick", lowMemory: true, libUrl: "/lib.js" }, () => 1000)).toBe(true);
    expect(takeJob(s, () => 2000)).toEqual({ model: "quick", language: "en", lowMemory: true, libUrl: "/lib.js" });
    expect(takeJob(s, () => 3000)).toBeNull();
    expect(s.has(JOB_KEY)).toBe(false);
  });
  it("carries the language, and an unknown or missing one means English", () => {
    const s = memStorage();
    queueJob(s, { model: "better", language: "ja" }, () => 1000);
    expect(takeJob(s, () => 2000).language).toBe("ja");
    queueJob(s, { model: "better", language: "xx" }, () => 1000);
    expect(takeJob(s, () => 2000).language).toBe("en");
    s.setItem(JOB_KEY, JSON.stringify({ model: "quick", at: 1000 })); // a job left by an older version
    expect(takeJob(s, () => 2000).language).toBe("en");
  });

  it("a job nobody picked up in time is dropped (and removed)", () => {
    const s = memStorage();
    queueJob(s, { model: "quick" }, () => 0);
    expect(takeJob(s, () => JOB_MAX_AGE_MS + 1)).toBeNull();
    expect(s.has(JOB_KEY)).toBe(false);
  });

  it("a job from the future, a damaged one or one without a model is ignored", () => {
    for (const raw of ["{bad json", JSON.stringify({ model: "", at: 1 }), JSON.stringify({ model: "quick", at: 99999 }), JSON.stringify({ at: 1 }), "null", JSON.stringify({ model: "quick", at: "x" })]) {
      const s = memStorage({ [JOB_KEY]: raw });
      expect(takeJob(s, () => 1000), raw).toBeNull();
      expect(s.has(JOB_KEY), raw).toBe(false);
    }
  });

  it("only a real true turns low-memory on; a missing model is refused", () => {
    const s = memStorage();
    expect(queueJob(s, { model: "" })).toBe(false);
    expect(queueJob(s, {})).toBe(false);
    s.setItem(JOB_KEY, JSON.stringify({ model: "quick", lowMemory: "yes", at: 1 }));
    expect(takeJob(s, () => 2).lowMemory).toBe(false);
  });

  it("blocked storage never throws", () => {
    expect(queueJob(brokenStorage(), { model: "quick" })).toBe(false);
    expect(takeJob(brokenStorage())).toBeNull();
  });
});

describe("result coming back", () => {
  const output = { text: "hi there", chunks: [{ text: " hi there", timestamp: [0, 1] }] };

  it("comes back once, then is gone", async () => {
    const kv = memKv();
    expect(await saveResult(kv, { ok: true, output }, () => 100)).toBe(true);
    expect(await takeResult(kv, () => 200)).toEqual({ ok: true, output });
    expect(await takeResult(kv, () => 300)).toBeNull();
    expect(kv.has(RESULT_KEY)).toBe(false);
  });

  it("carries a failure message too", async () => {
    const kv = memKv();
    await saveResult(kv, { ok: false, message: "ran out of memory" }, () => 1);
    expect(await takeResult(kv, () => 2)).toEqual({ ok: false, message: "ran out of memory" });
  });

  it("gives a plain message when a failure has none", async () => {
    const kv = memKv();
    await saveResult(kv, { ok: false }, () => 1);
    expect((await takeResult(kv, () => 2)).message).toMatch(/did not finish/);
  });

  it("an old result is dropped and removed", async () => {
    const kv = memKv();
    await saveResult(kv, { ok: true, output }, () => 0);
    expect(await takeResult(kv, () => RESULT_MAX_AGE_MS + 1)).toBeNull();
    expect(kv.has(RESULT_KEY)).toBe(false);
  });

  it("damaged records are ignored", async () => {
    for (const rec of [{ ok: true, at: 1 }, { ok: true, output: { text: 5, chunks: [] }, at: 1 }, { ok: true, output: { text: "a", chunks: "no" }, at: 1 }, { ok: false, at: 1 }, "text", { at: 1 }, { ok: true, output, at: 99999 }]) {
      expect(await takeResult(memKv({ [RESULT_KEY]: rec }), () => 1000), JSON.stringify(rec)).toBeNull();
    }
  });

  it("a store that fails never throws", async () => {
    expect(await saveResult(brokenKv(), { ok: true, output })).toBe(false);
    expect(await takeResult(brokenKv())).toBeNull();
  });

  it("fills in missing parts of a finished run", async () => {
    const kv = memKv();
    await saveResult(kv, { ok: true, output: {} }, () => 1);
    expect(await takeResult(kv, () => 2)).toEqual({ ok: true, output: { text: "", chunks: [] } });
  });
});

describe("the page is part of the build", () => {
  it("captions.html exists, loads its script, and vite builds it", () => {
    const html = readFileSync(new URL("../captions.html", import.meta.url), "utf8");
    expect(html).toContain('src="/src/captions-page.js"');
    expect(html).toContain('id="cancel"');
    expect(readFileSync(new URL("../vite.config.js", import.meta.url), "utf8")).toContain("captions.html");
  });
});
