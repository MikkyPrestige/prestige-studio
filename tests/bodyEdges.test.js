import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { ActionRig } from "../src/studio/actions.js";
import { BAR_LINE_PX, BODY_LINE_PX } from "../src/studio/rigs/rig.js";
import { OUTPUT_HEIGHT, OUTPUT_WIDTH } from "../src/studio/stage-constants.js";

// Dark solid bodies drawn with one-pixel outlines vanish on the 1080x1920 frame
// shown small on a phone. These rigs now draw their outlines a few pixels thick.

const BODY_RIGS = [
  "LUKSO_NETWORK", "UP_PROFILE_HUB", "LSP9_VAULT_SPLIT", "MULTICALL_BATCH", "ASSET_RECEIVE_FLOW",
  "SEED_VS_UP_COMPARE", "KEY_MANAGER_GATE", "RELAY_GASLESS", "ONCHAIN_REGISTRY", "PERMISSION_MATRIX",
  "PENDULUM_SWING", "SINGLE_KEY_VAULT", "GAS_SPONSOR", "GAS_ALLOWANCE",
  "COIN_VS_ITEM", "TOKEN_CARD", "PROFILE_SHELVES", "RECEIVER_REACT",
  "PROFILE_PAGE", "TILE_TYPES", "MINI_APP_FRAME", "GRID_KEY_POINTER", "SETDATA_GATE", "PRIVATE_TAB", "BUILDING_BLOCKS", "CONTRACT_ACCOUNT", "PROFILE_TRAVELS", "APP_SCOPE", "AGENT_REVOKE", "OWNER_ROOT", "PROFILE_SURVIVES", "GUARDIAN_THRESHOLD", "RECOVERY_KEY_SCOPE", "GUARDIAN_PICKS", "KEY_SWAP", "SAME_ADDRESS", "FOLLOW_REGISTRY", "TWO_LISTS", "FOLLOW_CALL", "FOLLOW_BATCH", "FOLLOW_NOTIFY", "FOLLOW_COUNTS", "FIXED_CODE", "CALL_FORWARD", "SELECTOR_MAP", "PLUG_IN_EXTENSION", "CALLER_APPENDED", "EXTENSION_TRUST", "MUTUAL_ADDRESS", "LINKED_DEPLOY", "ADDRESS_PREVIEW", "OWNERSHIP_HANDOFF", "SETUP_BUNDLE", "CHAINS_MATCH", "OWNER_DETOUR", "DIRECT_CALL", "FORWARD_TO_OWNER", "CALL_CHECKLIST", "MAGIC_VALUE_GO", "POST_CALL_CHECK", "ONE_STEP_LOSS", "PENDING_OWNER", "ACCEPT_SWITCH", "NEVER_ACCEPTS", "TRANSFER_NOTICE", "RENOUNCE_TWO_STEP", "SILENT_TRANSFER", "RECEIVER_SOCKET", "TYPEID_TAGS", "TRANSFER_HOOK", "DELEGATE_SWAP", "ACCEPT_OR_REJECT", "OWNED_LIST", "ASSET_MAP", "AUTO_REGISTER", "ENTRY_REMOVED", "ISSUED_LIST", "CROSS_LINK",
];
const BAR_RIGS = ["WAVEFORM_PULSE", "GRID_RIPPLE"];

function mount(id, t = 2.2) {
  const scene = new THREE.Scene();
  const rig = new ActionRig(scene, new THREE.Color("#FF2975"));
  const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 100);
  rig.applyCue({ action: id, start: 0, end: 4, params: {} }, t / 4, t, camera, null);
  return { scene, rig };
}

function lines(scene) {
  const thin = [];
  const fat = [];
  scene.traverse((o) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return;
    if (o instanceof LineSegments2) fat.push(o);
    else if (o.isLine || o.isLineSegments) thin.push(o);
  });
  return { thin, fat };
}

