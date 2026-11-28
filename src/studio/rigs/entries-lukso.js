// Registry entries for the LUKSO and Universal Profile rigs. See registry.js for
// what each field means. Meshes are built in parts-lukso.js; update() only poses them.

import * as THREE from "three";
import { easeInOutCubic, easeOutCubic } from "./easing.js";

const BADGE_NOTE = "label, labels";

export const LUKSO_ENTRIES = {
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
