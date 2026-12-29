import * as THREE from "three";
import { addPath, beatLevel, clamp01 } from "../party-kit.js";
import { ellipse } from "../stage-kit.js";
import { LIT_GLOW, SURFACE_GLOW } from "../../stage-constants.js";

// People join a circle one at a time and link up around a bright middle.
const PEOPLE = 9;
const R = 1.2;
const place = (i) => [Math.sin((i / PEOPLE) * Math.PI * 2) * R, 0.15 + Math.cos((i / PEOPLE) * Math.PI * 2) * R * 1.2];

function buildPeopleCircle(rig) {
  rig.circleGroup.visible = false;
  const g = rig.circleGroup;
  const people = Array.from({ length: PEOPLE }, (_, i) => {
    const person = new THREE.Group();
    person.position.set(...place(i), 0.05);
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), rig.tintMat(SURFACE_GLOW));
    head.position.y = 0.13;
    const body = new THREE.Mesh(new THREE.CircleGeometry(0.21, 24, 0, Math.PI), rig.tintMat(SURFACE_GLOW));
    body.position.y = -0.22;
    person.add(head, body);
    g.add(person);
    return person;
  });
  const links = Array.from({ length: PEOPLE }, (_, i) => addPath(rig, g, [place(i), place((i + 1) % PEOPLE)], 5, false, -0.05));
  const spokes = Array.from({ length: PEOPLE }, (_, i) => addPath(rig, g, [[0, 0.15], place(i)], 3, true, -0.1));
  const middle = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), rig.tintMat(LIT_GLOW));
  middle.position.set(0, 0.15, 0);
  g.add(middle);
  const halo = addPath(rig, g, ellipse(0, 0, 0.36), 5);
  rig.people = { people, links, spokes, middle, halo };
}

export const parts = [{ name: "PeopleCircle", group: "circleGroup", build: buildPeopleCircle }];

export const entries = {
  PEOPLE_CIRCLE: {
    category: "music",
    summary: "People appear one at a time round a circle and link up with each other and the light in the middle. For friends, a team or a whole community.",
    params: [],
    update(rig, ctx) {
      const { u, t } = ctx;
      rig.circleGroup.visible = true;
      const level = beatLevel(ctx);
      const { people, links, spokes, middle, halo } = rig.people;
      const joined = 1 + clamp01(u / 0.7) * PEOPLE;
      people.forEach((person, i) => {
        const p = clamp01(joined - i);
        person.visible = p > 0;
        person.scale.setScalar(Math.max(0.001, p * (1 + 0.25 * Math.sin(p * Math.PI)) + (i % 2 === Math.floor(t * 3.5) % 2 ? 0.12 * level : 0)));
        spokes[i].visible = p >= 1;
        links[i].visible = joined - i >= 2 || (i === PEOPLE - 1 && joined >= PEOPLE + 1);
      });
      middle.scale.setScalar(0.8 + 0.8 * level);
      halo.position.set(0, 0.15, 0);
      halo.scale.setScalar(1 + ((t * 1.2) % 1) * 1.6);
    },
  },
};
