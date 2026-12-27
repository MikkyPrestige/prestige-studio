import * as THREE from "three";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.95;

// A radio tuner. The needle starts off the station, hunts back and forth and
// locks on to params.freq (default 101.0). Once locked, the signal LEDs follow
// the loudness.
const LOW = 88;
const HIGH = 108;
const W = 2.8;
const LEDS = 5;
const WIDE_W = 6.0; // wide video: a longer dial and more signal lights
const WIDE_LEDS = 11;

const xAt = (f, width = W) => -width / 2 + ((f - LOW) / (HIGH - LOW)) * width;

function buildRadioDial(rig) {
  rig.radioGroup.visible = false;
  rig.radioGroup.scale.setScalar(FIT);
  const g = rig.radioGroup;
  const bodyGeo = new THREE.BoxGeometry(3.1, 3.2, 0.2);
  const body = new THREE.Mesh(bodyGeo, rig.obsidianMat);
  body.add(rig.bodyEdges(bodyGeo));
  body.position.z = -0.15;
  g.add(body);
  const glassGeo = new THREE.BoxGeometry(W + 0.2, 0.95, 0.05);
  const glass = new THREE.Mesh(glassGeo, rig.obsidianMat);
  glass.add(rig.fatEdges(glassGeo, { width: 3 }));
  glass.position.set(0, 0.85, 0);
  g.add(glass);
  const ticks = [];
  for (let f = LOW; f <= HIGH; f++) {
    const major = (f - LOW) % 4 === 0;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(major ? 0.05 : 0.03, major ? 0.38 : 0.2, 0.03), rig.tintMat(major ? 0.9 : 0.6));
    tick.position.set(xAt(f), 0.85 - (major ? 0.0 : 0.09), 0.04);
    g.add(tick);
    ticks.push({ tick, f });
  }
  const needleGeo = new THREE.BoxGeometry(0.06, 1.05, 0.05);
  const needle = new THREE.Mesh(needleGeo, rig.tintMat(SURFACE_GLOW));
  needle.position.set(0, 0.85, 0.09);
  g.add(needle);
  const leds = [];
  for (let i = 0; i < WIDE_LEDS; i++) {
    const geo = new THREE.BoxGeometry(0.34, 0.2, 0.06);
    const led = new THREE.Mesh(geo, rig.obsidianMat);
    led.add(rig.bodyEdges(geo));
    led.position.set((i - (LEDS - 1) / 2) * 0.46, -0.1, 0);
    g.add(led);
    leds.push(led);
  }
  // speaker grille
  const slots = [];
  for (let i = 0; i < 5; i++) {
    const geo = new THREE.BoxGeometry(2.4, 0.07, 0.04);
    const slot = new THREE.Mesh(geo, rig.obsidianMat);
    slot.add(rig.barEdges(geo));
    slot.position.set(0, -0.7 - i * 0.18, 0);
    g.add(slot);
    slots.push(slot);
  }
  rig.radio = { needle, leds: leds.slice(0, LEDS), extra: leds.slice(LEDS), body, glass, ticks, slots };
}

export const parts = [{ name: "RadioDial", group: "radioGroup", build: buildRadioDial }];

export const entries = {
  RADIO_DIAL: {
    category: "music",
    summary: "A radio tuner. The needle starts off the station, hunts back and forth and locks on to params.freq (88 to 108, default 101.0). Once locked, the five signal lights follow the loudness.",
    params: ["freq: 88 to 108 (default 101.0)"],
    keys: ["freq"],
    update(rig, { t, local, time, energyAt, params }) {
      rig.radioGroup.visible = true;
      const f = Math.min(HIGH, Math.max(LOW, Number(params.freq) || 101));
      // start 6 MHz off and settle: a damped swing, a pure function of the time since the cue began
      const off = f > 98 ? -6 : 6;
      const at = f + off * Math.exp(-local * 1.4) * Math.cos(local * 5.5);
      const width = rig.wide ? WIDE_W : W;
      const { body, glass, ticks, slots, needle } = rig.radio;
      body.scale.x = rig.wide ? 6.5 / 3.1 : 1;
      glass.scale.x = (width + 0.2) / (W + 0.2);
      for (const slot of slots) slot.scale.x = rig.wide ? 5.6 / 2.4 : 1;
      for (const { tick, f: mhz } of ticks) tick.position.x = xAt(mhz, width);
      needle.position.x = xAt(Math.min(HIGH, Math.max(LOW, at)), width);
      const locked = Math.abs(at - f) < 0.6 ? 1 : 0;
      const level = energyAt ? Math.min(1, energyAt(time) * 1.2) : 0.5 + 0.3 * Math.sin(t * 2.4);
      const count = rig.wide ? WIDE_LEDS : LEDS;
      [...rig.radio.leds, ...rig.radio.extra].forEach((led, i) => {
        led.visible = i < count;
        led.position.x = (i - (count - 1) / 2) * 0.46;
        led.material = locked && (i + 0.5) / count <= level ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
      });
    },
  },
};
