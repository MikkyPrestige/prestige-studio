import * as THREE from "three";
import { addPath, beatLevel, clamp01, roundRect } from "../party-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// A chain comes down, link by link, and lifts a sunken block back up.
const LINKS = 6;

function buildChainRescue(rig) {
  rig.chainGroup.visible = false;
  const g = rig.chainGroup;
  const chain = new THREE.Group();
  const links = Array.from({ length: LINKS }, (_, i) => {
    const link = new THREE.Group();
    const thin = i % 2 === 1;
    addPath(rig, link, thin ? [[0, 0.24], [0, -0.24]] : roundRect(0, 0, 0.34, 0.56, 0.17), thin ? 12 : 8);
    link.position.y = i * 0.4;
    chain.add(link);
    return link;
  });
  const load = new THREE.Group();
  const geo = new THREE.BoxGeometry(1.1, 0.8, 0.4);
  const box = new THREE.Mesh(geo, rig.obsidianMat);
  box.add(rig.fatEdges(geo, { width: 7 }));
  const gem = new THREE.Mesh(new THREE.CircleGeometry(0.22, 4), rig.tintMat(SURFACE_GLOW));
  gem.position.z = 0.23;
  load.add(box, gem);
  load.position.y = -0.62;
  chain.add(load);
  g.add(chain);
  const waves = [0, 1, 2].map((k) => {
    const points = Array.from({ length: 49 }, (_, i) => [-1.45 + (i / 48) * 2.9, Math.sin((i / 48) * Math.PI * 6 + k) * 0.09]);
    const wave = addPath(rig, g, points, 6 - k * 1.5, k > 0, 0.3);
    wave.position.y = -0.75 - k * 0.3;
    return wave;
  });
  const flash = new THREE.Mesh(new THREE.CircleGeometry(0.12, 4), rig.tintMat(LIT_GLOW));
  g.add(flash);
  rig.chain = { chain, links, load, gem, waves, flash };
}

export const parts = [{ name: "ChainRescue", group: "chainGroup", build: buildChainRescue }];

export const entries = {
  CHAIN_RESCUE: {
    category: "music",
    summary: "A chain drops to a block that has sunk under the waves and hauls it back up into the light. For a rescue, a recovery or something that held.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.chainGroup.visible = true;
      const level = beatLevel(ctx);
      const { chain, gem, waves, flash } = rig.chain;
      const down = clamp01(u / 0.3);
      const pull = clamp01((u - 0.38) / 0.4);
      const ease = pull * pull * (3 - 2 * pull);
      // the chain's foot goes down to the block, then both come up
      const foot = 0.7 - 1.3 * down + 1.0 * ease;
      chain.position.set(0.04 * Math.sin(t * 3), foot, 0);
      rig.chain.load.position.y = pull > 0 || down >= 1 ? -0.62 : -0.62 - (foot + 0.6);
      gem.rotation.z = t;
      gem.scale.setScalar(0.8 + 0.5 * level);
      waves.forEach((wave, k) => { wave.position.x = 0.12 * Math.sin(t * 2 + k * 2); });
      flash.visible = pull > 0;
      flash.position.set(0.75, foot - 0.2, 0.4);
      flash.rotation.z = t * 3;
      flash.scale.setScalar(0.6 + level);
    },
  },
};
