// Scene builders for the LUKSO and Universal Profile rigs. Same pattern as
// parts-motion.js: each `build*` makes one rig's meshes and badges on the
// shared ActionRig; LUKSO_PARTS lists them in construction order.

import * as THREE from "three";

// --- 21..31 LUKSO & UNIVERSAL PROFILE CONCEPT RIGS ---
export function buildLuksoNetwork(rig) {
  rig.luksoGroup.visible = false;

  const coreGeo = new THREE.IcosahedronGeometry(0.75, 0);
  rig.luksoCore = new THREE.Mesh(coreGeo, rig.obsidianMat);
  rig.luksoCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), rig.wireMat),
  );
  rig.luksoGroup.add(rig.luksoCore);

  rig.luksoRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.028, 12, 72),
    rig.glowMat,
  );
  rig.luksoRing.rotation.x = Math.PI / 3;
  rig.luksoGroup.add(rig.luksoRing);

  rig.luksoMainBadge = rig._registerBadge("LUKSO NETWORK", "primary");
  rig.luksoMainBadge.sprite.position.set(0, 1.35, 0.4);
  rig.luksoGroup.add(rig.luksoMainBadge.sprite);

  const pillSpecs = [
    { text: "LYX NATIVE", pos: new THREE.Vector3(-1.35, -0.95, 0.3) },
    { text: "LSP STANDARDS", pos: new THREE.Vector3(1.35, -0.95, 0.3) },
    { text: "CREATIVE ECONOMY", pos: new THREE.Vector3(0, -1.75, 0.3) },
  ];
  rig.luksoSatellites = pillSpecs.map((spec) => {
    const node = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      rig.glowMat,
    );
    node.position.copy(spec.pos).add(new THREE.Vector3(0, 0.42, 0));
    const badge = rig._registerBadge(spec.text, "secondary");
    badge.sprite.position.copy(spec.pos);
    rig.luksoGroup.add(node, badge.sprite);
    return { node, badge };
  });

  rig.luksoBadges = [
    { badge: rig.luksoMainBadge, defaultText: "LUKSO NETWORK" },
    ...rig.luksoSatellites.map((s) => ({
      badge: s.badge,
      defaultText: s.badge.text,
    })),
  ];
}

export function buildUpProfileHub(rig) {
  rig.upHubGroup.visible = false;

  const hubGeo = new THREE.OctahedronGeometry(0.72, 0);
  rig.upHubCore = new THREE.Mesh(hubGeo, rig.obsidianMat);
  rig.upHubCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(hubGeo), rig.wireMat),
  );
  rig.upHubGroup.add(rig.upHubCore);

  rig.upHubHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.25, 0.026, 12, 64),
    rig.glowMat,
  );
  rig.upHubGroup.add(rig.upHubHalo);

  rig.upMainBadge = rig._registerBadge("UNIVERSAL PROFILE", "primary");
  rig.upMainBadge.sprite.position.set(0, 1.45, 0.4);
  rig.upHubGroup.add(rig.upMainBadge.sprite);

  const orbitLabels = ["LSP3 METADATA", "LSP7 / LSP8 ASSETS", "SOCIAL GRAPH"];
  rig.upOrbitNodes = orbitLabels.map((lbl, idx) => {
    const node = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.32),
      rig.obsidianMat,
    );
    node.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(node.geometry),
        rig.wireMat,
      ),
    );
    const badge = rig._registerBadge(lbl, "secondary");
    rig.upHubGroup.add(node, badge.sprite);
    return { node, badge, angle: (idx / 3) * Math.PI * 2 };
  });

  rig.upHubBadges = [
    { badge: rig.upMainBadge, defaultText: "UNIVERSAL PROFILE" },
    ...rig.upOrbitNodes.map((n) => ({
      badge: n.badge,
      defaultText: n.badge.text,
    })),
  ];
}

