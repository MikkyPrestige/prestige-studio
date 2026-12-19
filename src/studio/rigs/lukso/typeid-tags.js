import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A typeId is the hash of a name, and it says what happened: tokens received, LYX received, a new follower.
// Three packets of three different shapes run one after another into a socket block on the right. Each carries its
// own tag (a different bar pattern); when it lands, a copy of its tag is pinned in a log row above.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const lerp = THREE.MathUtils.lerp;
const Y = 1.4;
const SOCKET_X = 0.9;
const X0 = -1.1;
const X1 = SOCKET_X - 0.5;
const WINDOWS = [[0.18, 0.36], [0.4, 0.58], [0.62, 0.8]];
const LOG_X = [-0.5, 0, 0.5];
const LOG_Y = 2.05;
const TAG_SCALE = 1.4;
// Bar patterns for the three tags: [x offset, width] per bar. All different.
const PATTERNS = [
  [[-0.07, 0.06], [0.01, 0.12]],
  [[-0.08, 0.14], [0.09, 0.04]],
  [[-0.08, 0.04], [-0.01, 0.04], [0.06, 0.07]],
];

function buildTypeIdTags(rig) {
  rig.typeIdTagsGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  const blockGeo = new THREE.BoxGeometry(0.62, 0.7, 0.16);
  rig.tidSocket = new THREE.Mesh(blockGeo, rig.obsidianMat);
  rig.tidSocket.add(rig.bodyEdges(blockGeo));
  const core = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), glow);
  core.position.z = 0.12;
  rig.tidSocket.add(core);
  rig.tidSocket.position.set(SOCKET_X, Y, 0);
  rig.tidPort = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 20), lit);
  rig.tidPort.position.set(SOCKET_X - 0.33, Y, 0.1);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 0.03, 0.03), lit);
  rail.position.set((X0 + X1) / 2, Y, -0.02);
  rig.tidRail = rail;

  const tagGeo = new THREE.BoxGeometry(0.26, 0.11, 0.03);
  const makeTag = (pattern) => {
    const g = new THREE.Group();
    const back = new THREE.Mesh(tagGeo, rig.obsidianMat);
    back.add(rig.bodyEdges(tagGeo));
    g.add(back);
    pattern.forEach(([x, w]) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.03), lit);
      bar.position.set(x + w / 2, 0, 0.03);
      g.add(bar);
    });
    return g;
  };

  // Three packets of three different shapes: tokens (octahedron), LYX (flat coin), follow (tetrahedron).
  const shapes = [
    new THREE.OctahedronGeometry(0.09, 0),
    new THREE.CylinderGeometry(0.09, 0.09, 0.035, 18),
    new THREE.TetrahedronGeometry(0.11, 0),
  ];
  rig.tidPackets = shapes.map((geo) => new THREE.Mesh(geo, lit));
  rig.tidPackets[1].rotation.x = Math.PI / 2;
  rig.tidCarried = PATTERNS.map(makeTag);
  rig.tidCarried.forEach((g) => g.scale.setScalar(TAG_SCALE));
  rig.tidLog = PATTERNS.map(makeTag);
  rig.tidLog.forEach((g, i) => g.position.set(LOG_X[i], LOG_Y, 0.05));

  rig.typeIdTagsGroup.add(rig.tidSocket, rig.tidPort, rig.tidRail, ...rig.tidPackets, ...rig.tidCarried, ...rig.tidLog);

  const mainBadge = rig._registerBadge("TYPEID = HASH OF A NAME", "primary");
  mainBadge.sprite.position.set(0, 0.0, 0.4);
  const subBadge = rig._registerBadge("TOKENS · LYX · FOLLOW", "secondary");
  subBadge.sprite.position.set(0, -0.65, 0.3);
  rig.typeIdTagsGroup.add(mainBadge.sprite, subBadge.sprite);
  rig.typeIdTagsBadges = [
    { badge: mainBadge, defaultText: "TYPEID = HASH OF A NAME" },
    { badge: subBadge, defaultText: "TOKENS · LYX · FOLLOW" },
  ];
}

export const parts = [
  { name: "TypeIdTags", group: "typeIdTagsGroup", build: buildTypeIdTags },
];

export const entries = {
  TYPEID_TAGS: {
    category: "lukso",
    summary: "Three packets of three different shapes run one after another into a socket block. Each carries its own tag with a different bar pattern, and a copy of its tag is pinned in a log row above once it lands.",
    params: [
      `${BADGE_NOTE}. label: "TYPEID = HASH OF A NAME"; labels: "TOKENS · LYX · FOLLOW"`,
    ],
    update(rig, { u, t, params }) {
      rig.typeIdTagsGroup.visible = true;
      rig._applyBadgeOverrides(rig.typeIdTagsBadges, params);

      rig.tidSocket.scale.setScalar(pop((u - 0.04) / 0.1));
      rig.tidRail.scale.x = pop((u - 0.1) / 0.08);

      let swell = 0;
      WINDOWS.forEach(([a, b], i) => {
        const k = (u - a) / (b - a);
        const moving = k > 0 && k < 1;
        const pkt = rig.tidPackets[i];
        const tag = rig.tidCarried[i];
        pkt.visible = moving;
        tag.visible = moving;
        if (moving) {
          const x = lerp(X0, X1, easeInOutCubic(k));
          pkt.position.set(x, Y, 0.1);
          pkt.rotation.y = t * 4;
          tag.position.set(x, Y + 0.28, 0.1);
        }
        // The socket swells as each packet lands.
        swell = Math.max(swell, Math.sin(Math.PI * clamp01((u - b) / 0.08)));
        // The pinned copy appears once the packet has landed.
        rig.tidLog[i].visible = u > b;
        rig.tidLog[i].scale.setScalar(TAG_SCALE * pop((u - b) / 0.06));
      });
      rig.tidPort.scale.setScalar(pop((u - 0.14) / 0.08) * (1 + 0.3 * swell));
    },
  },
};
