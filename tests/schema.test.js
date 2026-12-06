import { describe, expect, it } from "vitest";
import { ACTION_IDS, ACTION_REGISTRY } from "../src/studio/actions.js";
import {
  DEFAULT_CUE_SHEET,
  VALID_ACTIONS,
  parseCueSheet,
} from "../src/studio/schema.js";

const sheet = (cues, extra = {}) => JSON.stringify({ cues, ...extra });

describe("schema", () => {
  it("derives VALID_ACTIONS from the registry", () => {
    expect(VALID_ACTIONS).toEqual(ACTION_IDS);
  });

  it("every registry entry is complete", () => {
    for (const [id, e] of Object.entries(ACTION_REGISTRY)) {
      expect(["motion", "lukso", "music"], id).toContain(e.category);
      expect(e.summary, id).toBeTruthy();
      expect(Array.isArray(e.params), id).toBe(true);
      expect(typeof e.update, id).toBe("function");
    }
  });

  it("the default cue sheet round-trips through the parser", () => {
    const parsed = parseCueSheet(JSON.stringify(DEFAULT_CUE_SHEET));
    expect(parsed.cues).toHaveLength(DEFAULT_CUE_SHEET.cues.length);
    expect(parsed.duration).toBe(DEFAULT_CUE_SHEET.duration);
  });

  it("rejects unknown actions and lists the valid ones", () => {
    const run = () =>
      parseCueSheet(sheet([{ start: 0, end: 1, action: "LSP6_KEY_MANAGER" }]));
    expect(run).toThrow(/Unknown action: "LSP6_KEY_MANAGER"/);
    expect(run).toThrow(/KEY_MANAGER_GATE/);
  });

  it("rejects an empty cue list", () => {
    expect(() => parseCueSheet(sheet([]))).toThrow(/non-empty "cues"/);
  });

  it("derives duration from the last cue when omitted", () => {
    const parsed = parseCueSheet(
      sheet([
        { start: 0, end: 2, action: "VAULT_LOCK" },
        { start: 2, end: 5.5, action: "HOLD_RESOLVE" },
      ]),
    );
    expect(parsed.duration).toBe(5.5);
  });
});
