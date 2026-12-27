import { describe, expect, it } from "vitest";
import { PrestigeStage, SLEEP_SIZE, OUTPUT_WIDTH, OUTPUT_HEIGHT } from "../src/studio/stage.js";

// A stage without WebGL: the three buffers are stand-ins that note their size.
function fakeStage() {
  const sizes = () => {
    const o = { size: [OUTPUT_WIDTH, OUTPUT_HEIGHT], calls: 0 };
    o.setSize = (w, h) => { o.size = [w, h]; o.calls++; };
    return o;
  };
  const s = Object.create(PrestigeStage.prototype);
  s.width = OUTPUT_WIDTH; s.height = OUTPUT_HEIGHT;
  s.renderer = sizes(); s.composer = sizes(); s.outgoingTarget = sizes();
  s.drawn = 0;
  s.composer.render = () => { s.drawn++; };
  s.actionRig = { applyCue() {} };
  s.mixPass = { uniforms: { uMix: {}, uMode: {}, uEdge: { value: { copy() {} } }, uAspect: {} } }; s.bloomPass = {};
  return s;
}
const all = (s) => [s.renderer, s.composer, s.outgoingTarget];

describe("stage sleep", () => {
  it("shrinks every full-size buffer while asleep and restores them exactly", () => {
    const s = fakeStage();
    s.sleep();
    for (const b of all(s)) expect(b.size).toEqual([SLEEP_SIZE, SLEEP_SIZE]);
    s.wake();
    for (const b of all(s)) expect(b.size).toEqual([OUTPUT_WIDTH, OUTPUT_HEIGHT]);
  });

  it("the sleeping size is tiny compared with the real one", () => {
    expect(SLEEP_SIZE * SLEEP_SIZE).toBeLessThan(OUTPUT_WIDTH * OUTPUT_HEIGHT / 1000);
  });

  it("draws nothing while asleep and draws again after waking", () => {
    const s = fakeStage();
    s.sleep();
    s.renderAt(0, null);
    expect(s.drawn).toBe(0);
    s.wake();
    s.renderAt(0, null);
    expect(s.drawn).toBe(1);
  });

  it("sleeping or waking twice does not resize twice, and waking while awake does nothing", () => {
    const s = fakeStage();
    s.wake();
    expect(s.renderer.calls).toBe(0);
    s.sleep(); s.sleep();
    expect(s.renderer.calls).toBe(1);
    s.wake(); s.wake();
    expect(s.renderer.calls).toBe(2);
    expect(s.asleep).toBe(false);
  });
});
