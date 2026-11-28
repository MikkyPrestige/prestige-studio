import * as THREE from "three";
import { cueProgress } from "./cues.js";

export function easeInOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

// Shapes accepted by params.shape. The first entry is the default; anything
// else falls back to it, which is why the cue-sheet validator checks against
// these lists instead of letting a typo silently render the default.
export const NODE_SHAPES = ["octahedron", "cube", "sphere", "icosahedron", "pyramid"];
export const MONOLITH_SHAPES = ["slab", "pillar", "hexagon", "blade"];
export const MONOLITH_MAX_COUNT = 5;

export function createNodeGeometry(shape = "octahedron", radius = 0.48) {
  switch (shape) {
    case "cube":
      return new THREE.BoxGeometry(radius * 1.45, radius * 1.45, radius * 1.45);
    case "sphere":
      return new THREE.SphereGeometry(radius * 0.95, 24, 24);
    case "icosahedron":
      return new THREE.IcosahedronGeometry(radius * 1.05, 0);
    case "pyramid":
      return new THREE.ConeGeometry(radius * 1.15, radius * 1.5, 4);
    case "octahedron":
    default:
      return new THREE.OctahedronGeometry(radius, 0);
  }
}

export function createMonolithGeometry(shape = "slab", w = 0.8, h = 3.2, d = 0.5) {
  switch (shape) {
    case "pillar":
      return new THREE.CylinderGeometry(w * 0.52, w * 0.58, h, 8);
    case "hexagon":
      return new THREE.CylinderGeometry(w * 0.65, w * 0.65, h, 6);
    case "blade":
      return new THREE.BoxGeometry(w * 0.35, h * 1.15, d * 1.25);
    case "slab":
    default:
      return new THREE.BoxGeometry(w, h, d);
  }
}

function createBadge(text, accentHex = "#FF2975", variant = "primary") {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 136;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    toneMapped: false,
  });

  const sprite = new THREE.Sprite(material);
  const scale = variant === "primary" ? 2.1 : 1.55;
  sprite.scale.set(scale, scale * (136 / 640), 1);

  const badge = {
    sprite,
    text: String(text || "").toUpperCase(),
    accentHex,
    variant,
    redraw(nextText = badge.text, nextAccent = badge.accentHex) {
      badge.text = String(nextText || "").toUpperCase();
      badge.accentHex = nextAccent;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const pad = 14;
      const w = canvas.width - pad * 2;
      const h = canvas.height - pad * 2;
      const r = 20;

      ctx.beginPath();
      ctx.roundRect(pad, pad, w, h, r);
      ctx.fillStyle = "#090A0F";
      ctx.fill();

      ctx.lineWidth = badge.variant === "primary" ? 3.5 : 2.5;
      ctx.strokeStyle = badge.variant === "muted" ? "#4b5563" : badge.accentHex;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(46, canvas.height / 2, 8, 0, Math.PI * 2);
      ctx.fillStyle = badge.variant === "muted" ? "#6b7280" : badge.accentHex;
      ctx.fill();

      ctx.font =
        badge.variant === "primary"
          ? "700 34px Inter, system-ui, -apple-system, sans-serif"
          : "600 29px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillStyle = badge.variant === "muted" ? "#9CA3AF" : "#E6E2D8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge.text, canvas.width / 2 + 10, canvas.height / 2 + 1);

      texture.needsUpdate = true;
    },
  };

  badge.redraw();
  return badge;
}

