import * as THREE from "three";

function buildWaveformPulse(rig) {
  rig.waveformGroup.visible = false;
  rig.waveBars = [];
  const count = 13;
  const spacing = 0.26;
  const startX = -((count - 1) * spacing) / 2;

  for (let i = 0; i < count; i++) {
    const barGroup = new THREE.Group();
    const barGeo = new THREE.BoxGeometry(0.16, 1.6, 0.24);
    const bar = new THREE.Mesh(barGeo, rig.obsidianMat);
    bar.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(barGeo), rig.wireMat),
    );

    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 0.26),
      rig.glowMat,
    );
    tip.position.y = 0.84;

    barGroup.add(bar, tip);
    barGroup.position.x = startX + i * spacing;
    rig.waveformGroup.add(barGroup);
    rig.waveBars.push({ barGroup, tip, index: i });
  }
}

export const parts = [
  { name: "WaveformPulse", group: "waveformGroup", build: buildWaveformPulse },
];

export const entries = {
  WAVEFORM_PULSE: {
    category: "motion",
    summary:
      "Thirteen bars. With a voiceover or track loaded they show its real loudness, rippling outward from the center; without audio (or with react 0) they run a synthetic wave.",
    params: [],
    update(rig, { t, time, energyAt }) {
      rig.waveformGroup.visible = true;
      const mid = (rig.waveBars.length - 1) / 2;
      rig.waveBars.forEach(({ barGroup, tip, index }) => {
        const wave = energyAt
          ? // Outer bars show slightly older audio, so hits ripple outward.
            energyAt(time - Math.abs(index - mid) * 0.045)
          : Math.abs(Math.sin(t * 5.2 + index * 0.55));
        barGroup.scale.y = 0.25 + wave * 1.45;
        tip.position.y = 0.84;
      });
    },
  },
};
