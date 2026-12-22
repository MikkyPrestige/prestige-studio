import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");

// The editor header is only the export controls, so the buttons and switches
// have the whole row on a phone.
describe("editor header", () => {
  const header = html.slice(
    html.indexOf('class="panel-header"'),
    html.indexOf('id="status-bar"'),
  );

  it("draws no title or subtitle, only the controls", () => {
    expect(header).not.toMatch(/class="subtitle"/);
    expect(header).not.toMatch(/Browser-Based/);
    expect(header).not.toMatch(/<h1(?![^>]*sr-only)/);
    expect(css).not.toMatch(/\.subtitle\s*\{/);
  });

  it("keeps the page heading for screen readers, drawn off screen", () => {
    expect(header).toMatch(/<h1 class="sr-only">Prestige Studio<\/h1>/);
    const rule = css.match(/\.sr-only\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/position:\s*absolute/);
    expect(rule[1]).toMatch(/clip:\s*rect\(0 0 0 0\)/);
  });

  it("puts the video format on the Export button instead", () => {
    const btn = header.match(/<button[^>]*id="btn-export"[^>]*>/);
    expect(btn).not.toBeNull();
    expect(btn[0]).toMatch(/title="[^"]*1080×1920[^"]*30 fps/);
  });

  it("lets the controls wrap and sit on the right of the full row", () => {
    const actions = css.match(/\.header-actions\s*\{([^}]*)\}/)[1];
    expect(actions).toMatch(/flex-wrap:\s*wrap/);
    expect(actions).toMatch(/justify-content:\s*flex-end/);
    expect(css.match(/\.panel-header\s*\{([^}]*)\}/)[1]).toMatch(
      /justify-content:\s*flex-end/,
    );
  });

  it("still has both switches and both buttons", () => {
    for (const id of ["smaller-file", "louder-voice", "btn-cancel", "btn-export"]) {
      expect(header).toContain(`id="${id}"`);
    }
  });
});