export function buildKeyManagerGate(rig) {
  rig.keyManagerGroup.visible = false;

  const ctrlGeo = new THREE.OctahedronGeometry(0.38, 0);
  rig.kmController = new THREE.Mesh(ctrlGeo, rig.obsidianMat);
  rig.kmController.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(ctrlGeo), rig.wireMat),
  );
  rig.kmController.position.set(0, 1.55, 0);
  rig.keyManagerGroup.add(rig.kmController);

  const ctrlBadge = rig._registerBadge("CONTROLLER KEY", "secondary");
  ctrlBadge.sprite.position.set(0, 2.15, 0.3);
  rig.keyManagerGroup.add(ctrlBadge.sprite);

  const gateGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.14, 6);
  rig.kmShield = new THREE.Mesh(gateGeo, rig.obsidianMat);
  rig.kmShield.rotation.x = Math.PI / 2;
  rig.kmShield.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(gateGeo), rig.wireMat),
  );
  rig.keyManagerGroup.add(rig.kmShield);

  const kmBadge = rig._registerBadge("LSP6 KEY MANAGER", "primary");
  kmBadge.sprite.position.set(0, 0.0, 0.65);
  rig.keyManagerGroup.add(kmBadge.sprite);

  const upGeo = new THREE.IcosahedronGeometry(0.45, 0);
  rig.kmTarget = new THREE.Mesh(upGeo, rig.obsidianMat);
  rig.kmTarget.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(upGeo), rig.wireMat),
  );
  rig.kmTarget.position.set(0, -1.55, 0);
  rig.keyManagerGroup.add(rig.kmTarget);

  const upBadge = rig._registerBadge("UNIVERSAL PROFILE", "secondary");
  upBadge.sprite.position.set(0, -2.18, 0.3);
  rig.keyManagerGroup.add(upBadge.sprite);

  rig.kmPulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 12),
    rig.glowMat,
  );
  rig.keyManagerGroup.add(rig.kmPulse);

  rig.keyManagerBadges = [
    { badge: kmBadge, defaultText: "LSP6 KEY MANAGER" },
    { badge: ctrlBadge, defaultText: "CONTROLLER KEY" },
    { badge: upBadge, defaultText: "UNIVERSAL PROFILE" },
  ];
}

export function buildPermissionMatrix(rig) {
  rig.permMatrixGroup.visible = false;
  rig.permActiveMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d2b,
    emissive: rig.accentColor.clone(),
    emissiveIntensity: 1.5,
    metalness: 0.8,
    roughness: 0.25,
  });

  const header = rig._registerBadge("LSP6 PERMISSIONS", "primary");
  header.sprite.position.set(0, 1.85, 0.3);
  rig.permMatrixGroup.add(header.sprite);

  const rows = [
    { label: "SIGN MESSAGES", allowed: true, y: 0.9 },
    { label: "SET DATA KEYS", allowed: true, y: 0.15 },
    { label: "CALL CONTRACTS", allowed: true, y: -0.6 },
    { label: "TRANSFER VALUE", allowed: false, y: -1.35 },
  ];

  rig.permRows = rows.map((row) => {
    const boxGeo = new THREE.BoxGeometry(0.36, 0.36, 0.25);
    const indicator = new THREE.Mesh(
      boxGeo,
      row.allowed ? rig.permActiveMat : rig.obsidianMat,
    );
    indicator.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(boxGeo),
        row.allowed ? rig.wireMat : rig.mutedWireMat,
      ),
    );
    indicator.position.set(-1.35, row.y, 0);

    const badge = rig._registerBadge(
      `${row.label}: ${row.allowed ? "ON" : "LOCKED"}`,
      row.allowed ? "secondary" : "muted",
    );
    badge.sprite.position.set(0.28, row.y, 0.2);

    rig.permMatrixGroup.add(indicator, badge.sprite);
    return { indicator, allowed: row.allowed, badge, baseLabel: row.label };
  });

  rig.permMatrixBadges = [
    { badge: header, defaultText: "LSP6 PERMISSIONS" },
    ...rig.permRows.map((r) => ({
      badge: r.badge,
      defaultText: r.badge.text,
      suffix: r.allowed ? ": ON" : ": LOCKED",
    })),
  ];
}

