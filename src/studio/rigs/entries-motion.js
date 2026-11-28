// Registry entries for the motion and geometry rigs. See registry.js for what
// each field means. Meshes are built in parts-motion.js; update() only poses them.

import * as THREE from "three";
import { NODE_SHAPES, MONOLITH_SHAPES, MONOLITH_MAX_COUNT } from "./shapes.js";
import { easeInOutCubic, easeOutCubic } from "./easing.js";
import { syncNodeShape, syncMonolithShape } from "./parts-motion.js";

export const MOTION_ENTRIES = {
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

  CARTOGRAPHY_TRACE: {
    category: "motion",
    summary: "Grid floor with a glowing route that traces forward while the camera drifts.",
    params: [],
    camera({ u }) {
      const eased = easeInOutCubic(u);
      return {
        pos: [
          THREE.MathUtils.lerp(-1.4, 1.4, eased),
          1.9,
          THREE.MathUtils.lerp(9.0, 7.2, eased),
        ],
        look: [0, -0.7, -0.4],
      };
    },
    update(rig, { u }) {
      rig.cartographyGroup.visible = true;
      const eased = easeInOutCubic(u);
      rig.routeMesh.scale.set(1, 1, 0.2 + eased * 0.8);
    },
  },

  NODE_IGNITE: {
    category: "motion",
    summary: "Five nodes ignite one emissive burst at a time.",
    keys: ["shape"],
    params: [
      `shape: ${NODE_SHAPES.join(" | ")} (default ${NODE_SHAPES[0]})`,
      "intensity: also scales node emission (default 1)",
    ],
    update(rig, { u, t, params }) {
      syncNodeShape(rig, params.shape || "octahedron");
      rig.nodesGroup.visible = true;
      const intensityBoost = Number(params.intensity) || 1.0;
      const ign = easeOutCubic(u);
      rig.nodeItems.forEach((item, idx) => {
        item.mesh.rotation.y = t * 1.1 + idx;
        item.mesh.rotation.x = t * 0.6;
        item.mesh.scale.setScalar(0.4 + ign * 0.65);
        item.mat.emissiveIntensity = (0.2 + ign * 2.2) * intensityBoost;
      });
    },
  },

  SIGNAL_ARC: {
    category: "motion",
    summary: "Pulses travel along curved arcs between the five nodes.",
    keys: ["shape"],
    params: [`shape: ${NODE_SHAPES.join(" | ")} (default ${NODE_SHAPES[0]})`],
    update(rig, { u, t, params }) {
      syncNodeShape(rig, params.shape || "octahedron");
      rig.nodesGroup.visible = true;
      rig.signalGroup.visible = true;
      rig.nodeItems.forEach((item, idx) => {
        item.mesh.rotation.x = 0;
        item.mesh.rotation.y = t * 0.9 + idx;
        item.mesh.scale.setScalar(1);
        item.mat.emissiveIntensity = 1.4;
      });
      rig.arcs.forEach((arc, idx) => {
        const tArc = (u * 1.3 + idx * 0.22) % 1;
        arc.pulse.position.copy(arc.curve.getPointAt(tArc));
      });
    },
  },

  VAULT_LOCK: {
    category: "motion",
    summary: "Icosahedron core while two rings rotate into a locked alignment.",
    params: [],
    update(rig, { u, t }) {
      rig.vaultGroup.visible = true;
      const lockU = easeInOutCubic(u);
      rig.vaultCore.rotation.y = t * 0.8;
      rig.vaultRingOuter.rotation.x = THREE.MathUtils.lerp(1.4, 0.35, lockU);
      rig.vaultRingOuter.rotation.y = t * (1.2 - lockU * 0.8);
      rig.vaultRingInner.rotation.y = THREE.MathUtils.lerp(-1.5, 0.4, lockU);
      rig.vaultRingInner.rotation.z = t * 0.6;
    },
  },

  PRISM_SPLIT: {
    category: "motion",
    summary: "Six prism blocks fan out from the center into a rotating ring.",
    params: [],
    update(rig, { u, t }) {
      rig.prismGroup.visible = true;
      const splitU = easeOutCubic(u);
      const radius = THREE.MathUtils.lerp(0.15, 1.45, splitU);
      rig.prismPieces.forEach((p, idx) => {
        const a = p.angle + t * 0.55;
        p.mesh.position.set(
          Math.cos(a) * radius,
          Math.sin(a) * radius,
          Math.sin(t + idx) * 0.25,
        );
        p.mesh.rotation.z = a + Math.PI / 2;
        p.mesh.rotation.y = t * 0.8 + idx;
      });
    },
  },

  CHAMBER_SCAN: {
    category: "motion",
    summary: "Wireframe chamber around an octahedron with a scan plane sweeping up.",
    params: [],
    update(rig, { u, t }) {
      rig.scanGroup.visible = true;
      const scanU = easeInOutCubic(u);
      rig.scanPlane.position.y = THREE.MathUtils.lerp(-1.4, 1.4, scanU);
      rig.scanCore.rotation.y = t * 0.7;
      rig.scanCore.rotation.x = t * 0.4;
    },
  },

  GRAVITY_CONVERGE: {
    category: "motion",
    summary: "Fourteen tetrahedron shards are pulled inward to a tight core.",
    params: [],
    update(rig, { u, t }) {
      rig.convergeGroup.visible = true;
      const convU = easeInOutCubic(u);
      const dist = THREE.MathUtils.lerp(4.2, 0.65, convU);
      rig.shards.forEach((s) => {
        s.mesh.position.copy(s.dir).multiplyScalar(dist);
        s.mesh.rotation.x = t * 1.4 + s.phase;
        s.mesh.rotation.y = t * 1.1 + s.phase;
      });
    },
  },

  CAMERA_ORBIT_PUSH: {
    category: "motion",
    summary: "Node network seen through a camera that orbits and pushes in.",
    params: [],
    camera({ u }) {
      const pushU = easeInOutCubic(u);
      const angle = THREE.MathUtils.lerp(-0.65, 0.65, pushU);
      const radius = THREE.MathUtils.lerp(9.2, 6.4, pushU);
      return {
        pos: [
          Math.sin(angle) * radius,
          THREE.MathUtils.lerp(1.4, 0.6, pushU),
          Math.cos(angle) * radius,
        ],
        look: [0, 0.1, 0],
      };
    },
    update(rig, { u, t }) {
      rig.nodesGroup.visible = true;
      rig.signalGroup.visible = true;
      rig.nodeItems.forEach((item, idx) => {
        item.mesh.rotation.x = 0;
        item.mesh.rotation.y = t * 0.8 + idx;
        item.mesh.scale.setScalar(1);
        item.mat.emissiveIntensity = 1.5;
      });
      rig.arcs.forEach((arc, idx) => {
        const tArc = (u * 1.2 + idx * 0.25) % 1;
        arc.pulse.position.copy(arc.curve.getPointAt(tArc));
      });
    },
  },

  HOLD_RESOLVE: {
    category: "motion",
    summary: "Vault settles to a near-still hold while the camera eases back.",
    params: [],
    camera({ u }) {
      const settle = easeInOutCubic(u);
      return { pos: [0, 1.0, THREE.MathUtils.lerp(7.5, 8.6, settle)] };
    },
    update(rig, { u, t, local }) {
      rig.vaultGroup.visible = true;
      const settle = easeInOutCubic(u);
      rig.vaultCore.rotation.y = local * 0.09 * (1 - settle * 0.35);
      rig.vaultRingOuter.rotation.x = THREE.MathUtils.lerp(0.6, 0.25, settle);
      rig.vaultRingOuter.rotation.y = t * (0.4 * (1 - settle * 0.6));
      // Same locked pose VAULT_LOCK ends on, set explicitly so this rig does
      // not depend on which cue was rendered before it.
      rig.vaultRingInner.rotation.y = 0.4;
      rig.vaultRingInner.rotation.z = local * 0.6 * (1 - settle * 0.6);
    },
  },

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

  HELIX_SPIRAL: {
    category: "motion",
    summary: "Double-helix of octahedra spiralling upward.",
    params: [],
    update(rig, { u, t }) {
      rig.helixGroup.visible = true;
      const rise = easeInOutCubic(u);
      rig.helixNodes.forEach(({ mesh, i, strand }) => {
        const angle = i * 0.55 + t * 1.4;
        const r = 0.95;
        mesh.position.set(
          Math.cos(angle) * r * strand,
          THREE.MathUtils.lerp(-2.2, 2.2, (i / 17 + rise * 0.35) % 1),
          Math.sin(angle) * r * strand,
        );
        mesh.rotation.y = t * 1.5 + i;
      });
    },
  },

  ORBITAL_ATOM: {
    category: "motion",
    summary: "Pulsing core with three tilted electron orbits.",
    params: [],
    update(rig, { t }) {
      rig.atomGroup.visible = true;
      rig.atomCore.scale.setScalar(0.85 + Math.sin(t * 4) * 0.15);
      rig.atomOrbits.forEach(({ orbitPivot, speed, phase }) => {
        orbitPivot.rotation.z = t * speed + phase;
      });
    },
  },

  PORTAL_TUNNEL: {
    category: "motion",
    summary: "Eight wireframe frames rush toward the camera like a tunnel.",
    params: [],
    update(rig, { u, t }) {
      rig.tunnelGroup.visible = true;
      rig.tunnelFrames.forEach(({ frame, index }) => {
        const depth = (index / 8 + u * 1.4 + t * 0.25) % 1;
        frame.position.z = THREE.MathUtils.lerp(-12, 6.5, depth);
        frame.rotation.z = depth * 0.6;
        const s = 0.4 + depth * 1.1;
        frame.scale.set(s, s, 1);
      });
    },
  },

  DATA_MATRIX: {
    category: "motion",
    summary: "3x3x3 cube of cells with a pulse wave running through it.",
    params: [],
    update(rig, { u, t }) {
      rig.matrixGroup.visible = true;
      rig.matrixGroup.rotation.y = t * 0.7 + easeInOutCubic(u) * 1.2;
      rig.matrixGroup.rotation.x = Math.sin(t * 0.5) * 0.35;
      let activePulse = 0.35;
      rig.matrixCells.forEach(({ cellGroup, idx }) => {
        const wave = Math.max(0, Math.sin(t * 4.2 - idx * 0.35));
        cellGroup.scale.setScalar(0.8 + wave * 0.4);
        if (wave > activePulse) activePulse = wave;
      });
      rig.matrixCellMat.emissiveIntensity = 0.25 + activePulse * 1.3;
    },
  },

  CROWN_HALO: {
    category: "motion",
    summary: "Spiked crown and halo lift into frame while rotating.",
    params: [],
    update(rig, { u, t }) {
      rig.crownGroup.visible = true;
      const lift = easeOutCubic(u);
      rig.crownGroup.position.y = THREE.MathUtils.lerp(-1.2, 0.25, lift);
      rig.crownGroup.rotation.y = t * 0.6;
      rig.crownHalo.scale.setScalar(0.6 + lift * 0.45);
    },
  },

  SHATTER_SCATTER: {
    category: "motion",
    summary: "Sixteen shards burst outward from the center and tumble.",
    params: [],
    update(rig, { u, local }) {
      rig.scatterGroup.visible = true;
      const burst = easeOutCubic(u);
      const dist = THREE.MathUtils.lerp(0.2, 3.4, burst);
      rig.scatterShards.forEach(({ mesh, dir, rotSpeed }) => {
        mesh.position.copy(dir).multiplyScalar(dist);
        // 30fps-equivalent of the old per-frame increment, now time-based.
        mesh.rotation.x = local * 1.2 * rotSpeed;
        mesh.rotation.y = local * 1.2 * rotSpeed;
      });
    },
  },

  RINGS_ASCEND: {
    category: "motion",
    summary: "Six concentric rings rise into a stacked formation.",
    params: [],
    update(rig, { u, t }) {
      rig.ringsAscendGroup.visible = true;
      const lift = easeInOutCubic(u);
      rig.ascendRings.forEach(({ ring, index }) => {
        ring.position.y = THREE.MathUtils.lerp(-2.0, -0.9 + index * 0.45, lift);
        ring.rotation.z = t * (0.4 + index * 0.1);
      });
    },
  },

  PENDULUM_SWING: {
    category: "motion",
    summary: "Three pendulums swinging out of phase.",
    params: [],
    update(rig, { t }) {
      rig.pendulumGroup.visible = true;
      rig.pendulums.forEach(({ pivot, phase }) => {
        pivot.rotation.z = Math.sin(t * 2.6 + phase) * 0.55;
      });
    },
  },

  GRID_RIPPLE: {
    category: "motion",
    summary: "7x7 column grid with a radial ripple.",
    params: [],
    update(rig, { t }) {
      rig.rippleGroup.visible = true;
      rig.rippleGroup.rotation.y = Math.sin(t * 0.4) * 0.25;
      rig.rippleColumns.forEach(({ mesh, dist }) => {
        const wave = Math.sin(t * 4.2 - dist * 2.1);
        mesh.position.y = -0.5 + wave * 0.65;
        mesh.scale.y = 0.6 + Math.abs(wave) * 1.1;
      });
    },
  },

};
