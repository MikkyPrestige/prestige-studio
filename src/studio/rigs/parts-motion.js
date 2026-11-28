// Scene builders for the motion and geometry rigs. Each `build*` function
// creates the meshes for one rig on the shared ActionRig (`rig`) and stores the
// pieces its registry entry will drive. A part builds hidden; applyCue shows
// the one the cue asks for.
//
// MOTION_PARTS lists them in construction order, with the group each one owns.
// Keep that order: object creation order breaks render ties, so changing it can
// change pixels.

import * as THREE from "three";
import { createNodeGeometry, createMonolithGeometry } from "./shapes.js";

// --- 1..20 GEOMETRIC & MOTION RIGS ---
export function buildMonoliths(rig) {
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
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(bodyGeo),
      rig.wireMat,
    );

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

export function buildCartography(rig) {
  rig.cartographyGroup.visible = false;
  const grid = new THREE.GridHelper(
    10,
    14,
    rig.accentColor.getHex(),
    0x1d202e,
  );
  grid.position.y = -1.5;
  rig.cartographyGroup.add(grid);

  const points = [
    new THREE.Vector3(-2.2, -1.45, 1.8),
    new THREE.Vector3(-0.9, -1.45, 0.3),
    new THREE.Vector3(0.5, -1.45, -0.7),
    new THREE.Vector3(1.9, -1.45, -1.9),
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  rig.routeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 64, 0.035, 8, false),
    rig.glowMat,
  );
  rig.cartographyGroup.add(rig.routeMesh);
}

export function buildNodes(rig) {
  rig.nodesGroup.visible = false;
  rig.nodeItems = [];
  rig.currentNodeShape = "octahedron";

  const positions = [
    new THREE.Vector3(-1.25, 0.65, 0),
    new THREE.Vector3(0, 1.3, 0.35),
    new THREE.Vector3(1.25, 0.65, 0),
    new THREE.Vector3(-0.8, -0.75, 0.25),
    new THREE.Vector3(0.8, -0.75, 0.25),
  ];

  positions.forEach((pos) => {
    const geo = createNodeGeometry("octahedron", 0.48);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x161824,
      emissive: rig.accentColor.clone(),
      emissiveIntensity: 0.15,
      metalness: 0.85,
      roughness: 0.22,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    rig.nodesGroup.add(mesh);
    rig.nodeItems.push({ mesh, mat, basePos: pos.clone() });
  });
}

export function buildSignalArcs(rig) {
  rig.signalGroup.visible = false;
  rig.signalPulseMat = new THREE.MeshBasicMaterial({
    color: rig.accentColor.clone().multiplyScalar(3.0),
  });

  const arcPairs = [
    [new THREE.Vector3(-1.25, 0.65, 0), new THREE.Vector3(0, 1.3, 0.35)],
    [new THREE.Vector3(0, 1.3, 0.35), new THREE.Vector3(1.25, 0.65, 0)],
    [new THREE.Vector3(-1.25, 0.65, 0), new THREE.Vector3(-0.8, -0.75, 0.25)],
    [new THREE.Vector3(1.25, 0.65, 0), new THREE.Vector3(0.8, -0.75, 0.25)],
  ];

  rig.arcs = arcPairs.map(([start, end]) => {
    const mid = start
      .clone()
      .lerp(end, 0.5)
      .add(new THREE.Vector3(0, 0.8, 0.3));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
      rig.wireMat,
    );
    rig.signalGroup.add(line);

    const pulse = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 12),
      rig.signalPulseMat,
    );
    rig.signalGroup.add(pulse);
    return { curve, pulse };
  });
}

export function buildVaultLock(rig) {
  rig.vaultGroup.visible = false;
  const coreGeo = new THREE.IcosahedronGeometry(0.75, 1);
  rig.vaultCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.vaultCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), rig.wireMat),
  );
  rig.vaultGroup.add(rig.vaultCore);

  rig.vaultRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.035, 12, 72),
    rig.glowMat,
  );
  rig.vaultGroup.add(rig.vaultRingOuter);

  const ring2Geo = new THREE.TorusGeometry(1.05, 0.025, 12, 64);
  rig.vaultRingInner = new THREE.Mesh(ring2Geo, rig.obsidianMat);
  rig.vaultRingInner.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(ring2Geo), rig.wireMat),
  );
  rig.vaultGroup.add(rig.vaultRingInner);
}

export function buildPrismSplit(rig) {
  rig.prismGroup.visible = false;
  rig.prismPieces = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const geo = new THREE.BoxGeometry(0.55, 0.85, 0.35);
    const mesh = new THREE.Mesh(geo, rig.obsidianMat);
    mesh.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(geo), rig.wireMat),
    );
    rig.prismGroup.add(mesh);
    rig.prismPieces.push({ mesh, angle });
  }
}