export class ActionRig {
  constructor(scene, accentColor) {
    this.scene = scene;
    this.accentColor = accentColor;
    this.accentHex = `#${accentColor.getHexString()}`;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x161822,
      metalness: 0.85,
      roughness: 0.24,
    });

    this.glowMat = new THREE.MeshBasicMaterial({
      color: this.accentColor.clone().multiplyScalar(2.4),
    });

    this.wireMat = new THREE.LineBasicMaterial({
      color: this.accentColor.clone().multiplyScalar(1.8),
      transparent: true,
      opacity: 0.85,
    });

    this.mutedWireMat = new THREE.LineBasicMaterial({
      color: 0x6b7280,
      transparent: true,
      opacity: 0.65,
    });

    this.badges = [];

    // 1..20 Motion & Geometry groups
    this.monoliths = [];
    this.cartographyGroup = new THREE.Group();
    this.nodesGroup = new THREE.Group();
    this.signalGroup = new THREE.Group();
    this.vaultGroup = new THREE.Group();
    this.prismGroup = new THREE.Group();
    this.scanGroup = new THREE.Group();
    this.convergeGroup = new THREE.Group();
    this.waveformGroup = new THREE.Group();
    this.helixGroup = new THREE.Group();
    this.atomGroup = new THREE.Group();
    this.tunnelGroup = new THREE.Group();
    this.matrixGroup = new THREE.Group();
    this.crownGroup = new THREE.Group();
    this.scatterGroup = new THREE.Group();
    this.ringsAscendGroup = new THREE.Group();
    this.pendulumGroup = new THREE.Group();
    this.rippleGroup = new THREE.Group();

    // 21..31 LUKSO & Universal Profile Concept groups
    this.luksoGroup = new THREE.Group();
    this.upHubGroup = new THREE.Group();
    this.keyManagerGroup = new THREE.Group();
    this.permMatrixGroup = new THREE.Group();
    this.lsp9Group = new THREE.Group();
    this.multicallGroup = new THREE.Group();
    this.relayerGroup = new THREE.Group();
    this.assetFlowGroup = new THREE.Group();
    this.socialGraphGroup = new THREE.Group();
    this.seedCompareGroup = new THREE.Group();
    this.registryGroup = new THREE.Group();

    this._buildMonoliths();
    this._buildCartography();
    this._buildNodes();
    this._buildSignalArcs();
    this._buildVaultLock();
    this._buildPrismSplit();
    this._buildChamberScan();
    this._buildGravityConverge();
    this._buildWaveformPulse();
    this._buildHelixSpiral();
    this._buildOrbitalAtom();
    this._buildPortalTunnel();
    this._buildDataMatrix();
    this._buildCrownHalo();
    this._buildShatterScatter();
    this._buildRingsAscend();
    this._buildPendulumSwing();
    this._buildGridRipple();

    this._buildLuksoNetwork();
    this._buildUpProfileHub();
    this._buildKeyManagerGate();
    this._buildPermissionMatrix();
    this._buildLsp9VaultSplit();
    this._buildMulticallBatch();
    this._buildRelayGasless();
    this._buildAssetReceiveFlow();
    this._buildSocialGraphLink();
    this._buildSeedVsUpCompare();
    this._buildOnchainRegistry();

    this.root.add(
      this.cartographyGroup,
      this.nodesGroup,
      this.signalGroup,
      this.vaultGroup,
      this.prismGroup,
      this.scanGroup,
      this.convergeGroup,
      this.waveformGroup,
      this.helixGroup,
      this.atomGroup,
      this.tunnelGroup,
      this.matrixGroup,
      this.crownGroup,
      this.scatterGroup,
      this.ringsAscendGroup,
      this.pendulumGroup,
      this.rippleGroup,
      this.luksoGroup,
      this.upHubGroup,
      this.keyManagerGroup,
      this.permMatrixGroup,
      this.lsp9Group,
      this.multicallGroup,
      this.relayerGroup,
      this.assetFlowGroup,
      this.socialGraphGroup,
      this.seedCompareGroup,
      this.registryGroup,
    );
  }

  _registerBadge(text, variant = "primary") {
    const b = createBadge(text, this.accentHex, variant);
    this.badges.push(b);
    return b;
  }

  setAccentColor(color) {
    this.accentColor.copy(color);
    this.accentHex = `#${color.getHexString()}`;
    this.glowMat.color.copy(this.accentColor).multiplyScalar(2.4);
    this.wireMat.color.copy(this.accentColor).multiplyScalar(1.8);
    if (this.signalPulseMat)
      this.signalPulseMat.color.copy(this.accentColor).multiplyScalar(3.0);
    if (this.scanPlaneMat)
      this.scanPlaneMat.color.copy(this.accentColor).multiplyScalar(2.2);
    if (this.atomCoreMat)
      this.atomCoreMat.color.copy(this.accentColor).multiplyScalar(2.6);
    if (this.matrixCellMat) this.matrixCellMat.emissive.copy(this.accentColor);
    if (this.permActiveMat) this.permActiveMat.emissive.copy(this.accentColor);

    this.badges.forEach((b) => b.redraw(b.text, this.accentHex));
  }

  // --- 1..20 GEOMETRIC & MOTION RIGS ---

  _buildMonoliths() {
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
      const body = new THREE.Mesh(bodyGeo, this.obsidianMat);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(bodyGeo),
        this.wireMat,
      );

      const topEdge = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.02, 0.04, cfg.d + 0.02),
        this.glowMat,
      );
      topEdge.position.y = cfg.h / 2;

      group.add(body, edges, topEdge);
      group.position.set(cfg.x, -7, cfg.z);
      group.visible = false;

      this.root.add(group);
      this.monoliths.push({
        group,
        body,
        edges,
        cfg,
        currentShape: "slab",
        targetY: idx % 2 === 0 ? 0.15 : -0.2,
      });
    });
  }

  _syncMonolithShape(shape) {
    this.monoliths.forEach((m) => {
      if (m.currentShape === shape) return;
      m.body.geometry.dispose();
      m.edges.geometry.dispose();
      const nextGeo = createMonolithGeometry(shape, m.cfg.w, m.cfg.h, m.cfg.d);
      m.body.geometry = nextGeo;
      m.edges.geometry = new THREE.EdgesGeometry(nextGeo);
      m.currentShape = shape;
    });
  }

  _buildCartography() {
    this.cartographyGroup.visible = false;
    const grid = new THREE.GridHelper(
      10,
      14,
      this.accentColor.getHex(),
      0x1d202e,
    );
    grid.position.y = -1.5;
    this.cartographyGroup.add(grid);

    const points = [
      new THREE.Vector3(-2.2, -1.45, 1.8),
      new THREE.Vector3(-0.9, -1.45, 0.3),
      new THREE.Vector3(0.5, -1.45, -0.7),
      new THREE.Vector3(1.9, -1.45, -1.9),
    ];
    const curve = new THREE.CatmullRomCurve3(points);
    this.routeMesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 0.035, 8, false),
      this.glowMat,
    );
    this.cartographyGroup.add(this.routeMesh);
  }

  _buildNodes() {
    this.nodesGroup.visible = false;
    this.nodeItems = [];
    this.currentNodeShape = "octahedron";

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
        emissive: this.accentColor.clone(),
        emissiveIntensity: 0.15,
        metalness: 0.85,
        roughness: 0.22,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      this.nodesGroup.add(mesh);
      this.nodeItems.push({ mesh, mat, basePos: pos.clone() });
    });
  }

  _syncNodeShape(shape) {
    if (this.currentNodeShape === shape) return;
    this.nodeItems.forEach((item) => {
      item.mesh.geometry.dispose();
      item.mesh.geometry = createNodeGeometry(shape, 0.48);
    });
    this.currentNodeShape = shape;
  }

  _buildSignalArcs() {
    this.signalGroup.visible = false;
    this.signalPulseMat = new THREE.MeshBasicMaterial({
      color: this.accentColor.clone().multiplyScalar(3.0),
    });

    const arcPairs = [
      [new THREE.Vector3(-1.25, 0.65, 0), new THREE.Vector3(0, 1.3, 0.35)],
      [new THREE.Vector3(0, 1.3, 0.35), new THREE.Vector3(1.25, 0.65, 0)],
      [new THREE.Vector3(-1.25, 0.65, 0), new THREE.Vector3(-0.8, -0.75, 0.25)],
      [new THREE.Vector3(1.25, 0.65, 0), new THREE.Vector3(0.8, -0.75, 0.25)],
    ];

    this.arcs = arcPairs.map(([start, end]) => {
      const mid = start
        .clone()
        .lerp(end, 0.5)
        .add(new THREE.Vector3(0, 0.8, 0.3));
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
        this.wireMat,
      );
      this.signalGroup.add(line);

      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 12, 12),
        this.signalPulseMat,
      );
      this.signalGroup.add(pulse);
      return { curve, pulse };
    });
  }

  _buildVaultLock() {
    this.vaultGroup.visible = false;
    const coreGeo = new THREE.IcosahedronGeometry(0.75, 1);
    this.vaultCore = new THREE.Mesh(coreGeo, this.obsidianMat);
    this.vaultCore.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), this.wireMat),
    );
    this.vaultGroup.add(this.vaultCore);

    this.vaultRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.035, 12, 72),
      this.glowMat,
    );
    this.vaultGroup.add(this.vaultRingOuter);

    const ring2Geo = new THREE.TorusGeometry(1.05, 0.025, 12, 64);
    this.vaultRingInner = new THREE.Mesh(ring2Geo, this.obsidianMat);
    this.vaultRingInner.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(ring2Geo), this.wireMat),
    );
    this.vaultGroup.add(this.vaultRingInner);
  }

  _buildPrismSplit() {
    this.prismGroup.visible = false;
    this.prismPieces = [];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const geo = new THREE.BoxGeometry(0.55, 0.85, 0.35);
      const mesh = new THREE.Mesh(geo, this.obsidianMat);
      mesh.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.wireMat),
      );
      this.prismGroup.add(mesh);
      this.prismPieces.push({ mesh, angle });
    }
  }

  _buildChamberScan() {
    this.scanGroup.visible = false;
    const boxGeo = new THREE.BoxGeometry(2.3, 2.8, 1.4);
    this.scanGroup.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), this.wireMat),
    );

    this.scanCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      this.obsidianMat,
    );
    this.scanGroup.add(this.scanCore);

    this.scanPlaneMat = new THREE.MeshBasicMaterial({
      color: this.accentColor.clone().multiplyScalar(2.2),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
    });
    this.scanPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.5),
      this.scanPlaneMat,
    );
    this.scanPlane.rotation.x = Math.PI / 2;
    this.scanGroup.add(this.scanPlane);
  }

  _buildGravityConverge() {
    this.convergeGroup.visible = false;
    this.shards = [];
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
        i % 3 === 0 ? this.glowMat : this.obsidianMat,
      );
      this.convergeGroup.add(mesh);
      this.shards.push({ mesh, dir, phase: i * 0.4 });
    }
  }

  _buildWaveformPulse() {
    this.waveformGroup.visible = false;
    this.waveBars = [];
    const count = 13;
    const spacing = 0.26;
    const startX = -((count - 1) * spacing) / 2;

    for (let i = 0; i < count; i++) {
      const barGroup = new THREE.Group();
      const barGeo = new THREE.BoxGeometry(0.16, 1.6, 0.24);
      const bar = new THREE.Mesh(barGeo, this.obsidianMat);
      bar.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(barGeo), this.wireMat),
      );

      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.08, 0.26),
        this.glowMat,
      );
      tip.position.y = 0.84;

      barGroup.add(bar, tip);
      barGroup.position.x = startX + i * spacing;
      this.waveformGroup.add(barGroup);
      this.waveBars.push({ barGroup, tip, index: i });
    }
  }

  _buildHelixSpiral() {
    this.helixGroup.visible = false;
    this.helixNodes = [];
    const total = 18;
    for (let i = 0; i < total; i++) {
      const strand = i % 2 === 0 ? 1 : -1;
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        i % 4 === 0 ? this.glowMat : this.obsidianMat,
      );
      this.helixGroup.add(mesh);
      this.helixNodes.push({ mesh, i, strand });
    }
  }

  _buildOrbitalAtom() {
    this.atomGroup.visible = false;
    this.atomCoreMat = new THREE.MeshBasicMaterial({
      color: this.accentColor.clone().multiplyScalar(2.6),
    });
    this.atomCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 20, 20),
      this.atomCoreMat,
    );
    this.atomGroup.add(this.atomCore);

    this.atomOrbits = [];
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
        this.wireMat,
      );
      orbitPivot.add(ring);

      const electron = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 12, 12),
        this.glowMat,
      );
      electron.position.set(1.35, 0, 0);
      orbitPivot.add(electron);

      this.atomGroup.add(orbitPivot);
      this.atomOrbits.push({
        orbitPivot,
        speed: 1.8 + idx * 0.5,
        phase: idx * 1.4,
      });
    });
  }

  _buildPortalTunnel() {
    this.tunnelGroup.visible = false;
    this.tunnelFrames = [];
    for (let i = 0; i < 8; i++) {
      const geo = new THREE.EdgesGeometry(
        new THREE.BoxGeometry(2.4, 2.4, 0.08),
      );
      const frame = new THREE.LineSegments(geo, this.wireMat);
      this.tunnelGroup.add(frame);
      this.tunnelFrames.push({ frame, index: i });
    }
  }

  _buildDataMatrix() {
    this.matrixGroup.visible = false;
    this.matrixCells = [];
    this.matrixCellMat = new THREE.MeshStandardMaterial({
      color: 0x1c1f2e,
      emissive: this.accentColor.clone(),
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
          const mesh = new THREE.Mesh(cellGeo, this.matrixCellMat);
          const edges = new THREE.LineSegments(cellEdgesGeo, this.wireMat);
          cellGroup.add(mesh, edges);
          cellGroup.position.set(x * step, y * step, z * step);
          this.matrixGroup.add(cellGroup);
          this.matrixCells.push({ cellGroup, idx: idx++ });
        }
      }
    }
  }

  _buildCrownHalo() {
    this.crownGroup.visible = false;
    const haloGeo = new THREE.TorusGeometry(1.45, 0.035, 14, 72);
    this.crownHalo = new THREE.Mesh(haloGeo, this.glowMat);
    this.crownHalo.rotation.x = Math.PI / 2.3;
    this.crownGroup.add(this.crownHalo);

    this.crownSpikes = [];
    const count = 8;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const spikeGeo = new THREE.ConeGeometry(0.22, 1.15, 4);
      const spike = new THREE.Mesh(spikeGeo, this.obsidianMat);
      spike.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(spikeGeo), this.wireMat),
      );
      spike.position.set(Math.cos(angle) * 1.15, 0.3, Math.sin(angle) * 1.15);
      spike.lookAt(0, 1.4, 0);
      this.crownGroup.add(spike);
      this.crownSpikes.push(spike);
    }
  }

  _buildShatterScatter() {
    this.scatterGroup.visible = false;
    this.scatterShards = [];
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
        i % 4 === 0 ? this.glowMat : this.obsidianMat,
      );
      this.scatterGroup.add(mesh);
      this.scatterShards.push({ mesh, dir, rotSpeed: 0.8 + (i % 5) * 0.3 });
    }
  }

  _buildRingsAscend() {
    this.ringsAscendGroup.visible = false;
    this.ascendRings = [];
    for (let i = 0; i < 6; i++) {
      const radius = 0.65 + i * 0.22;
      const geo = new THREE.TorusGeometry(radius, 0.024, 12, 64);
      const ring = new THREE.Mesh(
        geo,
        i % 2 === 0 ? this.glowMat : this.wireMat,
      );
      ring.rotation.x = Math.PI / 2.2;
      this.ringsAscendGroup.add(ring);
      this.ascendRings.push({ ring, index: i });
    }
  }

  _buildPendulumSwing() {
    this.pendulumGroup.visible = false;
    this.pendulums = [];
    const offsets = [-1.1, 0, 1.1];
    offsets.forEach((x, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.8, 0);

      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 2.1, 8),
        this.wireMat,
      );
      rod.position.y = -1.05;

      const bobGeo = new THREE.OctahedronGeometry(0.38, 0);
      const bob = new THREE.Mesh(
        bobGeo,
        idx === 1 ? this.glowMat : this.obsidianMat,
      );
      bob.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(bobGeo), this.wireMat),
      );
      bob.position.y = -2.1;

      pivot.add(rod, bob);
      this.pendulumGroup.add(pivot);
      this.pendulums.push({ pivot, phase: idx * 0.8 });
    });
  }

  _buildGridRipple() {
    this.rippleGroup.visible = false;
    this.rippleColumns = [];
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
          this.obsidianMat,
        );
        mesh.position.set(x, -0.5, z);
        this.rippleGroup.add(mesh);
        this.rippleColumns.push({ mesh, dist });
      }
    }
  }

  // --- 21..31 LUKSO & UNIVERSAL PROFILE CONCEPT RIGS ---

  _buildLuksoNetwork() {
    this.luksoGroup.visible = false;

    const coreGeo = new THREE.IcosahedronGeometry(0.75, 0);
    this.luksoCore = new THREE.Mesh(coreGeo, this.obsidianMat);
    this.luksoCore.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), this.wireMat),
    );
    this.luksoGroup.add(this.luksoCore);

    this.luksoRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.028, 12, 72),
      this.glowMat,
    );
    this.luksoRing.rotation.x = Math.PI / 3;
    this.luksoGroup.add(this.luksoRing);

    this.luksoMainBadge = this._registerBadge("LUKSO NETWORK", "primary");
    this.luksoMainBadge.sprite.position.set(0, 1.35, 0.4);
    this.luksoGroup.add(this.luksoMainBadge.sprite);

    const pillSpecs = [
      { text: "LYX NATIVE", pos: new THREE.Vector3(-1.35, -0.95, 0.3) },
      { text: "LSP STANDARDS", pos: new THREE.Vector3(1.35, -0.95, 0.3) },
      { text: "CREATIVE ECONOMY", pos: new THREE.Vector3(0, -1.75, 0.3) },
    ];
    this.luksoSatellites = pillSpecs.map((spec) => {
      const node = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        this.glowMat,
      );
      node.position.copy(spec.pos).add(new THREE.Vector3(0, 0.42, 0));
      const badge = this._registerBadge(spec.text, "secondary");
      badge.sprite.position.copy(spec.pos);
      this.luksoGroup.add(node, badge.sprite);
      return { node, badge };
    });

    this.luksoBadges = [
      { badge: this.luksoMainBadge, defaultText: "LUKSO NETWORK" },
      ...this.luksoSatellites.map((s) => ({
        badge: s.badge,
        defaultText: s.badge.text,
      })),
    ];
  }

  _buildUpProfileHub() {
    this.upHubGroup.visible = false;

    const hubGeo = new THREE.OctahedronGeometry(0.72, 0);
    this.upHubCore = new THREE.Mesh(hubGeo, this.obsidianMat);
    this.upHubCore.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(hubGeo), this.wireMat),
    );
    this.upHubGroup.add(this.upHubCore);

    this.upHubHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.026, 12, 64),
      this.glowMat,
    );
    this.upHubGroup.add(this.upHubHalo);

    this.upMainBadge = this._registerBadge("UNIVERSAL PROFILE", "primary");
    this.upMainBadge.sprite.position.set(0, 1.45, 0.4);
    this.upHubGroup.add(this.upMainBadge.sprite);

    const orbitLabels = ["LSP3 METADATA", "LSP7 / LSP8 ASSETS", "SOCIAL GRAPH"];
    this.upOrbitNodes = orbitLabels.map((lbl, idx) => {
      const node = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.32, 0.32),
        this.obsidianMat,
      );
      node.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(node.geometry),
          this.wireMat,
        ),
      );
      const badge = this._registerBadge(lbl, "secondary");
      this.upHubGroup.add(node, badge.sprite);
      return { node, badge, angle: (idx / 3) * Math.PI * 2 };
    });

    this.upHubBadges = [
      { badge: this.upMainBadge, defaultText: "UNIVERSAL PROFILE" },
      ...this.upOrbitNodes.map((n) => ({
        badge: n.badge,
        defaultText: n.badge.text,
      })),
    ];
  }

  _buildKeyManagerGate() {
    this.keyManagerGroup.visible = false;

    const ctrlGeo = new THREE.OctahedronGeometry(0.38, 0);
    this.kmController = new THREE.Mesh(ctrlGeo, this.obsidianMat);
    this.kmController.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(ctrlGeo), this.wireMat),
    );
    this.kmController.position.set(0, 1.55, 0);
    this.keyManagerGroup.add(this.kmController);

    const ctrlBadge = this._registerBadge("CONTROLLER KEY", "secondary");
    ctrlBadge.sprite.position.set(0, 2.15, 0.3);
    this.keyManagerGroup.add(ctrlBadge.sprite);

    const gateGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.14, 6);
    this.kmShield = new THREE.Mesh(gateGeo, this.obsidianMat);
    this.kmShield.rotation.x = Math.PI / 2;
    this.kmShield.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(gateGeo), this.wireMat),
    );
    this.keyManagerGroup.add(this.kmShield);

    const kmBadge = this._registerBadge("LSP6 KEY MANAGER", "primary");
    kmBadge.sprite.position.set(0, 0.0, 0.65);
    this.keyManagerGroup.add(kmBadge.sprite);

    const upGeo = new THREE.IcosahedronGeometry(0.45, 0);
    this.kmTarget = new THREE.Mesh(upGeo, this.obsidianMat);
    this.kmTarget.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(upGeo), this.wireMat),
    );
    this.kmTarget.position.set(0, -1.55, 0);
    this.keyManagerGroup.add(this.kmTarget);

    const upBadge = this._registerBadge("UNIVERSAL PROFILE", "secondary");
    upBadge.sprite.position.set(0, -2.18, 0.3);
    this.keyManagerGroup.add(upBadge.sprite);

    this.kmPulse = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      this.glowMat,
    );
    this.keyManagerGroup.add(this.kmPulse);

    this.keyManagerBadges = [
      { badge: kmBadge, defaultText: "LSP6 KEY MANAGER" },
      { badge: ctrlBadge, defaultText: "CONTROLLER KEY" },
      { badge: upBadge, defaultText: "UNIVERSAL PROFILE" },
    ];
  }

  _buildPermissionMatrix() {
    this.permMatrixGroup.visible = false;
    this.permActiveMat = new THREE.MeshStandardMaterial({
      color: 0x1a1d2b,
      emissive: this.accentColor.clone(),
      emissiveIntensity: 1.5,
      metalness: 0.8,
      roughness: 0.25,
    });

    const header = this._registerBadge("LSP6 PERMISSIONS", "primary");
    header.sprite.position.set(0, 1.85, 0.3);
    this.permMatrixGroup.add(header.sprite);

    const rows = [
      { label: "SIGN MESSAGES", allowed: true, y: 0.9 },
      { label: "SET DATA KEYS", allowed: true, y: 0.15 },
      { label: "CALL CONTRACTS", allowed: true, y: -0.6 },
      { label: "TRANSFER VALUE", allowed: false, y: -1.35 },
    ];

    this.permRows = rows.map((row) => {
      const boxGeo = new THREE.BoxGeometry(0.36, 0.36, 0.25);
      const indicator = new THREE.Mesh(
        boxGeo,
        row.allowed ? this.permActiveMat : this.obsidianMat,
      );
      indicator.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(boxGeo),
          row.allowed ? this.wireMat : this.mutedWireMat,
        ),
      );
      indicator.position.set(-1.35, row.y, 0);

      const badge = this._registerBadge(
        `${row.label}: ${row.allowed ? "ON" : "LOCKED"}`,
        row.allowed ? "secondary" : "muted",
      );
      badge.sprite.position.set(0.28, row.y, 0.2);

      this.permMatrixGroup.add(indicator, badge.sprite);
      return { indicator, allowed: row.allowed, badge, baseLabel: row.label };
    });

    this.permMatrixBadges = [
      { badge: header, defaultText: "LSP6 PERMISSIONS" },
      ...this.permRows.map((r) => ({
        badge: r.badge,
        defaultText: r.badge.text,
        suffix: r.allowed ? ": ON" : ": LOCKED",
      })),
    ];
  }

  _buildLsp9VaultSplit() {
    this.lsp9Group.visible = false;

    const mainGeo = new THREE.IcosahedronGeometry(0.58, 0);
    this.lsp9Main = new THREE.Mesh(mainGeo, this.obsidianMat);
    this.lsp9Main.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(mainGeo), this.wireMat),
    );
    this.lsp9Main.position.set(-1.15, 0.35, 0);
    this.lsp9Group.add(this.lsp9Main);

    const mainBadge = this._registerBadge("MAIN IDENTITY", "primary");
    mainBadge.sprite.position.set(-1.15, -0.55, 0.3);
    this.lsp9Group.add(mainBadge.sprite);

    this.lsp9Divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 2.5, 0.4),
      this.glowMat,
    );
    this.lsp9Group.add(this.lsp9Divider);

    const vaultCageGeo = new THREE.BoxGeometry(1.35, 1.35, 1.1);
    this.lsp9VaultCage = new THREE.LineSegments(
      new THREE.EdgesGeometry(vaultCageGeo),
      this.wireMat,
    );
    this.lsp9VaultCage.position.set(1.15, 0.35, 0);

    const vaultCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      this.obsidianMat,
    );
    vaultCore.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(vaultCore.geometry),
        this.wireMat,
      ),
    );
    this.lsp9VaultCage.add(vaultCore);
    this.lsp9Group.add(this.lsp9VaultCage);

    const vaultBadge = this._registerBadge("LSP9 VAULT", "primary");
    vaultBadge.sprite.position.set(1.15, -0.55, 0.3);
    this.lsp9Group.add(vaultBadge.sprite);

    this.lsp9Badges = [
      { badge: mainBadge, defaultText: "MAIN IDENTITY" },
      { badge: vaultBadge, defaultText: "LSP9 VAULT" },
    ];
  }

  _buildMulticallBatch() {
    this.multicallGroup.visible = false;

    const steps = ["1. APPROVE", "2. SWAP", "3. STAKE"];
    this.mcInputs = steps.map((lbl, idx) => {
      const y = 1.4 - idx * 0.85;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.38, 0.38),
        this.obsidianMat,
      );
      box.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(box.geometry),
          this.wireMat,
        ),
      );
      box.position.set(-1.15, y, 0);

      const badge = this._registerBadge(lbl, "secondary");
      badge.sprite.position.set(-1.15, y - 0.36, 0.25);
      this.multicallGroup.add(box, badge.sprite);
      return { box, startY: y, badge, defaultText: lbl };
    });

    const targetGeo = new THREE.OctahedronGeometry(0.65, 0);
    this.mcTarget = new THREE.Mesh(targetGeo, this.obsidianMat);
    this.mcTarget.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(targetGeo), this.wireMat),
    );
    this.mcTarget.position.set(1.1, 0.55, 0);
    this.multicallGroup.add(this.mcTarget);

    const batchBadge = this._registerBadge("1-CLICK MULTICALL", "primary");
    batchBadge.sprite.position.set(0.35, -1.45, 0.4);
    this.multicallGroup.add(batchBadge.sprite);

    this.multicallBadges = [
      { badge: batchBadge, defaultText: "1-CLICK MULTICALL" },
      ...this.mcInputs.map((m) => ({
        badge: m.badge,
        defaultText: m.defaultText,
      })),
    ];
  }

  _buildRelayGasless() {
    this.relayerGroup.visible = false;

    const userNode = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 16),
      this.obsidianMat,
    );
    userNode.position.set(0, 1.5, 0);
    const userBadge = this._registerBadge("USER (0 LYX GAS)", "secondary");
    userBadge.sprite.position.set(0, 2.08, 0.3);

    const relayNode = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52, 0),
      this.obsidianMat,
    );
    relayNode.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(relayNode.geometry),
        this.wireMat,
      ),
    );
    relayNode.position.set(0, 0, 0);
    const relayBadge = this._registerBadge("RELAYER SERVICE", "primary");
    relayBadge.sprite.position.set(0, -0.68, 0.35);

    const chainNode = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.65),
      this.obsidianMat,
    );
    chainNode.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(chainNode.geometry),
        this.wireMat,
      ),
    );
    chainNode.position.set(0, -1.65, 0);
    const chainBadge = this._registerBadge("EXECUTED ON LUKSO", "secondary");
    chainBadge.sprite.position.set(0, -2.25, 0.3);

    this.relayPulse = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      this.glowMat,
    );
    this.relayerGroup.add(
      userNode,
      userBadge.sprite,
      relayNode,
      relayBadge.sprite,
      chainNode,
      chainBadge.sprite,
      this.relayPulse,
    );

    this.relayerBadges = [
      { badge: relayBadge, defaultText: "RELAYER SERVICE" },
      { badge: userBadge, defaultText: "USER (0 LYX GAS)" },
      { badge: chainBadge, defaultText: "EXECUTED ON LUKSO" },
    ];
  }

  _buildAssetReceiveFlow() {
    this.assetFlowGroup.visible = false;

    const tokenGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.1, 24);
    this.flowToken = new THREE.Mesh(tokenGeo, this.glowMat);
    this.flowToken.rotation.x = Math.PI / 2;
    this.flowToken.position.set(-1.35, 0.75, 0);

    this.flowTokenBadge = this._registerBadge("LSP7 / LSP8 ASSET", "secondary");
    this.flowTokenBadge.sprite.position.set(-1.1, 1.45, 0.3);

    const receiverGeo = new THREE.IcosahedronGeometry(0.68, 0);
    this.flowReceiver = new THREE.Mesh(receiverGeo, this.obsidianMat);
    this.flowReceiver.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(receiverGeo),
        this.wireMat,
      ),
    );
    this.flowReceiver.position.set(1.1, -0.35, 0);

    const hookBadge = this._registerBadge("LSP1 UNIVERSAL RECEIVER", "primary");
    hookBadge.sprite.position.set(0.2, -1.5, 0.4);

    this.assetFlowGroup.add(
      this.flowToken,
      this.flowTokenBadge.sprite,
      this.flowReceiver,
      hookBadge.sprite,
    );

    this.assetFlowBadges = [
      { badge: hookBadge, defaultText: "LSP1 UNIVERSAL RECEIVER" },
      { badge: this.flowTokenBadge, defaultText: "LSP7 / LSP8 ASSET" },
    ];
  }

  _buildSocialGraphLink() {
    this.socialGraphGroup.visible = false;
    this.socialNodes = [];
    const pts = [
      new THREE.Vector3(0, 1.35, 0),
      new THREE.Vector3(-1.25, 0.1, 0),
      new THREE.Vector3(1.25, 0.1, 0),
      new THREE.Vector3(-0.85, -1.25, 0),
      new THREE.Vector3(0.85, -1.25, 0),
    ];

    pts.forEach((p) => {
      const geo = new THREE.OctahedronGeometry(0.34, 0);
      const mesh = new THREE.Mesh(geo, this.obsidianMat);
      mesh.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.wireMat),
      );
      mesh.position.copy(p);
      this.socialGraphGroup.add(mesh);
      this.socialNodes.push(mesh);
    });

    const pairs = [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 4],
      [3, 4],
    ];
    pairs.forEach(([a, b]) => {
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        pts[a],
        pts[b],
      ]);
      this.socialGraphGroup.add(new THREE.Line(lineGeo, this.wireMat));
    });

    const graphBadge = this._registerBadge("LSP26 SOCIAL GRAPH", "primary");
    graphBadge.sprite.position.set(0, -1.95, 0.4);
    this.socialGraphGroup.add(graphBadge.sprite);

    this.socialGraphBadges = [
      { badge: graphBadge, defaultText: "LSP26 SOCIAL GRAPH" },
    ];
  }

  _buildSeedVsUpCompare() {
    this.seedCompareGroup.visible = false;

    this.eoaBoxes = [];
    for (let i = 0; i < 3; i++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.34, 0.34),
        this.obsidianMat,
      );
      box.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(box.geometry),
          this.mutedWireMat,
        ),
      );
      box.position.set(-1.15, 0.9 - i * 0.7, 0);
      this.seedCompareGroup.add(box);
      this.eoaBoxes.push(box);
    }
    const leftBadge = this._registerBadge("FRAGMENTED EOAS", "muted");
    leftBadge.sprite.position.set(-1.15, -1.25, 0.3);
    this.seedCompareGroup.add(leftBadge.sprite);

    const smartGeo = new THREE.IcosahedronGeometry(0.68, 0);
    this.smartCore = new THREE.Mesh(smartGeo, this.obsidianMat);
    this.smartCore.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(smartGeo), this.wireMat),
    );
    this.smartCore.position.set(1.15, 0.25, 0);
    this.seedCompareGroup.add(this.smartCore);

    const rightBadge = this._registerBadge("SMART ACCOUNT", "primary");
    rightBadge.sprite.position.set(1.15, -1.25, 0.3);
    this.seedCompareGroup.add(rightBadge.sprite);

    this.seedCompareBadges = [
      { badge: rightBadge, defaultText: "SMART ACCOUNT" },
      { badge: leftBadge, defaultText: "FRAGMENTED EOAS" },
    ];
  }

  _buildOnchainRegistry() {
    this.registryGroup.visible = false;
    this.regSlabs = [];
    const keys = [
      "LSP3: PROFILE DATA",
      "LSP4: TOKEN METADATA",
      "LSP12: ISSUED ASSETS",
      "ERC725Y: STORAGE",
    ];

    keys.forEach((keyLabel, idx) => {
      const y = 1.2 - idx * 0.78;
      const slabGeo = new THREE.BoxGeometry(2.35, 0.42, 0.35);
      const slab = new THREE.Mesh(slabGeo, this.obsidianMat);
      slab.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo), this.wireMat),
      );
      slab.position.set(0, y, 0);

      const badge = this._registerBadge(
        keyLabel,
        idx === 0 ? "primary" : "secondary",
      );
      badge.sprite.position.set(0, y, 0.3);

      this.registryGroup.add(slab, badge.sprite);
      this.regSlabs.push({
        slab,
        badge: badge.sprite,
        badgeRef: badge,
        defaultText: keyLabel,
        targetY: y,
      });
    });

    this.registryBadges = this.regSlabs.map((r) => ({
      badge: r.badgeRef,
      defaultText: r.defaultText,
    }));
  }

  _applyBadgeOverrides(badges, params = {}) {
    if (!Array.isArray(badges)) return;

    if (
      typeof params.label === "string" &&
      params.label.trim() !== "" &&
      badges[0]
    ) {
      const nextMain = params.label.trim().toUpperCase();
      if (badges[0].badge.text !== nextMain) {
        badges[0].badge.redraw(nextMain, this.accentHex);
      }
    } else if (badges[0] && badges[0].badge.text !== badges[0].defaultText) {
      badges[0].badge.redraw(badges[0].defaultText, this.accentHex);
    }

    const subEntries = badges.slice(1);
    const customList = Array.isArray(params.labels) ? params.labels : [];

    subEntries.forEach((entry, idx) => {
      const rawCustom = customList[idx];
      const hasCustom =
        typeof rawCustom === "string" && rawCustom.trim() !== "";
      const targetText = hasCustom
        ? entry.suffix
          ? `${rawCustom.trim().toUpperCase()}${entry.suffix}`
          : rawCustom.trim().toUpperCase()
        : entry.defaultText;

      if (entry.badge.text !== targetText) {
        entry.badge.redraw(targetText, this.accentHex);
      }
    });
  }

  _hideAll() {
    // Every rig group (including each monolith group) lives directly under root.
    this.root.children.forEach((child) => {
      child.visible = false;
    });
  }

  // Pure function of (cue, u, timeSec). Nothing is carried over from the
  // previous frame, so scrubbing, preview playback and MP4 export all produce
  // identical frames for the same time.
  // `audio` is an optional { energyAt(timeSec) -> 0..1 } loudness envelope.
  //
  // `pose` is the camera { pos: [x,y,z], look: [x,y,z] } for this instant,
  // normally from the camera timeline (which eases between cues). Without it
  // the cue's own camera is used, with no transition.
  applyCue(cue, u, timeSec, camera, audio = null, pose = null) {
    this._hideAll();
    this.root.scale.setScalar(1);

    const entry = cue ? ACTION_REGISTRY[cue.action] : null;
    if (entry) {
      const params = cue.params || {};
      const L = PARAM_LIMITS;
      const speed = clampParam(params.speed, L.speed.default, L.speed.min, L.speed.max);
      const scale = clampParam(params.scale, L.scale.default, L.scale.min, L.scale.max);
      // react = 0 turns audio reactivity off for this cue.
      const react = clampRange(params.react, L.react.default, L.react.min, L.react.max);
      const reactive = audio && react > 0 ? audio : null;
      const energy = reactive ? reactive.energyAt(timeSec) : 0;
      this.root.scale.setScalar(scale * (1 + 0.04 * energy * react));
      entry.update(this, {
        u,
        t: timeSec * speed,
        local: Math.max(0, timeSec - cue.start) * speed,
        time: timeSec,
        energy,
        energyAt: reactive ? (x) => reactive.energyAt(x) : null,
        params,
      });
    }

    const p = pose || poseFor(cue, u, timeSec);
    camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
    camera.lookAt(p.look[0], p.look[1], p.look[2]);
  }
}

