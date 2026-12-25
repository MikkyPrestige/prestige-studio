import { describe, expect, it } from "vitest";
import { HINT_KEY, hintSeen, markHintSeen } from "../src/studio/quickHint.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};

describe("the tap hint is remembered", () => {
  it("is not seen at first, and is after it has been marked", () => {
    const st = memory();
    expect(hintSeen(st)).toBe(false);
    markHintSeen(st);
    expect(st.m.get(HINT_KEY)).toBe("1");
    expect(hintSeen(st)).toBe(true);
  });

  it("copes with blocked or missing storage", () => {
    const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
    expect(hintSeen(blocked)).toBe(false);
    expect(() => markHintSeen(blocked)).not.toThrow();
    expect(hintSeen(null)).toBe(false);
    expect(() => markHintSeen(undefined)).not.toThrow();
  });
});