export function buildLsp9VaultSplit(rig) {
  rig.lsp9Group.visible = false;

  const mainGeo = new THREE.IcosahedronGeometry(0.58, 0);
  rig.lsp9Main = new THREE.Mesh(mainGeo, rig.obsidianMat);
  rig.lsp9Main.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(mainGeo), rig.wireMat),
  );
  rig.lsp9Main.position.set(-1.15, 0.35, 0);
  rig.lsp9Group.add(rig.lsp9Main);

  const mainBadge = rig._registerBadge("MAIN IDENTITY", "primary");
  mainBadge.sprite.position.set(-1.15, -0.55, 0.3);
  rig.lsp9Group.add(mainBadge.sprite);

  rig.lsp9Divider = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 2.5, 0.4),
    rig.glowMat,
  );
  rig.lsp9Group.add(rig.lsp9Divider);

  const vaultCageGeo = new THREE.BoxGeometry(1.35, 1.35, 1.1);
  rig.lsp9VaultCage = new THREE.LineSegments(
    new THREE.EdgesGeometry(vaultCageGeo),
    rig.wireMat,
  );
  rig.lsp9VaultCage.position.set(1.15, 0.35, 0);

  const vaultCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    rig.obsidianMat,
  );
  vaultCore.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(vaultCore.geometry),
      rig.wireMat,
    ),
  );
  rig.lsp9VaultCage.add(vaultCore);
  rig.lsp9Group.add(rig.lsp9VaultCage);

  const vaultBadge = rig._registerBadge("LSP9 VAULT", "primary");
  vaultBadge.sprite.position.set(1.15, -0.55, 0.3);
  rig.lsp9Group.add(vaultBadge.sprite);

  rig.lsp9Badges = [
    { badge: mainBadge, defaultText: "MAIN IDENTITY" },
    { badge: vaultBadge, defaultText: "LSP9 VAULT" },
  ];
}

export function buildMulticallBatch(rig) {
  rig.multicallGroup.visible = false;

  const steps = ["1. APPROVE", "2. SWAP", "3. STAKE"];
  rig.mcInputs = steps.map((lbl, idx) => {
    const y = 1.4 - idx * 0.85;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.38, 0.38),
      rig.obsidianMat,
    );
    box.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(box.geometry),
        rig.wireMat,
      ),
    );
    box.position.set(-1.15, y, 0);

    const badge = rig._registerBadge(lbl, "secondary");
    badge.sprite.position.set(-1.15, y - 0.36, 0.25);
    rig.multicallGroup.add(box, badge.sprite);
    return { box, startY: y, badge, defaultText: lbl };
  });

  const targetGeo = new THREE.OctahedronGeometry(0.65, 0);
  rig.mcTarget = new THREE.Mesh(targetGeo, rig.obsidianMat);
  rig.mcTarget.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(targetGeo), rig.wireMat),
  );
  rig.mcTarget.position.set(1.1, 0.55, 0);
  rig.multicallGroup.add(rig.mcTarget);

  const batchBadge = rig._registerBadge("1-CLICK MULTICALL", "primary");
  batchBadge.sprite.position.set(0.35, -1.45, 0.4);
  rig.multicallGroup.add(batchBadge.sprite);

  rig.multicallBadges = [
    { badge: batchBadge, defaultText: "1-CLICK MULTICALL" },
    ...rig.mcInputs.map((m) => ({
      badge: m.badge,
      defaultText: m.defaultText,
    })),
  ];
}

