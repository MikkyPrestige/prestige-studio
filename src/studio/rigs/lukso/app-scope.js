import * as THREE from "three";
import { easeInOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// A posting app's key can set data, but it can never reach the coins. The key circles the outer ring, writing
// posts as it goes; when it dives toward the coin chest in the middle it bounces off the barrier ring.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeInOutCubic(clamp01(x)));
const CX = 0;
const CY = 1.0;
const ORBIT = 1.0;
const BARRIER = 0.5;
const POSTS = 4;

function buildAppScope(rig) {
  rig.appScopeGroup.visible = false;
  const lit = rig.tintMat(SOLID_LIT);
  const glow = rig.tintMat(SURFACE_GLOW);

  // The coin chest in the middle, behind a barrier ring.
  const chestGeo = new THREE.BoxGeometry(0.42, 0.32, 0.2);
  rig.asChest = new THREE.Mesh(chestGeo, rig.obsidianMat);
  rig.asChest.add(rig.bodyEdges(chestGeo));
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), glow);
  coin.rotation.x = Math.PI / 2;
  coin.position.z = 0.12;
  rig.asChest.add(coin);
  rig.asChest.position.set(CX, CY, 0);
  rig.asBarrier = new THREE.Mesh(new THREE.TorusGeometry(BARRIER, 0.045, 6, 40), glow);
  rig.asBarrier.position.set(CX, CY, 0);

  // The outer ring the key travels on (thin and quiet), with a post slot at four points on it.
  rig.asOrbit = new THREE.Mesh(new THREE.TorusGeometry(ORBIT, 0.012, 4, 64), rig.obsidianMat);
  rig.asOrbit.position.set(CX, CY, 0);
  rig.asPosts = Array.from({ length: POSTS }, (_, i) => {
    const a = (i / POSTS) * Math.PI * 2 + Math.PI / POSTS;
    const g = new THREE.BoxGeometry(0.3, 0.2, 0.05);
    const post = new THREE.Mesh(g, rig.obsidianMat);
    post.add(rig.bodyEdges(g));
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), glow);
    line.position.z = 0.04;
    post.add(line);
    post.position.set(CX + Math.cos(a) * ORBIT, CY + Math.sin(a) * ORBIT, 0);
    post.userData.angle = a;
    rig.appScopeGroup.add(post);
    return post;
  });

  // The app's key: a ring, a shaft and a tooth, drawn small.
  rig.asKey = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 14), lit);
  ring.position.x = -0.13;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.045), lit);
  shaft.position.x = 0.07;
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.045), lit);
  tooth.position.set(0.17, -0.06, 0);
  rig.asKey.add(ring, shaft, tooth);

  rig.appScopeGroup.add(rig.asOrbit, rig.asChest, rig.asBarrier, rig.asKey);

  const mainBadge = rig._registerBadge("POSTING APP", "primary");
  mainBadge.sprite.position.set(0, -0.35, 0.4);
  const scopeBadge = rig._registerBadge("DATA: YES. COINS: NO.", "secondary");
  scopeBadge.sprite.position.set(0, -0.95, 0.3);
  rig.appScopeGroup.add(mainBadge.sprite, scopeBadge.sprite);
  rig.appScopeBadges = [
    { badge: mainBadge, defaultText: "POSTING APP" },
    { badge: scopeBadge, defaultText: "DATA: YES. COINS: NO." },
  ];
}

export const parts = [
  { name: "AppScope", group: "appScopeGroup", build: buildAppScope },
];

export const entries = {
  APP_SCOPE: {
    category: "lukso",
    summary: "An app key circles an outer ring writing posts, then dives at the coin chest in the middle and bounces off the barrier ring.",
    params: [
      `${BADGE_NOTE}. label: "POSTING APP"; labels: "DATA: YES. COINS: NO."`,
    ],
    update(rig, { u, t, params }) {
      rig.appScopeGroup.visible = true;
      rig._applyBadgeOverrides(rig.appScopeBadges, params);

      rig.asChest.scale.setScalar(pop(u / 0.12));
      rig.asBarrier.scale.setScalar(pop((u - 0.05) / 0.12));
      rig.asBarrier.rotation.z = t * 0.3;

      // The key goes round once (u .12 to .6), writing a post at each slot it passes.
      const lap = clamp01((u - 0.12) / 0.48);
      const angle = Math.PI / POSTS - 0.6 + lap * Math.PI * 2;
      const progress = Math.min(1.2, Math.max(0, (u - 0.12) / 0.48)); // runs a little past the lap so the last post can finish
      rig.asPosts.forEach((p) => {
        // how far round the ring from the start angle this post sits (0 to 1)
        const reach = ((((p.userData.angle - (Math.PI / POSTS - 0.6)) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
        p.scale.setScalar(pop((progress - reach) / 0.08));
      });

      // Then it dives at the chest, is stopped by the barrier and goes back out to the ring.
      const dive = clamp01((u - 0.66) / 0.3);
      const depth = Math.sin(Math.PI * dive); // 0 out on the ring, 1 at the barrier
      const stopR = BARRIER + 0.18;
      const r = THREE.MathUtils.lerp(ORBIT, stopR, depth);
      const a = u < 0.6 ? angle : Math.PI / POSTS - 0.6 + Math.PI * 2;
      rig.asKey.visible = u > 0.1;
      rig.asKey.position.set(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 0.15);
      rig.asKey.rotation.z = a + Math.PI; // the tooth points at the centre
    },
  },
};
