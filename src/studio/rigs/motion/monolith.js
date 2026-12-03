import * as THREE from "three";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { MONOLITH_SHAPES, MONOLITH_MAX_COUNT, createMonolithGeometry } from "../shapes.js";
import { easeOutCubic } from "../easing.js";

// --- 1..20 GEOMETRIC & MOTION RIGS ---
function buildMonoliths(rig) {
  const configs = [
    { x: -1.15, w: 0.75, h: 3.1, d: 0.5, z: -0.2 },
    { x: 0.0, w: 0.95, h: 3.8, d: 0.6, z: 0.2 },
    { x: 1.15, w: 0.75, h: 2.9, d: 0.5, z: -0.2 },
    { x: -0.6, w: 0.55, h: 2.3, d: 0.4, z: 0.6 },
    { x: 0.6, w: 0.55, h: 2.5, d: 0.4, z: 0.6 },
  ];

  configs.forEach((cfg, idx) => {
    const group = new THREE.Group();
    const bodyGeo = createMonolithGeometry("slab", cfg.w, cfg.h, cfg.d);
    const body = new THREE.Mesh(bodyGeo, rig.obsidianMat);
    const edges = rig.fatEdges(bodyGeo);

    const topEdge = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.w + 0.02, 0.04, cfg.d + 0.02),
      rig.glowMat,
    );
    topEdge.position.y = cfg.h / 2;

    group.add(body, edges, topEdge);
    group.position.set(cfg.x, -7, cfg.z);
    group.visible = false;

    rig.root.add(group);
    rig.monoliths.push({
      group,
      body,
      edges,
      cfg,
      currentShape: "slab",
      targetY: idx % 2 === 0 ? 0.15 : -0.2,
    });
  });
}

function syncMonolithShape(rig, shape) {
  rig.monoliths.forEach((m) => {
    if (m.currentShape === shape) return;
    m.body.geometry.dispose();
    m.edges.geometry.dispose();
    const nextGeo = createMonolithGeometry(shape, m.cfg.w, m.cfg.h, m.cfg.d);
    m.body.geometry = nextGeo;
    m.edges.geometry = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(nextGeo));
    m.currentShape = shape;
  });
}

export const parts = [
  { name: "Monoliths", group: null, build: buildMonoliths },
];

export const entries = {
  MONOLITH_RISE: {
    category: "motion",
    summary: "Obsidian monoliths rise from below the frame with a staggered ease.",
    keys: ["shape", "count"],
    params: [
      `shape: ${MONOLITH_SHAPES.join(" | ")} (default ${MONOLITH_SHAPES[0]})`,
      `count: 1-${MONOLITH_MAX_COUNT} (default 3)`,
    ],
    update(rig, { u, t, params }) {
      syncMonolithShape(rig, params.shape || "slab");
      const count = Math.min(
        rig.monoliths.length,
        Math.max(1, Number(params.count) || 3),
      );
      for (let i = 0; i < count; i++) {
        const m = rig.monoliths[i];
        const stagger = i * 0.12;
        const localU = easeOutCubic(
          (u - stagger) / Math.max(0.25, 1 - stagger),
        );
        m.group.visible = true;
        m.group.position.y = THREE.MathUtils.lerp(-7.5, m.targetY, localU);
        m.group.rotation.y = Math.sin(t * 0.7 + i) * 0.12;
      }
    },
  },
};