export function buildChamberScan(rig) {
  rig.scanGroup.visible = false;
  const boxGeo = new THREE.BoxGeometry(2.3, 2.8, 1.4);
  rig.scanGroup.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), rig.wireMat),
  );

  rig.scanCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.85, 0),
    rig.obsidianMat,
  );
  rig.scanGroup.add(rig.scanCore);

  rig.scanPlaneMat = new THREE.MeshBasicMaterial({
    color: rig.accentColor.clone().multiplyScalar(2.2),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.35,
  });
  rig.scanPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.5),
    rig.scanPlaneMat,
  );
  rig.scanPlane.rotation.x = Math.PI / 2;
  rig.scanGroup.add(rig.scanPlane);
}

export function buildGravityConverge(rig) {
  rig.convergeGroup.visible = false;
  rig.shards = [];
  const shardCount = 14;
  for (let i = 0; i < shardCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / shardCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    ).normalize();

    const mesh = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.28, 0),
      i % 3 === 0 ? rig.glowMat : rig.obsidianMat,
    );
    rig.convergeGroup.add(mesh);
    rig.shards.push({ mesh, dir, phase: i * 0.4 });
  }
}

export function buildWaveformPulse(rig) {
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

export function buildHelixSpiral(rig) {
  rig.helixGroup.visible = false;
  rig.helixNodes = [];
  const total = 18;
  for (let i = 0; i < total; i++) {
    const strand = i % 2 === 0 ? 1 : -1;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      i % 4 === 0 ? rig.glowMat : rig.obsidianMat,
    );
    rig.helixGroup.add(mesh);
    rig.helixNodes.push({ mesh, i, strand });
  }
}

export function buildOrbitalAtom(rig) {
  rig.atomGroup.visible = false;
  rig.atomCoreMat = new THREE.MeshBasicMaterial({
    color: rig.accentColor.clone().multiplyScalar(2.6),
  });
  rig.atomCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 20, 20),
    rig.atomCoreMat,
  );
  rig.atomGroup.add(rig.atomCore);

  rig.atomOrbits = [];
  const tilts = [
    new THREE.Euler(0.6, 0.2, 0),
    new THREE.Euler(-0.6, 0.5, 0.4),
    new THREE.Euler(0.1, -0.7, -0.5),
  ];

  tilts.forEach((euler, idx) => {
    const orbitPivot = new THREE.Group();
    orbitPivot.rotation.copy(euler);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.02, 10, 64),
      rig.wireMat,
    );
    orbitPivot.add(ring);

    const electron = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 12),
      rig.glowMat,
    );
    electron.position.set(1.35, 0, 0);
    orbitPivot.add(electron);

    rig.atomGroup.add(orbitPivot);
    rig.atomOrbits.push({
      orbitPivot,
      speed: 1.8 + idx * 0.5,
      phase: idx * 1.4,
    });
  });
}

export function buildPortalTunnel(rig) {
  rig.tunnelGroup.visible = false;
  rig.tunnelFrames = [];
  for (let i = 0; i < 8; i++) {
    const geo = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(2.4, 2.4, 0.08),
    );
    const frame = new THREE.LineSegments(geo, rig.wireMat);
    rig.tunnelGroup.add(frame);
    rig.tunnelFrames.push({ frame, index: i });
  }
}

export function buildDataMatrix(rig) {
  rig.matrixGroup.visible = false;
  rig.matrixCells = [];
  rig.matrixCellMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f2e,
    emissive: rig.accentColor.clone(),
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.22,
  });

  const cellGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  const cellEdgesGeo = new THREE.EdgesGeometry(cellGeo);
  const step = 0.68;
  let idx = 0;

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const cellGroup = new THREE.Group();
        const mesh = new THREE.Mesh(cellGeo, rig.matrixCellMat);
        const edges = new THREE.LineSegments(cellEdgesGeo, rig.wireMat);
        cellGroup.add(mesh, edges);
        cellGroup.position.set(x * step, y * step, z * step);
        rig.matrixGroup.add(cellGroup);
        rig.matrixCells.push({ cellGroup, idx: idx++ });
      }
    }
  }
}

export function buildCrownHalo(rig) {
  rig.crownGroup.visible = false;
  const haloGeo = new THREE.TorusGeometry(1.45, 0.035, 14, 72);
  rig.crownHalo = new THREE.Mesh(haloGeo, rig.glowMat);
  rig.crownHalo.rotation.x = Math.PI / 2.3;
  rig.crownGroup.add(rig.crownHalo);

  rig.crownSpikes = [];
  const count = 8;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const spikeGeo = new THREE.ConeGeometry(0.22, 1.15, 4);
    const spike = new THREE.Mesh(spikeGeo, rig.obsidianMat);
    spike.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(spikeGeo), rig.wireMat),
    );
    spike.position.set(Math.cos(angle) * 1.15, 0.3, Math.sin(angle) * 1.15);
    spike.lookAt(0, 1.4, 0);
    rig.crownGroup.add(spike);
    rig.crownSpikes.push(spike);
  }
}

