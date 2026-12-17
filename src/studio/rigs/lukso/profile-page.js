import * as THREE from "three";
import { easeInOutCubic, easeOutCubic } from "../easing.js";
import { BADGE_NOTE } from "../badge.js";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// LSP28: a profile card unfolds into a page of tiles.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pop = (x) => Math.max(0.001, easeOutCubic(clamp01(x)));
const TILES = [[-0.72, 0.95], [0.72, 0.95], [-0.72, 0.1], [0.72, 0.1]];

function buildProfilePage(rig) {
  rig.profilePageGroup.visible = false;

  const headGeo = new THREE.BoxGeometry(2.8, 0.45, 0.1);
  rig.ppHead = new THREE.Mesh(headGeo, rig.obsidianMat);
  rig.ppHead.add(rig.bodyEdges(headGeo));

  rig.ppAvatar = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), rig.tintMat(SOLID_LIT));
  rig.ppName = new THREE.Mesh(new THREE.BoxGeometry(1, 0.13, 0.06), rig.tintMat(SURFACE_GLOW));
  rig.ppBio = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.09, 0.06), rig.tintMat(SURFACE_GLOW));

  const tileGeo = new THREE.BoxGeometry(1.36, 0.7, 0.08);
  rig.ppTiles = TILES.map(([x, y], i) => {
    const tile = new THREE.Mesh(tileGeo, rig.obsidianMat);
    tile.add(rig.bodyEdges(tileGeo));
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), rig.tintMat(SOLID_LIT));
    mark.position.z = 0.08;
    tile.add(mark);
    tile.userData.home = new THREE.Vector3(x, y, 0);
    tile.userData.mark = mark;
    tile.userData.i = i;
    return tile;
  });

  rig.profilePageGroup.add(rig.ppHead, rig.ppAvatar, rig.ppName, rig.ppBio, ...rig.ppTiles);

  const mainBadge = rig._registerBadge("LSP28: THE GRID", "primary");
  mainBadge.sprite.position.set(0, -0.55, 0.4);
  const pageBadge = rig._registerBadge("YOUR PROFILE PAGE", "secondary");
  pageBadge.sprite.position.set(0, -1.1, 0.3);
  rig.profilePageGroup.add(mainBadge.sprite, pageBadge.sprite);
  rig.profilePageBadges = [
    { badge: mainBadge, defaultText: "LSP28: THE GRID" },
    { badge: pageBadge, defaultText: "YOUR PROFILE PAGE" },
  ];
}

export const parts = [
  { name: "ProfilePage", group: "profilePageGroup", build: buildProfilePage },
];

export const entries = {
  PROFILE_PAGE: {
    category: "lukso",
    summary: "A profile card (avatar, name, bio) widens into a page header and four tiles fill in under it.",
    params: [
      `${BADGE_NOTE}. label: "LSP28: THE GRID"; labels: "YOUR PROFILE PAGE"`,
    ],
    update(rig, { u, t, params }) {
      rig.profilePageGroup.visible = true;
      rig._applyBadgeOverrides(rig.profilePageBadges, params);

      // 0 to .15 a plain card; .15 to .5 it widens into the header; .5 on the tiles fill in.
      const k = easeInOutCubic((u - 0.15) / 0.35);
      rig.ppHead.scale.set(THREE.MathUtils.lerp(0.36, 1, k), THREE.MathUtils.lerp(3.1, 1, k), 1);
      rig.ppHead.position.set(0, THREE.MathUtils.lerp(0.95, 1.72, k), 0);
      rig.ppAvatar.position.set(THREE.MathUtils.lerp(0, -1.1, k), THREE.MathUtils.lerp(1.35, 1.72, k), 0.12);
      rig.ppAvatar.rotation.y = t * 0.9;
      rig.ppName.position.set(THREE.MathUtils.lerp(0, -0.05, k), THREE.MathUtils.lerp(0.85, 1.76, k), 0.1);
      rig.ppName.scale.x = THREE.MathUtils.lerp(0.7, 1.1, k);
      rig.ppBio.position.set(THREE.MathUtils.lerp(0, -0.2, k), THREE.MathUtils.lerp(0.6, 1.62, k), 0.1);
      rig.ppBio.scale.x = THREE.MathUtils.lerp(0.9, 1.2, k);

      rig.ppTiles.forEach((tile) => {
        const s = pop((u - 0.52 - tile.userData.i * 0.08) / 0.14);
        tile.scale.setScalar(s);
        tile.position.copy(tile.userData.home);
        tile.userData.mark.rotation.y = t * 1.2 + tile.userData.i;
      });
    },
  },
};
