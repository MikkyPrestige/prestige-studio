import * as THREE from "three";

function buildPortalTunnel(rig) {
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

export const parts = [
  { name: "PortalTunnel", group: "tunnelGroup", build: buildPortalTunnel },
];

export const entries = {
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
};