// The camera when no rig overrides it.
export const DEFAULT_CAMERA = { pos: [0, 1.0, 8.8], look: [0, 0, 0] };

function poseFor(cue, u, timeSec) {
  const entry = cue ? ACTION_REGISTRY[cue.action] : null;
  const pose = {
    pos: [...DEFAULT_CAMERA.pos],
    look: [...DEFAULT_CAMERA.look],
  };
  if (!entry || !entry.camera) return pose;

  const params = cue.params || {};
  const L = PARAM_LIMITS;
  const speed = clampParam(params.speed, L.speed.default, L.speed.min, L.speed.max);
  const shot =
    entry.camera({
      u,
      t: timeSec * speed,
      local: Math.max(0, timeSec - cue.start) * speed,
      params,
    }) || {};
  if (shot.pos) pose.pos = [...shot.pos];
  if (shot.look) pose.look = [...shot.look];
  return pose;
}

/**
 * Where the cue's own camera is at `timeSec`, ignoring any transition from the
 * previous cue. A pure function of (cue, time). The camera timeline calls this
 * to learn where each shot starts, ends and is headed.
 * @returns {{ pos: number[3], look: number[3] }}
 */
export function cuePose(cue, timeSec) {
  return poseFor(cue, cueProgress(cue, timeSec), timeSec);
}

