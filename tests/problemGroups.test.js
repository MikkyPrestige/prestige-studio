import { describe, expect, it } from "vitest";
import { cueSpan, fixesIn, groupProblems, renameAction } from "../src/studio/problemGroups.js";
import { validateCueSheet } from "../src/studio/validate.js";

const sheet = (...actions) => JSON.stringify({
  title: "A \"cues\" {title}",
  cues: actions.map((action, i) => ({ start: i, end: i + 1, action, caption: "} ] {", params: { labels: ["a"] } })),
}, null, 2);

describe("grouping problems", () => {
  it("puts every unknown rig in one group, whatever its name", () => {
    const { errors } = validateCueSheet(sheet("NOPE_ONE", "VAULT_LOCK", "NOPE_TWO"));
    const groups = groupProblems(errors);
    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((p) => [p.cue, p.value])).toEqual([[1, "NOPE_ONE"], [3, "NOPE_TWO"]]);
  });

  it("groups the same message on the same field, and keeps others apart", () => {
    const p = (cue, field, message) => ({ cue, field, message });
    const groups = groupProblems([p(1, "end", "x"), p(2, "start", "x"), p(3, "end", "x"), p(4, "end", "y")]);
    expect(groups.map((g) => g.items.map((i) => i.cue))).toEqual([[1, 3], [2], [4]]);
  });
});

describe("one-tap fixes", () => {
  it("offers a fix for a typo or wrong case, once per name", () => {
    const { errors } = validateCueSheet(sheet("VAULT_LOK", "vault_lock", "VAULT_LOK"));
    expect(fixesIn(errors)).toEqual([{ from: "VAULT_LOK", to: "VAULT_LOCK" }, { from: "vault_lock", to: "VAULT_LOCK" }]);
  });

  it("offers none for a name that is not close to any rig", () => {
    const { errors } = validateCueSheet(sheet("SOMETHING_ELSE_ENTIRELY"));
    expect(fixesIn(errors)).toEqual([]);
  });

  it("renames every use and leaves the rest of the text as typed", () => {
    const text = '{"cues":[{"action" :"A.B"},{"action":"AXB"},{"caption":"A.B","action": "A.B"}]}';
    expect(renameAction(text, "A.B", "C")).toBe('{"cues":[{"action" :"C"},{"action":"AXB"},{"caption":"A.B","action": "C"}]}');
  });
});

describe("finding a cue in the text", () => {
  it("returns the text of cue n, past braces and quotes inside strings", () => {
    const text = sheet("ONE", "TWO", "THREE");
    expect(JSON.parse(text.slice(...cueSpan(text, 2))).action).toBe("TWO");
    expect(JSON.parse(text.slice(...cueSpan(text, 3))).action).toBe("THREE");
    expect(cueSpan(text, 4)).toBeNull();
  });
});

describe("a misnamed rig", () => {
  it("does not also report a gap where its cue sits", () => {
    const { warnings } = validateCueSheet(sheet("VAULT_LOCK", "NOPE", "VAULT_LOCK"));
    expect(warnings.filter((w) => /Nothing is scheduled/.test(w.message))).toEqual([]);
  });
});
