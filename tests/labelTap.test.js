import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { labelField, labelValue } from "../src/studio/labelText.js";

const cue = { action: "LUKSO_NETWORK", params: { labels: ["", "MINE"] } };

describe("tap a label", () => {
  it("finds the main badge and the others", () => {
    expect(labelField(cue, 0)).toMatchObject({ key: "label", value: "" });
    expect(labelField(cue, 2)).toMatchObject({ key: "labels", value: "MINE" });
    expect(labelField(cue, 2).placeholder).toBeTruthy();
  });

  it("has nothing for a rig without editable labels or a slot it lacks", () => {
    expect(labelField({ action: "VINYL_RECORD" }, 0)).toBeNull();
    expect(labelField(cue, 40)).toBeNull();
    expect(labelField(null, 0)).toBeNull();
  });

  it("changes one entry and keeps the rest", () => {
    expect(labelValue(cue, 0, "NEW")).toBe("NEW");
    const list = labelValue(cue, 1, "FIRST");
    expect(list.slice(0, 2)).toEqual(["FIRST", "MINE"]);
  });

  it("numbers the labels as the rig draws them", () => {
    const rig = readFileSync("src/studio/rigs/rig.js", "utf8");
    expect(rig).toContain("badges.forEach((entry, i) => { if (entry.badge.sprite) entry.badge.sprite.userData.slot = i; });");
  });
});