const widths = (fat) => [...new Set(fat.map((f) => f.material.linewidth))];

describe("thick outlines on dark bodies", () => {
  it("the widths sit between a hairline and the full-thickness outline rigs", () => {
    expect(BAR_LINE_PX).toBeGreaterThanOrEqual(2);
    expect(BODY_LINE_PX).toBeGreaterThan(BAR_LINE_PX);
    expect(BODY_LINE_PX).toBeLessThan(4);
  });

  it.each(BODY_RIGS)("%s has thick outlines at the body width and no one-pixel ones", (id) => {
    const { scene } = mount(id);
    const { thin, fat } = lines(scene);
    expect(fat.length, id).toBeGreaterThan(0);
    expect(thin.map((o) => o.type), id).toEqual([]);
    expect(widths(fat), id).toEqual([BODY_LINE_PX]);
  });

  it.each(BAR_RIGS)("%s has thinner thick outlines for its many bars", (id) => {
    const { scene } = mount(id);
    const { thin, fat } = lines(scene);
    expect(fat.length, id).toBeGreaterThan(10);
    expect(thin.map((o) => o.type), id).toEqual([]);
    expect(widths(fat), id).toEqual([BAR_LINE_PX]);
  });

  it("every outline is sized to the output frame", () => {
    for (const id of [...BODY_RIGS, ...BAR_RIGS]) {
      const { scene } = mount(id);
      for (const f of lines(scene).fat) {
        expect(f.material.resolution.x, id).toBe(OUTPUT_WIDTH);
        expect(f.material.resolution.y, id).toBe(OUTPUT_HEIGHT);
      }
    }
  }, 60000);

  it("PERMISSION_MATRIX draws the locked row in grey and the allowed rows in the accent", () => {
    const { scene } = mount("PERMISSION_MATRIX");
    const { fat } = lines(scene);
    const grey = fat.filter((f) => Math.abs(f.material.color.r - f.material.color.b) < 0.2);
    const accent = fat.filter((f) => f.material.color.r - f.material.color.b > 0.5);
    expect(grey.length).toBe(1);
    expect(accent.length).toBe(3);
  });

  it("SEED_VS_UP_COMPARE draws the loose seed boxes grey and the smart account in the accent", () => {
    const { scene } = mount("SEED_VS_UP_COMPARE");
    const { fat } = lines(scene);
    const grey = fat.filter((f) => Math.abs(f.material.color.r - f.material.color.b) < 0.2);
    expect(grey.length).toBe(3);
    expect(fat.length - grey.length).toBe(1);
  });

  it("accent changes reach every width, and grey stays grey", () => {
    const { rig, scene } = mount("PERMISSION_MATRIX");
    rig.setAccentColor(new THREE.Color("#00FFAA"));
    for (const f of lines(scene).fat) {
      const c = f.material.color;
      if (Math.abs(c.r - c.b) < 0.2) continue; // the grey one
      expect(c.g).toBeGreaterThan(c.r);
    }
    const greyBefore = lines(scene).fat.find((f) => Math.abs(f.material.color.r - f.material.color.b) < 0.2);
    expect(greyBefore).toBeTruthy();
    const { rig: r2, scene: s2 } = mount("WAVEFORM_PULSE");
    r2.setAccentColor(new THREE.Color("#00FFAA"));
    for (const f of lines(s2).fat) expect(f.material.color.g).toBeGreaterThan(f.material.color.r);
  });

  it("outlines of one width share a material", () => {
    const { rig } = mount("LUKSO_NETWORK");
    expect(rig.fatMaterial(BODY_LINE_PX)).toBe(rig.fatMaterial(BODY_LINE_PX));
    expect(rig.fatMaterial(BODY_LINE_PX, true)).not.toBe(rig.fatMaterial(BODY_LINE_PX));
    expect(rig.fatMaterial()).toBe(rig.fatWireMat);
  });
});