// Limits for the params every rig accepts. Used by the renderer, the cue-sheet
// validator and the generated docs, so they can't disagree.
export const PARAM_LIMITS = {
  speed: { min: 0.1, max: 5, default: 1, zeroIgnored: true },
  scale: { min: 0.2, max: 3, default: 1, zeroIgnored: true },
  intensity: { min: 0.2, max: 3, default: 1, zeroIgnored: true },
  react: { min: 0, max: 3, default: 1, zeroIgnored: false },
  // Seconds the camera takes to ease into this cue from the previous one
  // (0 = hard cut). The sheet can set a default; read by timeline.js.
  transition: { min: 0, max: 3, default: 0.5, zeroIgnored: false },
};

// Positive finite number clamped to [min, max]; anything else -> fallback.
export function clampParam(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Finite number clamped to [min, max] (zero allowed); anything else -> fallback.
export function clampRange(value, fallback, min, max) {
  const n = Number(value);
  if (value === null || value === "" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

const BADGE_NOTE = "label, labels";

/**
 * ACTION_REGISTRY is the single source of truth for cue actions.
 *
 * - schema.js derives VALID_ACTIONS from its keys.
 * - scripts/gen-rigs-doc.mjs generates rigs_and_shapes_reference.md from it.
 *
 * Each entry:
 *   category - "motion" | "lukso"
 *   summary  - one line describing what the viewer sees
 *   params   - rig-specific params, as text for the generated docs
 *   keys     - optional: the rig-specific param keys it reads (besides the
 *              shared ones, and label/labels on "lukso" rigs). The cue-sheet
 *              validator uses this to flag params that would do nothing.
 *   camera   - optional (ctx) => { pos?: [x,y,z], look?: [x,y,z] }: this rig's
 *              own camera shot, a pure function of ctx. Missing fields use
 *              DEFAULT_CAMERA. The camera timeline eases between cues' shots,
 *              so rigs must NOT touch the camera from update().
 *   update   - (rig, { u, t, local, params, ... }) => void
 *              u     0..1 progress through the cue
 *              t     global time in seconds, already multiplied by params.speed
 *              local seconds since the cue started, also multiplied by speed
 *              time  real time in seconds (not affected by speed)
 *              energy   current audio loudness 0..1 (0 when no audio or react=0)
 *              energyAt (seconds) => 0..1, or null when there is no audio
 */
export const ACTION_REGISTRY = {
  // --- Motion & geometry ---------------------------------------------------
  MONOLITH_RISE: {
    category: "motion",
    summary: "Obsidian monoliths rise from below the frame with a staggered ease.",
    keys: ["shape", "count"],
    params: [
      `shape: ${MONOLITH_SHAPES.join(" | ")} (default ${MONOLITH_SHAPES[0]})`,
      `count: 1-${MONOLITH_MAX_COUNT} (default 3)`,
    ],
    update(rig, { u, t, params }) {
      rig._syncMonolithShape(params.shape || "slab");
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
      rig._syncNodeShape(params.shape || "octahedron");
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
      rig._syncNodeShape(params.shape || "octahedron");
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

  // --- LUKSO & Universal Profile concept rigs ---------------------------------
  // Every rig below shows badges. `label` replaces the primary badge and
  // `labels[i]` replaces the i-th secondary badge, in the order listed.
  LUKSO_NETWORK: {
    category: "lukso",
    summary: "Network core with a ring and three satellite concept badges.",
    params: [
      `${BADGE_NOTE}. label: "LUKSO NETWORK"; labels: "LYX NATIVE", "LSP STANDARDS", "CREATIVE ECONOMY"`,
    ],
    update(rig, { u, t, params }) {
      rig.luksoGroup.visible = true;
      rig._applyBadgeOverrides(rig.luksoBadges, params);
      const enter = easeOutCubic(u);
      rig.luksoCore.rotation.y = t * 0.9;
      rig.luksoCore.scale.setScalar(0.5 + enter * 0.55);
      rig.luksoRing.rotation.z = t * 0.7;
    },
  },

  UP_PROFILE_HUB: {
    category: "lukso",
    summary: "Universal Profile hub with three orbiting data nodes.",
    params: [
      `${BADGE_NOTE}. label: "UNIVERSAL PROFILE"; labels: "LSP3 METADATA", "LSP7 / LSP8 ASSETS", "SOCIAL GRAPH"`,
    ],
    update(rig, { t, params }) {
      rig.upHubGroup.visible = true;
      rig._applyBadgeOverrides(rig.upHubBadges, params);
      rig.upHubCore.rotation.y = t * 0.8;
      rig.upHubHalo.rotation.x = 0.45 + Math.sin(t) * 0.15;
      rig.upOrbitNodes.forEach((item, idx) => {
        const a = item.angle + t * 0.65;
        item.node.position.set(
          Math.cos(a) * 1.45,
          Math.sin(a) * 0.85,
          Math.sin(a) * 0.4,
        );
        item.node.rotation.y = t * 1.2 + idx;
        item.badge.sprite.position.set(
          item.node.position.x,
          item.node.position.y - 0.36,
          item.node.position.z + 0.3,
        );
      });
    },
  },

  KEY_MANAGER_GATE: {
    category: "lukso",
    summary: "Controller key passes a pulse through the LSP6 Key Manager to the profile.",
    params: [
      `${BADGE_NOTE}. label: "LSP6 KEY MANAGER"; labels: "CONTROLLER KEY", "UNIVERSAL PROFILE"`,
    ],
    update(rig, { u, t, params }) {
      rig.keyManagerGroup.visible = true;
      rig._applyBadgeOverrides(rig.keyManagerBadges, params);
      rig.kmController.rotation.y = t * 0.9;
      rig.kmShield.rotation.z = t * 0.5;
      rig.kmTarget.rotation.y = -t * 0.8;
      const beamY = THREE.MathUtils.lerp(1.4, -1.4, easeInOutCubic(u));
      rig.kmPulse.position.set(0, beamY, 0.25);
    },
  },

  PERMISSION_MATRIX: {
    category: "lukso",
    summary: "LSP6 permission list: three rows enabled, one locked.",
    params: [
      `${BADGE_NOTE}. label: "LSP6 PERMISSIONS"; labels: "SIGN MESSAGES", "SET DATA KEYS", "CALL CONTRACTS", "TRANSFER VALUE" (": ON" / ": LOCKED" is appended automatically)`,
    ],
    update(rig, { t, params }) {
      rig.permMatrixGroup.visible = true;
      rig._applyBadgeOverrides(rig.permMatrixBadges, params);
      rig.permActiveMat.emissiveIntensity = 0.9 + Math.sin(t * 4) * 0.45;
      rig.permRows.forEach(({ indicator, allowed }, idx) => {
        if (allowed) indicator.rotation.y = t * 1.1 + idx;
      });
    },
  },

  LSP9_VAULT_SPLIT: {
    category: "lukso",
    summary: "Main identity and an LSP9 vault cage slide apart.",
    params: [
      `${BADGE_NOTE}. label: "MAIN IDENTITY"; labels: "LSP9 VAULT"`,
    ],
    update(rig, { u, t, params }) {
      rig.lsp9Group.visible = true;
      rig._applyBadgeOverrides(rig.lsp9Badges, params);
      const split = easeOutCubic(u);
      rig.lsp9Main.position.x = THREE.MathUtils.lerp(-0.4, -1.15, split);
      rig.lsp9Main.rotation.y = t * 0.8;
      rig.lsp9VaultCage.position.x = THREE.MathUtils.lerp(0.4, 1.15, split);
      rig.lsp9VaultCage.rotation.y = -t * 0.5;
    },
  },

  MULTICALL_BATCH: {
    category: "lukso",
    summary: "Three separate calls merge into one batched transaction.",
    params: [
      `${BADGE_NOTE}. label: "1-CLICK MULTICALL"; labels: "1. APPROVE", "2. SWAP", "3. STAKE"`,
    ],
    update(rig, { u, t, params }) {
      rig.multicallGroup.visible = true;
      rig._applyBadgeOverrides(rig.multicallBadges, params);
      const merge = easeInOutCubic(u);
      rig.mcInputs.forEach(({ box, startY }, idx) => {
        box.position.x = THREE.MathUtils.lerp(-1.15, 0.85, merge);
        box.position.y = THREE.MathUtils.lerp(startY, 0.55, merge);
        box.rotation.y = t * 1.4 + idx;
      });
      rig.mcTarget.rotation.y = t * 1.0;
      rig.mcTarget.scale.setScalar(0.85 + merge * 0.35);
    },
  },

  RELAY_GASLESS: {
    category: "lukso",
    summary: "A transaction pulse flows from the user through a relayer to the chain.",
    params: [
      `${BADGE_NOTE}. label: "RELAYER SERVICE"; labels: "USER (0 LYX GAS)", "EXECUTED ON LUKSO"`,
    ],
    update(rig, { u, params }) {
      rig.relayerGroup.visible = true;
      rig._applyBadgeOverrides(rig.relayerBadges, params);
      const flowY = THREE.MathUtils.lerp(1.45, -1.55, easeInOutCubic(u));
      rig.relayPulse.position.set(0, flowY, 0.25);
    },
  },

  ASSET_RECEIVE_FLOW: {
    category: "lukso",
    summary: "An asset token travels into a Universal Receiver hook.",
    params: [
      `${BADGE_NOTE}. label: "LSP1 UNIVERSAL RECEIVER"; labels: "LSP7 / LSP8 ASSET"`,
    ],
    update(rig, { u, t, params }) {
      rig.assetFlowGroup.visible = true;
      rig._applyBadgeOverrides(rig.assetFlowBadges, params);
      const travel = easeInOutCubic(u);
      rig.flowToken.position.set(
        THREE.MathUtils.lerp(-1.35, 0.85, travel),
        THREE.MathUtils.lerp(0.75, -0.35, travel),
        0.15,
      );
      rig.flowToken.rotation.z = t * 2.5;
      rig.flowReceiver.rotation.y = t * 0.9;
      rig.flowReceiver.scale.setScalar(
        0.9 + (travel > 0.75 ? (travel - 0.75) * 1.2 : 0),
      );
    },
  },

  SOCIAL_GRAPH_LINK: {
    category: "lukso",
    summary: "Linked profile nodes pulsing as a social graph.",
    params: [`label only. label: "LSP26 SOCIAL GRAPH" (no secondary badges)`],
    update(rig, { t, params }) {
      rig.socialGraphGroup.visible = true;
      rig._applyBadgeOverrides(rig.socialGraphBadges, params);
      rig.socialNodes.forEach((node, idx) => {
        node.rotation.y = t * 1.0 + idx;
        node.scale.setScalar(0.85 + Math.sin(t * 3 + idx) * 0.15);
      });
    },
  },

  SEED_VS_UP_COMPARE: {
    category: "lukso",
    summary: "Fragmented EOA boxes next to a single smart-account core.",
    params: [
      `${BADGE_NOTE}. label: "SMART ACCOUNT"; labels: "FRAGMENTED EOAS"`,
    ],
    update(rig, { u, t, params }) {
      rig.seedCompareGroup.visible = true;
      rig._applyBadgeOverrides(rig.seedCompareBadges, params);
      rig.eoaBoxes.forEach((box, idx) => {
        box.rotation.x = t * 0.7 + idx;
        box.rotation.y = t * 0.5 + idx;
      });
      rig.smartCore.rotation.y = t * 1.1;
      rig.smartCore.scale.setScalar(0.85 + easeOutCubic(u) * 0.25);
    },
  },

  ONCHAIN_REGISTRY: {
    category: "lukso",
    summary: "Four registry key slabs slide up in sequence.",
    params: [
      `${BADGE_NOTE}. label: first slab "LSP3: PROFILE DATA"; labels: "LSP4: TOKEN METADATA", "LSP12: ISSUED ASSETS", "ERC725Y: STORAGE"`,
    ],
    update(rig, { u, params }) {
      rig.registryGroup.visible = true;
      rig._applyBadgeOverrides(rig.registryBadges, params);
      rig.regSlabs.forEach(({ slab, badge, targetY }, idx) => {
        const stagger = idx * 0.14;
        const localU = easeOutCubic(
          (u - stagger) / Math.max(0.25, 1 - stagger),
        );
        const currentY = THREE.MathUtils.lerp(-3.5, targetY, localU);
        slab.position.y = currentY;
        badge.position.y = currentY;
      });
    },
  },
};

export const ACTION_IDS = Object.keys(ACTION_REGISTRY);
