import * as THREE from "three";
import { addLine, addMesh, bpmOf, ellipse, mod, shapeFor, twoShapes } from "../stage-kit.js";

// Six-sided rings fly out of the distance, one every two beats, and past the viewer.
const RINGS = 11;
const SPACING = 1.5;

function buildSoundTunnel(rig) {
  rig.soundTunnelGroup.visible = false;
  rig.soundTunnel = twoShapes(rig.soundTunnelGroup, (g, wide) => {
    const r = wide ? 1.8 : 1.6;
    const hex = Array.from({ length: 7 }, (_, k) => {
      const a = (k / 6) * Math.PI * 2;
      return [Math.cos(a) * r * (wide ? 1.55 : 1), Math.sin(a) * r * (wide ? 1 : 1.25)];
    });
    const rings = Array.from({ length: RINGS }, (_, i) => {
      const ring = new THREE.Group();
      ring.position.y = 0.3;
      addLine(rig, ring, hex, i < 3 ? 7 : i < 6 ? 4 : 2, i >= 6);
      g.add(ring);
      return ring;
    });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      addLine(rig, g, [[Math.cos(a) * 0.22, 0.3 + Math.sin(a) * 0.22], [Math.cos(a) * (wide ? 1 : 0.7), 0.3 + Math.sin(a) * 0.8]], 2, true);
    }
    const core = addMesh(g, new THREE.CircleGeometry(0.2, 40), rig.tintMat(1.5), 0, 0.3, 0);
    return { rings, core };
  });
}

export const parts = [{ name: "SoundTunnel", group: "soundTunnelGroup", build: buildSoundTunnel }];

export const entries = {
  SOUND_TUNNEL: {
    category: "music",
    summary: "Six-sided rings fly out of the distance and past the viewer, twisting as they come, with a bright core that hits on the beat. With audio loaded, louder passages push the near rings wider.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.soundTunnelGroup.visible = true;
      const beatNo = t * (bpmOf(params) / 60);
      const { rings, core } = shapeFor(rig, rig.soundTunnel);
      const flow = beatNo / 2;
      const since = beatNo - Math.floor(beatNo);
      const hit = Math.exp(-since * 5) * (energyAt ? 0.4 + 1.2 * energyAt(time) : 1);
      rings.forEach((ring, i) => {
        const depth = i - mod(flow, 1);
        ring.position.z = -depth * SPACING;
        // the nearest ring opens up as it passes, and is gone before it covers much
        ring.visible = depth > -0.45;
        ring.scale.setScalar(depth < 0 ? 1 - depth * 1.6 : 1 + (i < 3 ? 0.06 * hit : 0));
        ring.rotation.z = (i + Math.floor(flow)) * 0.16;
      });
      core.scale.setScalar(1 + 0.45 * hit);
    },
  },
};
