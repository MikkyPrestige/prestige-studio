import * as THREE from "three";
import { SOLID_LIT, SURFACE_GLOW } from "../../stage-constants.js";

// Scales the whole rig so its widest moment keeps about 7% of margin at each side of the frame.
const FIT = 0.93;

// A piano keyboard with a falling piano roll above it. One note arrives per
// beat; the key under it is pressed while it plays. The melody is a fixed
// 16-step pattern, so a frame depends only on the time.
const WHITE = 7;
const KEY_W = 0.46;
const KEY_TOP = -0.9;
const STEP = 0.55; // height of one beat in the roll
const NOTE_H = 0.46;
const POOL = 6;
const PATTERN = [0, 2, 4, 2, 5, 4, 2, 0, 1, 3, 5, 3, 6, 5, 3, 1];
const BLACK_AFTER = [0, 1, 3, 4, 5]; // a black key sits after these white keys
// Wide video has room for two octaves, and a melody that uses both.
const WIDE_WHITE = WHITE * 2;
const WIDE_PATTERN = [0, 9, 4, 11, 5, 11, 4, 2, 8, 3, 12, 3, 13, 5, 10, 8];
const WIDE_AHEAD = 4; // notes further off than this would cross the title

const laneX = (lane, count = WHITE) => (lane - (count - 1) / 2) * KEY_W;

function buildKeyboardRoll(rig) {
  rig.keysGroup.visible = false;
  rig.keysGroup.scale.setScalar(FIT);
  rig.keysGroup.position.y = 0.35; // keeps the keys clear of a caption in the lower part of the frame
  const g = rig.keysGroup;
  const whites = [];
  for (let i = 0; i < WIDE_WHITE; i++) {
    const geo = new THREE.BoxGeometry(KEY_W - 0.04, 1.5, 0.16);
    const key = new THREE.Mesh(geo, rig.obsidianMat);
    key.add(rig.barEdges(geo));
    // pivot at the back edge so a pressed key tilts down at the front
    const pivot = new THREE.Group();
    key.position.set(0, -0.75, 0);
    pivot.add(key);
    pivot.position.set(laneX(i), KEY_TOP, 0);
    g.add(pivot);
    whites.push({ pivot, key });
  }
  const blacks = [];
  for (const i of [...BLACK_AFTER, ...BLACK_AFTER.map((b) => b + WHITE)]) {
    const geo = new THREE.BoxGeometry(0.26, 0.9, 0.2);
    const key = new THREE.Mesh(geo, rig.obsidianMat);
    key.add(rig.bodyEdges(geo));
    key.position.set(laneX(i) + KEY_W / 2, KEY_TOP - 0.45, 0.1);
    g.add(key);
    blacks.push({ key, after: i });
  }
  const notes = [];
  for (let j = 0; j < POOL; j++) {
    const geo = new THREE.BoxGeometry(KEY_W - 0.1, NOTE_H, 0.12);
    const note = new THREE.Mesh(geo, rig.tintMat(SURFACE_GLOW));
    g.add(note);
    notes.push(note);
  }
  // a thin rail at the top of the keys
  const railGeo = new THREE.BoxGeometry(WHITE * KEY_W + 0.1, 0.08, 0.2);
  const rail = new THREE.Mesh(railGeo, rig.obsidianMat);
  rail.add(rig.bodyEdges(railGeo));
  rail.position.set(0, KEY_TOP + 0.04, 0.02);
  g.add(rail);
  rig.keys = { whites, blacks, rail, notes };
}

export const parts = [{ name: "KeyboardRoll", group: "keysGroup", build: buildKeyboardRoll }];

export const entries = {
  KEYBOARD_ROLL: {
    category: "music",
    summary: "A piano keyboard with a piano roll falling onto it. One note lands per beat, the key under it is pressed and lights up, and the notes widen with the loudness. A fixed 16-step melody, so it is the same on every pass.",
    params: ["bpm: 40 to 200 (default 96)"],
    keys: ["bpm"],
    update(rig, { t, time, energyAt, params }) {
      rig.keysGroup.visible = true;
      const bpm = Math.min(200, Math.max(40, Number(params.bpm) || 96));
      const beatNo = t * (bpm / 60);
      const whole = Math.floor(beatNo);
      const since = beatNo - whole;
      const gain = energyAt ? 0.85 + 0.35 * energyAt(time) : 1;
      const count = rig.wide ? WIDE_WHITE : WHITE;
      const pattern = rig.wide ? WIDE_PATTERN : PATTERN;
      const pressed = pattern[whole % pattern.length];
      rig.keys.rail.scale.x = (count * KEY_W + 0.1) / (WHITE * KEY_W + 0.1);
      rig.keys.blacks.forEach(({ key, after }) => {
        key.visible = after < count - 1;
        key.position.x = laneX(after, count) + KEY_W / 2;
      });
      rig.keys.whites.forEach(({ pivot, key }, i) => {
        pivot.visible = i < count;
        pivot.position.x = laneX(i, count);
        const on = i === pressed;
        key.material = on ? rig.tintMat(SOLID_LIT) : rig.obsidianMat;
        pivot.rotation.x = on ? -0.1 * (1 - since * 0.5) : 0;
      });
      rig.keys.notes.forEach((note, j) => {
        const k = whole + j;
        const ahead = k - beatNo; // beats until this note lands (negative while it is playing)
        const h = ahead < 0 ? NOTE_H * (1 + ahead) : NOTE_H; // a playing note is eaten by its key
        note.visible = h > 0.02 && !(rig.wide && ahead > WIDE_AHEAD);
        note.scale.set(gain, Math.max(0.01, h / NOTE_H), 1);
        note.position.set(laneX(pattern[k % pattern.length], count), KEY_TOP + h / 2 + Math.max(0, ahead) * STEP, 0.02);
        note.material = ahead < 1 ? rig.tintMat(SOLID_LIT) : rig.tintMat(SURFACE_GLOW);
      });
    },
  },
};
