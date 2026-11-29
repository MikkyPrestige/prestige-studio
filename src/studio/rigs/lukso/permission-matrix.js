import * as THREE from "three";
import { BADGE_NOTE } from "../badge.js";

function buildPermissionMatrix(rig) {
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

export const parts = [
  { name: "PermissionMatrix", group: "permMatrixGroup", build: buildPermissionMatrix },
];

export const entries = {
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
};
