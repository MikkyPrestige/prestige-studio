import { describe, expect, it } from "vitest";
import { INTERRUPTED_MESSAGE, KEY, STALE_MS, markDone, markStart, takeInterrupted } from "../src/studio/crashGuard.js";
import { MAX_BYTES, createVoiceoverStore } from "../src/studio/voiceoverStore.js";

const memStorage = (seed = {}) => {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), has: (k) => m.has(k) };
};
const brokenStorage = () => ({ getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } });

describe("crash note", () => {
  it("is left while a run is going and found at the next start", () => {
    const s = memStorage();
    markStart(s, () => 1000);
    expect(s.has(KEY)).toBe(true);
    expect(takeInterrupted(s, () => 31000)).toEqual({ ageSec: 30 });
  });

  it("shows once: reading it removes it", () => {
    const s = memStorage();
    markStart(s, () => 0);
    takeInterrupted(s, () => 1000);
    expect(takeInterrupted(s, () => 2000)).toBeNull();
    expect(s.has(KEY)).toBe(false);
  });

  it("a run that ended leaves nothing", () => {
    const s = memStorage();
    markStart(s, () => 0);
    markDone(s);
    expect(takeInterrupted(s, () => 1000)).toBeNull();
  });

  it("ignores a note that is old, from the future or not a time (and still removes it)", () => {
    for (const raw of [String(0), "later", String(10_000_000)]) {
      const s = memStorage({ [KEY]: raw });
      expect(takeInterrupted(s, () => (raw === "0" ? STALE_MS + 1 : 5000)), raw).toBeNull();
      expect(s.has(KEY), raw).toBe(false);
    }
  });

  it("a note exactly at the limit still counts", () => {
    const s = memStorage();
    markStart(s, () => 0);
    expect(takeInterrupted(s, () => STALE_MS)).toEqual({ ageSec: STALE_MS / 1000 });
  });

  it("blocked storage never throws", () => {
    const s = brokenStorage();
    expect(() => markStart(s)).not.toThrow();
    expect(() => markDone(s)).not.toThrow();
    expect(takeInterrupted(s)).toBeNull();
  });

  it("the message says what to do, in plain words", () => {
    expect(INTERRUPTED_MESSAGE).toMatch(/did not finish/);
    expect(INTERRUPTED_MESSAGE).toMatch(/memory/);
    expect(INTERRUPTED_MESSAGE).toMatch(/computer|shorter/);
  });
});

const fakeKv = () => {
  const m = new Map();
  return { m, get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); } };
};
const file = (bytes, name = "talk.mp3", type = "audio/mpeg") => new File([new Uint8Array(bytes)], name, { type, lastModified: 123 });

describe("remembered voiceover", () => {
  it("gives back the same name, type and bytes", async () => {
    const store = createVoiceoverStore(fakeKv());
    expect(await store.save(file(2000))).toBe(true);
    const back = await store.load();
    expect(back.name).toBe("talk.mp3");
    expect(back.type).toBe("audio/mpeg");
    expect(back.size).toBe(2000);
    expect(back.lastModified).toBe(123);
  });

  it("returns null when nothing was saved", async () => {
    expect(await createVoiceoverStore(fakeKv()).load()).toBeNull();
  });

  it("a new file replaces the old one", async () => {
    const store = createVoiceoverStore(fakeKv());
    await store.save(file(100, "a.mp3"));
    await store.save(file(200, "b.mp3"));
    expect((await store.load()).name).toBe("b.mp3");
  });

  it("does not keep empty or oversized files, and keeps the earlier one", async () => {
    const store = createVoiceoverStore(fakeKv(), { maxBytes: 1000 });
    await store.save(file(500, "keep.mp3"));
    expect(await store.save(file(0, "empty.mp3"))).toBe(false);
    expect(await store.save(file(1001, "big.mp3"))).toBe(false);
    expect(await store.save(null)).toBe(false);
    expect((await store.load()).name).toBe("keep.mp3");
    expect(await store.save(file(1000, "edge.mp3"))).toBe(true); // exactly the limit is fine
  });

  it("the default limit is 40 MB", () => {
    expect(MAX_BYTES).toBe(40 * 1024 * 1024);
  });

  it("clear forgets it", async () => {
    const store = createVoiceoverStore(fakeKv());
    await store.save(file(100));
    await store.clear();
    expect(await store.load()).toBeNull();
  });

  it("a failing or damaged store never throws", async () => {
    const bad = { get: async () => { throw new Error("x"); }, set: async () => { throw new Error("x"); }, del: async () => { throw new Error("x"); } };
    const store = createVoiceoverStore(bad);
    expect(await store.save(file(10))).toBe(false);
    expect(await store.load()).toBeNull();
    await expect(store.clear()).resolves.toBeUndefined();
    const damaged = createVoiceoverStore({ get: async () => ({ name: "x" }), set: async () => {}, del: async () => {} });
    expect(await damaged.load()).toBeNull();
    const hollow = createVoiceoverStore({ get: async () => ({ name: "x.mp3", blob: new Blob([]) }), set: async () => {}, del: async () => {} });
    expect(await hollow.load()).toBeNull();
  });
});