export function buildRelayGasless(rig) {
  rig.relayerGroup.visible = false;

  const userNode = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 16, 16),
    rig.obsidianMat,
  );
  userNode.position.set(0, 1.5, 0);
  const userBadge = rig._registerBadge("USER (0 LYX GAS)", "secondary");
  userBadge.sprite.position.set(0, 2.08, 0.3);

  const relayNode = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.52, 0),
    rig.obsidianMat,
  );
  relayNode.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(relayNode.geometry),
      rig.wireMat,
    ),
  );
  relayNode.position.set(0, 0, 0);
  const relayBadge = rig._registerBadge("RELAYER SERVICE", "primary");
  relayBadge.sprite.position.set(0, -0.68, 0.35);

  const chainNode = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.65, 0.65),
    rig.obsidianMat,
  );
  chainNode.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(chainNode.geometry),
      rig.wireMat,
    ),
  );
  chainNode.position.set(0, -1.65, 0);
  const chainBadge = rig._registerBadge("EXECUTED ON LUKSO", "secondary");
  chainBadge.sprite.position.set(0, -2.25, 0.3);

  rig.relayPulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 12),
    rig.glowMat,
  );
  rig.relayerGroup.add(
    userNode,
    userBadge.sprite,
    relayNode,
    relayBadge.sprite,
    chainNode,
    chainBadge.sprite,
    rig.relayPulse,
  );

  rig.relayerBadges = [
    { badge: relayBadge, defaultText: "RELAYER SERVICE" },
    { badge: userBadge, defaultText: "USER (0 LYX GAS)" },
    { badge: chainBadge, defaultText: "EXECUTED ON LUKSO" },
  ];
}

export function buildAssetReceiveFlow(rig) {
  rig.assetFlowGroup.visible = false;

  const tokenGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.1, 24);
  rig.flowToken = new THREE.Mesh(tokenGeo, rig.glowMat);
  rig.flowToken.rotation.x = Math.PI / 2;
  rig.flowToken.position.set(-1.35, 0.75, 0);

  rig.flowTokenBadge = rig._registerBadge("LSP7 / LSP8 ASSET", "secondary");
  rig.flowTokenBadge.sprite.position.set(-1.1, 1.45, 0.3);

  const receiverGeo = new THREE.IcosahedronGeometry(0.68, 0);
  rig.flowReceiver = new THREE.Mesh(receiverGeo, rig.obsidianMat);
  rig.flowReceiver.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(receiverGeo),
      rig.wireMat,
    ),
  );
  rig.flowReceiver.position.set(1.1, -0.35, 0);

  const hookBadge = rig._registerBadge("LSP1 UNIVERSAL RECEIVER", "primary");
  hookBadge.sprite.position.set(0.2, -1.5, 0.4);

  rig.assetFlowGroup.add(
    rig.flowToken,
    rig.flowTokenBadge.sprite,
    rig.flowReceiver,
    hookBadge.sprite,
  );

  rig.assetFlowBadges = [
    { badge: hookBadge, defaultText: "LSP1 UNIVERSAL RECEIVER" },
    { badge: rig.flowTokenBadge, defaultText: "LSP7 / LSP8 ASSET" },
  ];
}

export function buildSocialGraphLink(rig) {
  rig.socialGraphGroup.visible = false;
  rig.socialNodes = [];
  const pts = [
    new THREE.Vector3(0, 1.35, 0),
    new THREE.Vector3(-1.25, 0.1, 0),
    new THREE.Vector3(1.25, 0.1, 0),
    new THREE.Vector3(-0.85, -1.25, 0),
    new THREE.Vector3(0.85, -1.25, 0),
  ];

  pts.forEach((p) => {
    const geo = new THREE.OctahedronGeometry(0.34, 0);
    const mesh = new THREE.Mesh(geo, rig.obsidianMat);
    mesh.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(geo), rig.wireMat),
    );
    mesh.position.copy(p);
    rig.socialGraphGroup.add(mesh);
    rig.socialNodes.push(mesh);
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
    rig.socialGraphGroup.add(new THREE.Line(lineGeo, rig.wireMat));
  });

  const graphBadge = rig._registerBadge("LSP26 SOCIAL GRAPH", "primary");
  graphBadge.sprite.position.set(0, -1.95, 0.4);
  rig.socialGraphGroup.add(graphBadge.sprite);

  rig.socialGraphBadges = [
    { badge: graphBadge, defaultText: "LSP26 SOCIAL GRAPH" },
  ];
}