export function buildShatterScatter(rig) {
  rig.scatterGroup.visible = false;
  rig.scatterShards = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    ).normalize();

    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.25, 0),
      i % 4 === 0 ? rig.glowMat : rig.obsidianMat,
    );
    rig.scatterGroup.add(mesh);
    rig.scatterShards.push({ mesh, dir, rotSpeed: 0.8 + (i % 5) * 0.3 });
  }
}

export function buildRingsAscend(rig) {
  rig.ringsAscendGroup.visible = false;
  rig.ascendRings = [];
  for (let i = 0; i < 6; i++) {
    const radius = 0.65 + i * 0.22;
    const geo = new THREE.TorusGeometry(radius, 0.024, 12, 64);
    const ring = new THREE.Mesh(
      geo,
      i % 2 === 0 ? rig.glowMat : rig.wireMat,
    );
    ring.rotation.x = Math.PI / 2.2;
    rig.ringsAscendGroup.add(ring);
    rig.ascendRings.push({ ring, index: i });
  }
}

export function buildPendulumSwing(rig) {
  rig.pendulumGroup.visible = false;
  rig.pendulums = [];
  const offsets = [-1.1, 0, 1.1];
  offsets.forEach((x, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.8, 0);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 2.1, 8),
      rig.wireMat,
    );
    rod.position.y = -1.05;

    const bobGeo = new THREE.OctahedronGeometry(0.38, 0);
    const bob = new THREE.Mesh(
      bobGeo,
      idx === 1 ? rig.glowMat : rig.obsidianMat,
    );
    bob.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(bobGeo), rig.wireMat),
    );
    bob.position.y = -2.1;

    pivot.add(rod, bob);
    rig.pendulumGroup.add(pivot);
    rig.pendulums.push({ pivot, phase: idx * 0.8 });
  });
}

export function buildGridRipple(rig) {
  rig.rippleGroup.visible = false;
  rig.rippleColumns = [];
  const gridSize = 7;
  const spacing = 0.48;
  const offset = ((gridSize - 1) * spacing) / 2;

  for (let gx = 0; gx < gridSize; gx++) {
    for (let gz = 0; gz < gridSize; gz++) {
      const x = gx * spacing - offset;
      const z = gz * spacing - offset;
      const dist = Math.hypot(x, z);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.6, 0.22),
        rig.obsidianMat,
      );
      mesh.position.set(x, -0.5, z);
      rig.rippleGroup.add(mesh);
      rig.rippleColumns.push({ mesh, dist });
    }
  }
}

export function syncMonolithShape(rig, shape) {
  rig.monoliths.forEach((m) => {
    if (m.currentShape === shape) return;
    m.body.geometry.dispose();
    m.edges.geometry.dispose();
    const nextGeo = createMonolithGeometry(shape, m.cfg.w, m.cfg.h, m.cfg.d);
    m.body.geometry = nextGeo;
    m.edges.geometry = new THREE.EdgesGeometry(nextGeo);
    m.currentShape = shape;
  });
}

export function syncNodeShape(rig, shape) {
  if (rig.currentNodeShape === shape) return;
  rig.nodeItems.forEach((item) => {
    item.mesh.geometry.dispose();
    item.mesh.geometry = createNodeGeometry(shape, 0.48);
  });
  rig.currentNodeShape = shape;
}

export const MOTION_PARTS = [
  { name: "Monoliths", group: null, build: buildMonoliths },
  { name: "Cartography", group: "cartographyGroup", build: buildCartography },
  { name: "Nodes", group: "nodesGroup", build: buildNodes },
  { name: "SignalArcs", group: "signalGroup", build: buildSignalArcs },
  { name: "VaultLock", group: "vaultGroup", build: buildVaultLock },
  { name: "PrismSplit", group: "prismGroup", build: buildPrismSplit },
  { name: "ChamberScan", group: "scanGroup", build: buildChamberScan },
  { name: "GravityConverge", group: "convergeGroup", build: buildGravityConverge },
  { name: "WaveformPulse", group: "waveformGroup", build: buildWaveformPulse },
  { name: "HelixSpiral", group: "helixGroup", build: buildHelixSpiral },
  { name: "OrbitalAtom", group: "atomGroup", build: buildOrbitalAtom },
  { name: "PortalTunnel", group: "tunnelGroup", build: buildPortalTunnel },
  { name: "DataMatrix", group: "matrixGroup", build: buildDataMatrix },
  { name: "CrownHalo", group: "crownGroup", build: buildCrownHalo },
  { name: "ShatterScatter", group: "scatterGroup", build: buildShatterScatter },
  { name: "RingsAscend", group: "ringsAscendGroup", build: buildRingsAscend },
  { name: "PendulumSwing", group: "pendulumGroup", build: buildPendulumSwing },
  { name: "GridRipple", group: "rippleGroup", build: buildGridRipple },
];
