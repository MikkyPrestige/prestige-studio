import * as THREE from "three";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.96;

// A mixing desk: six channel strips with a fader that slides and a knob that turns.
const CH = 6;
const WIDE_CH = 11;
const GAP = 0.56;
const TRAVEL = 1.15; // the cap moves from -TRAVEL to +TRAVEL

function buildMixerFaders(rig) {
  rig.mixerGroup.visible = false;
  rig.mixerGroup.scale.setScalar(FIT);
  const strips = [];
  const slotGeo = new THREE.BoxGeometry(0.1, 2.7, 0.1);
  const capGeo = new THREE.BoxGeometry(0.4, 0.24, 0.2);
  const tickGeo = new THREE.BoxGeometry(0.1, 0.03, 0.03);
  const knobGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 24);
  knobGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < WIDE_CH; i++) {
    const x = (i - (CH - 1) / 2) * GAP;
    const slot = new THREE.Mesh(slotGeo, rig.obsidianMat);
    slot.add(rig.barEdges(slotGeo));
    slot.position.set(x, -0.35, 0);
    const ticks = [];
    for (let k = 0; k < 7; k++) {
      const tick = new THREE.Mesh(tickGeo, rig.glowMat);
      tick.position.set(x - 0.2, -0.35 + (k - 3) * 0.38, 0.02);
      rig.mixerGroup.add(tick);
      ticks.push(tick);
    }
    const cap = new THREE.Mesh(capGeo, rig.obsidianMat);
    cap.add(rig.bodyEdges(capGeo));
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.04), rig.glowMat);
    line.position.z = 0.11;
    cap.add(line);
    const knob = new THREE.Mesh(knobGeo, rig.obsidianMat);
    knob.add(rig.bodyEdges(knobGeo));
    const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.04), rig.glowMat);
    pointer.position.set(0, 0.08, 0.09);
    knob.add(pointer);
    knob.position.set(x, 1.55, 0);
    rig.mixerGroup.add(slot, cap, knob);
    strips.push({ cap, knob, slot, ticks });
  }
  rig.mixer = { strips: strips.slice(0, CH), extra: strips.slice(CH) };
}

export const parts = [{ name: "MixerFaders", group: "mixerGroup", build: buildMixerFaders }];

export const entries = {
  MIXER_FADERS: {
    category: "music",
    summary: "Six channel strips: each fader cap slides to its own level and each knob turns. With audio loaded the faders ride the loudness at slightly different delays; without audio they drift on their own.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.mixerGroup.visible = true;
      const count = rig.wide ? WIDE_CH : CH;
      [...rig.mixer.strips, ...rig.mixer.extra].forEach(({ cap, knob, slot, ticks }, i) => {
        const x = (i - (count - 1) / 2) * GAP;
        for (const part of [cap, knob, slot, ...ticks]) part.visible = i < count;
        slot.position.x = x;
        knob.position.x = x;
        for (const tick of ticks) tick.position.x = x - 0.2;
        const drift = 0.5 + 0.5 * Math.sin(t * (0.9 + i * 0.23) + i * 1.7);
        const level = energyAt
          ? Math.min(1, energyAt(time - i * 0.05) * (0.55 + 0.45 * drift) * 1.2)
          : drift;
        cap.position.set(x, -0.35 - TRAVEL + level * 2 * TRAVEL, 0.1);
        knob.rotation.z = -1.2 + (0.5 + 0.5 * Math.sin(t * 0.6 + i * 2.1)) * 2.4;
      });
    },
  },
};