export function buildSeedVsUpCompare(rig) {
  rig.seedCompareGroup.visible = false;

  rig.eoaBoxes = [];
  for (let i = 0; i < 3; i++) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.34, 0.34),
      rig.obsidianMat,
    );
    box.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(box.geometry),
        rig.mutedWireMat,
      ),
    );
    box.position.set(-1.15, 0.9 - i * 0.7, 0);
    rig.seedCompareGroup.add(box);
    rig.eoaBoxes.push(box);
  }
  const leftBadge = rig._registerBadge("FRAGMENTED EOAS", "muted");
  leftBadge.sprite.position.set(-1.15, -1.25, 0.3);
  rig.seedCompareGroup.add(leftBadge.sprite);

  const smartGeo = new THREE.IcosahedronGeometry(0.68, 0);
  rig.smartCore = new THREE.Mesh(smartGeo, rig.obsidianMat);
  rig.smartCore.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(smartGeo), rig.wireMat),
  );
  rig.smartCore.position.set(1.15, 0.25, 0);
  rig.seedCompareGroup.add(rig.smartCore);

  const rightBadge = rig._registerBadge("SMART ACCOUNT", "primary");
  rightBadge.sprite.position.set(1.15, -1.25, 0.3);
  rig.seedCompareGroup.add(rightBadge.sprite);

  rig.seedCompareBadges = [
    { badge: rightBadge, defaultText: "SMART ACCOUNT" },
    { badge: leftBadge, defaultText: "FRAGMENTED EOAS" },
  ];
}

export function buildOnchainRegistry(rig) {
  rig.registryGroup.visible = false;
  rig.regSlabs = [];
  const keys = [
    "LSP3: PROFILE DATA",
    "LSP4: TOKEN METADATA",
    "LSP12: ISSUED ASSETS",
    "ERC725Y: STORAGE",
  ];

  keys.forEach((keyLabel, idx) => {
    const y = 1.2 - idx * 0.78;
    const slabGeo = new THREE.BoxGeometry(2.35, 0.42, 0.35);
    const slab = new THREE.Mesh(slabGeo, rig.obsidianMat);
    slab.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo), rig.wireMat),
    );
    slab.position.set(0, y, 0);

    const badge = rig._registerBadge(
      keyLabel,
      idx === 0 ? "primary" : "secondary",
    );
    badge.sprite.position.set(0, y, 0.3);

    rig.registryGroup.add(slab, badge.sprite);
    rig.regSlabs.push({
      slab,
      badge: badge.sprite,
      badgeRef: badge,
      defaultText: keyLabel,
      targetY: y,
    });
  });

  rig.registryBadges = rig.regSlabs.map((r) => ({
    badge: r.badgeRef,
    defaultText: r.defaultText,
  }));
}

export const LUKSO_PARTS = [
  { name: "LuksoNetwork", group: "luksoGroup", build: buildLuksoNetwork },
  { name: "UpProfileHub", group: "upHubGroup", build: buildUpProfileHub },
  { name: "KeyManagerGate", group: "keyManagerGroup", build: buildKeyManagerGate },
  { name: "PermissionMatrix", group: "permMatrixGroup", build: buildPermissionMatrix },
  { name: "Lsp9VaultSplit", group: "lsp9Group", build: buildLsp9VaultSplit },
  { name: "MulticallBatch", group: "multicallGroup", build: buildMulticallBatch },
  { name: "RelayGasless", group: "relayerGroup", build: buildRelayGasless },
  { name: "AssetReceiveFlow", group: "assetFlowGroup", build: buildAssetReceiveFlow },
  { name: "SocialGraphLink", group: "socialGraphGroup", build: buildSocialGraphLink },
  { name: "SeedVsUpCompare", group: "seedCompareGroup", build: buildSeedVsUpCompare },
  { name: "OnchainRegistry", group: "registryGroup", build: buildOnchainRegistry },
];
