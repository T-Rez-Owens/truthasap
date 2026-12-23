/** Faceted wildlife toys. Local +Z is the face, Y=0 is the road. */
import * as THREE from "three";

import type { AnimalKind } from "./critters";

export { ANIMAL_SIZE, type AnimalKind, BIOME_ANIMALS } from "./critters";

type Point = [number, number, number];
const sides = [-1, 1];
const ink = 0x211c30;
const cream = 0xffe6b2;
const white = 0xfffdf3;
const pink = 0xf78c89;
const round = new THREE.IcosahedronGeometry(0.5, 1);
// Flatten the lower shell so the belly and legs stay visible near road level.
const dome = round.clone();
const shellPoints = dome.getAttribute("position");
for (let i = 0; i < shellPoints.count; i++) {
  if (shellPoints.getY(i) < 0) shellPoints.setY(i, shellPoints.getY(i) * 0.2);
}
const block = new THREE.BoxGeometry();
const rod = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
const tip = new THREE.ConeGeometry(0.5, 1, 6);
const up = new THREE.Vector3(0, 1, 0);
const shapes = new Map<AnimalKind, THREE.BufferGeometry>();
const paint = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** Bake the pieces and their paint once per species. No line overlays on internal edges. */
function sculpt(kind: AnimalKind): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const vertex = new THREE.Vector3();
  function add(geo: THREE.BufferGeometry, color: number, center: Point, size: Point, rotation = new THREE.Quaternion()) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...center), rotation, new THREE.Vector3(...size));
    const c = new THREE.Color(color);
    const p = geo.getAttribute("position");
    for (let i = 0; i < (geo.index?.count ?? p.count); i++) {
      vertex.fromBufferAttribute(p, geo.index ? geo.index.getX(i) : i).applyMatrix4(matrix);
      positions.push(vertex.x, vertex.y, vertex.z);
      colors.push(c.r, c.g, c.b);
    }
  }
  function oval(color: number, x: number, y: number, z: number, w: number, h = w, d = w, tilt = 0, roll = 0) {
    add(round, color, [x, y, z], [w, h, d], new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, roll)));
  }
  function limb(color: number, a: Point, b: Point, width: number, tapered = false) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const length = axis.length();
    const middle = new THREE.Vector3(...a).addScaledVector(axis, 0.5);
    add(
      tapered ? tip : rod,
      color,
      middle.toArray(),
      [width, length, width],
      new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()),
    );
  }
  // The dark part wraps around the side so profiles still have an expression.
  function eyes(x: number, y: number, z: number, size: number) {
    for (const s of sides) {
      oval(white, s * x, y, z, size, size * 1.1, size);
      oval(ink, s * (x + size * 0.13), y, z + size * 0.22, size * 0.76);
      oval(white, s * (x + size * 0.21), y + size * 0.15, z + size * 0.53, size * 0.22);
    }
  }
  function legs(color: number, x: number, z: number, h: number, w: number, foot = ink) {
    for (const s of sides)
      for (const t of sides) {
        oval(color, s * x, h * 0.56, t * z, w, h * 1.05, w);
        oval(foot, s * x, w * 0.36, t * z + w * 0.14, w * 1.08, w * 0.72, w * 1.25);
      }
  }
  function muzzle(y: number, z: number, w: number, color = cream, nose = ink) {
    for (const s of sides) oval(color, s * w * 0.19, y, z, w * 0.62, w * 0.53, w * 0.6);
    oval(nose, 0, y + w * 0.14, z + w * 0.24, w * 0.38, w * 0.28, w * 0.27);
  }
  switch (kind) {
    case "turtle":
    case "seaturtle":
    case "tortoise": {
      const sea = kind === "seaturtle";
      const tall = kind === "tortoise";
      const skin = sea ? 0x57d6c7 : tall ? 0xf0ab58 : 0x93d953;
      const shell = sea ? 0x16606f : tall ? 0x80402b : 0x256038;
      const plates = sea ? 0x26a2ac : tall ? 0xc47936 : 0x60ac39;
      const y = tall ? 0.7 : 0.44;
      const h = tall ? 0.96 : sea ? 0.47 : 0.62;
      const w = tall ? 2.38 : sea ? 2.08 : 1.82;
      oval(cream, 0, y - 0.06, 0, w * 1.06, 0.39, w * 1.16);
      add(dome, shell, [0, y, 0], [w, h * 2, w * 1.12]);
      for (const i of [-1, 0, 1]) {
        oval(plates, 0, y + h * (i ? 0.73 : 0.93), i * w * 0.315, w * 0.38, h * 0.35, w * 0.3, i * 0.4);
        for (const s of sides) oval(plates, s * w * 0.34, y + h * (i ? 0.4 : 0.62), i * w * 0.26, w * 0.26, h * 0.55, w * 0.25);
      }
      if (sea)
        for (const s of sides) {
          oval(skin, 1.18 * s, 0.16, 0.48, 1.29, 0.25, 0.59, 0, -s * 0.16);
          oval(skin, 0.82 * s, 0.2, -0.84, 0.66, 0.22, 0.54);
        }
      else legs(skin, w * 0.34, w * 0.32, y + 0.15, tall ? 0.49 : 0.38, skin);
      const z = w * 0.56;
      oval(skin, 0, y + 0.08, z, 0.81, 0.68, 0.95);
      oval(cream, 0, y - 0.04, z + 0.28, 0.61, 0.31, 0.43);
      eyes(0.27, y + 0.23, z + 0.27, 0.23);
      break;
    }
    case "deer": {
      const fur = 0xc76829;
      oval(fur, 0, 1.39, 0, 0.97, 0.97, 1.97);
      legs(0x9d4829, 0.29, 0.61, 1.36, 0.23);
      oval(white, 0, 1.62, -0.91, 0.38, 0.49, 0.27, -0.49);
      oval(fur, 0, 1.92, 0.77, 0.59, 1.4, 0.68, 0.38);
      oval(fur, 0, 2.45, 1.04, 0.91, 0.89, 1.06);
      for (const s of sides) {
        oval(fur, 0.55 * s, 2.72, 0.92, 0.29, 0.65, 0.23, 0, -s * 0.87);
        limb(0x67341f, [s * 0.19, 2.71, 0.97], [s * 0.55, 3.57, 0.78], 0.12);
        limb(0x67341f, [s * 0.33, 3.04, 0.9], [s * 0.89, 3.35, 0.94], 0.13, true);
        limb(0x67341f, [s * 0.41, 3.18, 0.86], [s * 0.21, 3.57, 1], 0.11, true);
        for (const z of [-0.5, -0.09, 0.31]) oval(cream, s * 0.41, 1.51, z, 0.17);
      }
      muzzle(2.33, 1.5, 0.59);
      eyes(0.29, 2.57, 1.35, 0.23);
      break;
    }
    case "beaver":
    case "hedgehog": {
      const spiny = kind === "hedgehog";
      oval(0x773b23, 0, 0.59, -0.08, 1.36, 1.1, 1.54);
      legs(0x733920, 0.39, 0.41, 0.39, 0.26, 0x48251f);
      if (spiny) {
        for (const z of [-0.55, -0.18, 0.2])
          for (let i = -2; i <= 2; i++) {
            const a = i * 0.63;
            limb(
              i % 2 ? 0x9b5432 : 0x572838,
              [0.47 * Math.sin(a), 0.55 + 0.36 * Math.cos(a), z],
              [0.93 * Math.sin(a), 0.56 + 0.88 * Math.cos(a), z - 0.46],
              0.4,
              true,
            );
          }
      } else {
        oval(0x492638, 0, 0.23, -1.08, 0.76, 0.21, 1.27, 0.13);
        for (const s of sides) add(block, white, [0.086 * s, 0.48, 1.2], [0.15, 0.31, 0.11]);
      }
      const fur = spiny ? 0xeeb56e : 0xa45129;
      oval(fur, 0, 0.68, 0.66, 1.09, 0.94, 0.88);
      for (const s of sides) oval(fur, s * 0.44, 1.02, 0.58, 0.29, 0.32, 0.2);
      eyes(0.29, 0.85, 0.99, 0.22);
      muzzle(0.65, 1.1, spiny ? 0.47 : 0.69);
      break;
    }
    case "frog":
    case "toad":
    case "bullfrog": {
      const bull = kind === "bullfrog";
      const toad = kind === "toad";
      const skin = bull ? 0x7ca82b : toad ? 0xcc7431 : 0x47c64e;
      const shade = bull ? 0x486014 : toad ? 0x874225 : 0x148042;
      oval(shade, 0, 1.11, -0.28, 3.32, 2.09, 3.3);
      oval(skin, 0, 1.49, 0.66, 3.39, 1.78, 2.27);
      oval(bull ? 0xffc538 : cream, 0, 0.81, 1.21, 2.24, bull ? 1.55 : 1.19, bull ? 1.96 : 1.35);
      oval(0x64263c, 0, 1.42, 1.79, 1.31, 0.23, 0.27);
      for (const s of sides) {
        oval(skin, s, 2.25, 0.94, 1.1);
        oval(skin, s * 1.56, 0.65, -0.61, 1.28, 1.3, 2.08, -0.33);
        oval(skin, s * 1.2, 0.64, 1.04, 0.59, 1.25, 0.74, -0.41);
        for (const i of [-1, 0, 1]) oval(skin, s * (1.21 + i * 0.23), 0.14, 1.53, 0.29, 0.28, 0.81);
        oval(toad ? 0xffb044 : pink, s * 1.04, 1.55, 1.53, 0.48, 0.25, 0.22);
        if (toad) for (const z of [-1, -0.42, 0.15]) oval(0xffac4b, s * 0.65, z === -1 ? 1.9 : 2.11, z, 0.48);
        if (bull) oval(0xffbb28, s * 1.5, 1.61, 0.35, 0.57, 0.85, 0.83);
      }
      eyes(1, 2.34, 1.27, 0.82);
      break;
    }
    case "crab":
      oval(0xf64b28, 0, 0.59, 0, 1.94, 0.84, 1.28);
      oval(0xffb14c, 0, 0.44, 0.32, 1.54, 0.41, 0.75);
      for (const s of sides) {
        for (const z of [-0.54, -0.15, 0.24]) {
          limb(0xed3923, [s * 0.63, 0.48, z], [s * 1.24, 0.34, z], 0.16);
          limb(0xb22e2c, [s * 1.24, 0.39, z], [s * 1.4, 0, z], 0.18, true);
        }
        limb(0xcf3033, [s * 0.61, 0.57, 0.3], [s * 1.14, 0.85, 0.74], 0.24);
        oval(0xff4529, s * 1.16, 0.89, 0.79, 0.71, 0.61, 0.56);
        for (const offset of [-1, 1])
          limb(0xff6033, [s * 1.16 + offset * 0.17, 0.98, 0.82], [s * 1.16 + offset * 0.24, 1.52, 1], 0.36, true);
        limb(0xd53222, [s * 0.32, 0.92, 0.29], [s * 0.34, 1.26, 0.36], 0.17);
      }
      eyes(0.34, 1.31, 0.39, 0.32);
      break;
    case "seal":
    case "sealion": {
      const big = kind === "sealion";
      const fur = big ? 0x8b4b33 : 0x7295b9;
      const y = big ? 2.65 : 0.81;
      const z = big ? 0.84 : 1;
      const w = big ? 1.74 : 1.14;
      oval(fur, 0, big ? 1.26 : 0.55, -0.13, w * 1.31, big ? 2.55 : 1.08, big ? 2.89 : 2.52);
      oval(fur, 0, big ? 0.62 : 0.39, -1.03, w * 0.78, big ? 0.94 : 0.66, 1.08);
      oval(fur, 0, y, z, w, w * 0.93, w * 0.95);
      for (const s of sides) {
        oval(fur, s * w * 0.67, big ? 0.41 : 0.22, 0.47, w * 0.78, w * 0.16, w * 0.46, 0, -s * 0.24);
        oval(fur, s * w * 0.27, 0.34, -1.57, w * 0.56, 0.32, w * 0.66, 0.31);
        for (const k of [-1, 1])
          limb(
            white,
            [s * w * 0.12, y - w * 0.1, z + w * 0.55],
            [s * w * 0.7, y + w * (k * 0.082 - 0.12), z + w * 0.58],
            w * 0.029,
          );
      }
      eyes(w * 0.28, y + w * 0.1, z + w * 0.36, w * 0.22);
      muzzle(y - w * 0.11, z + w * 0.45, w * 0.71, big ? cream : 0xddeaff);
      break;
    }
    case "sheep":
      legs(ink, 0.43, 0.53, 0.99, 0.24);
      oval(white, 0, 1.22, 0, 1.79, 1.46, 2.06);
      for (const s of sides) {
        for (const z of [-0.56, 0, 0.56]) oval(white, s * 0.55, 1.42, z, 0.89, 0.96, 0.94);
        oval(ink, s * 0.56, 1.61, 1, 0.58, 0.23, 0.23, 0, -s * 0.45);
      }
      oval(ink, 0, 1.39, 1.02, 1.04, 1.03, 0.87);
      oval(white, 0, 1.86, 1.05, 0.94, 0.49, 0.78);
      eyes(0.27, 1.48, 1.36, 0.24);
      muzzle(1.21, 1.43, 0.57, 0x7d5961, pink);
      break;
    case "bunny":
    case "kangaroo": {
      const roo = kind === "kangaroo";
      const fur = roo ? 0xd47d36 : white;
      const y = roo ? 3.07 : 2.56;
      oval(fur, 0, 1.5, -0.31, roo ? 1.99 : 2.59, roo ? 2.93 : 2.46, 2.52, 0.31);
      oval(roo ? cream : 0xffe1df, 0, 1.43, 0.61, 1.37, 1.55, 0.86);
      oval(fur, 0, y, 0.61, roo ? 1.53 : 2.14, 1.75, 1.76);
      if (roo) limb(fur, [0, 0.87, -0.66], [0, 0.09, -2.86], 1.03, true);
      else oval(white, 0, 1.22, -1.59, 0.91);
      for (const s of sides) {
        const h = roo ? 1.02 : 2;
        const ey = y + 0.48 + h * 0.42;
        oval(fur, s * 0.62, ey, 0.46, 0.58, h, 0.47, 0, -s * 0.28);
        oval(pink, s * 0.62, ey, 0.61, 0.34, h * 0.79, 0.24, 0, -s * 0.28);
        oval(fur, s * 0.94, 0.81, -0.19, 1.13, 1.57, 1.68);
        oval(fur, s * 0.91, 0.3, 0.67, 0.86, 0.6, 1.91);
        oval(fur, s * 0.76, 1.59, 0.89, 0.51, 1.08, 0.52, -0.59, -s * 0.27);
      }
      eyes(roo ? 0.44 : 0.59, y + 0.11, 1.28, 0.46);
      muzzle(y - 0.23, 1.45, 1.14, roo ? cream : white, roo ? ink : pink);
      break;
    }
    case "snail":
      oval(0xe0bd4a, 0, 0.31, 0, 1.04, 0.62, 2.87);
      oval(0xffde6b, 0, 0.61, 0.98, 0.92, 0.92, 0.86);
      oval(0xb0442e, 0, 1, -0.28, 1.49, 1.73, 1.68);
      for (const s of sides) {
        limb(0xe6bd3c, [s * 0.24, 0.88, 1], [s * 0.4, 1.44, 1.25], 0.13);
        // A gold spiral winding across each side of the shell.
        const spiral = (a: number): Point => [
          s * (0.766 - 0.0024 * a * a),
          1 + Math.sin(a) * 0.064 * a,
          -0.28 + Math.cos(a) * 0.064 * a,
        ];
        for (let i = 0; i < 21; i++) limb(0xffb03e, spiral(i * 0.46), spiral(i * 0.46 + 0.51), 0.135);
      }
      eyes(0.4, 1.49, 1.25, 0.33);
      break;
    case "alligator": {
      const skin = 0x458345;
      oval(skin, 0, 0.5, 0, 1.38, 0.79, 3.26);
      limb(skin, [0, 0.45, -0.97], [0, 0.2, -3.35], 0.76, true);
      legs(skin, 0.57, 0.9, 0.52, 0.31, 0x215835);
      for (let i = -3; i <= 2; i++) {
        const a = i * 0.43;
        limb(0x22492f, [0, 0.71, a], [0, 1.18, a - 0.21], 0.33, true);
      }
      oval(skin, 0, 0.69, 1.38, 1.12, 0.78, 1.12);
      oval(cream, 0, 0.32, 2.14, 1.04, 0.37, 1.88);
      oval(0x589b47, 0, 0.55, 2.14, 1.07, 0.47, 1.89);
      for (const s of sides) {
        oval(ink, s * 0.23, 0.71, 2.68, 0.16);
        for (const a of [1.82, 2.19, 2.56]) limb(white, [s * 0.46, 0.49, a], [s * 0.49, 0.23, a], 0.18, true);
      }
      eyes(0.37, 0.91, 1.63, 0.36);
      break;
    }
    case "salamander": {
      // Fire salamander, with a low belly, splayed toes and a curling spotted tail.
      const skin = 0x32233f, ember = 0xff801c, gold = 0xffd23e;
      oval(skin, 0, 0.39, -0.05, 0.98, 0.68, 1.97);
      oval(skin, 0, 0.54, 0.88, 1.34, 0.87, 1.1);
      oval(ember, 0, 0.36, 1.06, 1.15, 0.42, 0.81);
      oval(ink, 0, 0.47, 1.42, 0.48, 0.075, 0.09);
      for (const s of sides) {
        for (const z of [-0.57, 0.48]) {
          limb(skin, [s * 0.31, 0.39, z], [s * 0.73, 0.13, z - 0.1], 0.24);
          for (const toe of [-1, 0, 1])
            oval(ember, s * (0.78 + toe * 0.1), 0.08, z, 0.13, 0.14, 0.32);
        }
        oval(gold, s * 0.4, 0.82, 0.83, 0.46, 0.38, 0.43);
        for (const z of [-0.68, -0.31, 0.07, 0.41])
          oval(z < 0 ? gold : ember, s * 0.32, 0.59 - z * z * 0.24, z, 0.32, 0.21, 0.29);
      }
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        oval(i % 3 === 1 ? ember : skin, 0.69 * t * t, 0.28 - 0.16 * t, -0.72 - 1.13 * t, 0.55 - 0.39 * t, 0.44 - 0.31 * t, 0.44 - 0.21 * t);
      }
      eyes(0.41, 0.8, 1.07, 0.36);
      break;
    }
    case "tapir":
      oval(ink, 0, 1.19, 0, 1.52, 1.44, 2.39);
      oval(white, 0, 1.26, -0.16, 1.61, 1.45, 1.44);
      legs(ink, 0.47, 0.71, 0.91, 0.37);
      oval(ink, 0, 1.47, 1.14, 1.18, 1.06, 1.24);
      for (const s of sides) {
        oval(white, s * 0.44, 1.95, 0.91, 0.34, 0.43, 0.23);
        oval(ink, s * 0.44, 1.92, 0.95, 0.27, 0.34, 0.24);
      }
      oval(0x423646, 0, 1.31, 1.69, 0.5, 0.95, 0.51, -0.46);
      oval(0x966268, 0, 0.94, 1.87, 0.44, 0.26, 0.29);
      eyes(0.39, 1.61, 1.5, 0.25);
      break;
    case "gorilla":
      oval(0x343046, 0, 1.91, -0.16, 3.3, 2.91, 2.46);
      oval(0x81606a, 0, 1.87, 0.84, 2.14, 1.86, 0.59);
      oval(ink, 0, 3.13, 0.51, 1.97, 1.76, 1.89);
      oval(0x976e62, 0, 3.09, 1.24, 1.63, 1.15, 0.72);
      for (const s of sides) {
        oval(0x494158, s * 1.57, 1.64, 0.37, 1.2, 2.67, 1.26, -0.26, s * 0.13);
        oval(ink, s * 1.78, 0.49, 0.73, 1.09, 1.01, 1.15);
        oval(ink, s * 0.71, 0.53, -0.14, 0.91, 1.09, 1.33);
        oval(0x60434c, s * 0.96, 3.11, 0.7, 0.54);
      }
      eyes(0.43, 3.32, 1.5, 0.42);
      muzzle(2.93, 1.56, 1.35, 0xb5816b);
      break;
    case "armadillo":
      legs(0x7c4d45, 0.45, 0.54, 0.52, 0.24);
      limb(0x895435, [0, 0.45, -0.57], [0, 0.12, -1.71], 0.35, true);
      for (const i of [-2, -1, 0, 1, 2])
        oval(i % 2 ? 0x8f4f36 : 0xc17c4d, 0, 0.7, i * 0.32, 1.53 - 0.1 * Math.abs(i), 1.11 - 0.11 * Math.abs(i), 0.64);
      oval(0xffb875, 0, 0.52, 1, 0.84, 0.63, 1.09);
      for (const s of sides) oval(0xe38262, s * 0.29, 0.92, 0.82, 0.19, 0.56, 0.2, 0, -s * 0.46);
      oval(ink, 0, 0.47, 1.53, 0.22);
      eyes(0.27, 0.64, 1.24, 0.2);
      break;
    case "dragonling":
    case "dragon": {
      // A round hatchling crosses the road. A larger, darker dragon guards the jumps.
      const small = kind === "dragonling";
      const scales = small ? 0xff6927 : 0xa52641;
      const ridge = small ? 0x95253c : 0x532443;
      const gold = 0xffb92e;
      oval(scales, 0, 1.21, -0.16, 2.18, 2.1, 2.44);
      oval(gold, 0, 1.19, 0.59, 1.53, 1.78, 1.15);
      oval(scales, 0, 2.16, 0.73, 2.12, 1.71, 1.81);
      oval(cream, 0, 1.78, 1.68, 1.47, 0.44, 1.02);
      oval(scales, 0, 2.04, 1.64, 1.61, 0.71, 1.18);
      for (const s of sides) {
        oval(ink, s * 0.38, 2.22, 2.08, 0.17);
        oval(scales, s * 0.72, 0.48, -0.31, 0.95, 1.03, 1.12);
        oval(ridge, s * 0.82, 0.24, 0.16, 0.84, 0.47, 1.14);
        for (const toe of [-1, 0, 1]) oval(cream, s * 0.82 + toe * 0.21, 0.17, 0.6, 0.18, 0.22, 0.37);
        oval(scales, s * 0.83, 1.2, 0.75, 0.52, 0.55, 1.01, 0.42);
        limb(cream, [s * 0.58, 2.66, 0.59], [s * 0.98, small ? 3.22 : 3.58, 0], 0.45, true);
        limb(ridge, [s * 0.83, 2.26, 0.58], [s * 1.41, 2.7, 0.08], 0.47, true);
        // Double-sided folded membranes with dark finger bones and gold tips.
        const wrist: Point = [s * 1.42, 2.61, -0.86];
        const wing: Point[] = [[s * 0.66, 1.57, -0.38], [s * 0.98, 1.12, -1.56],
          [s * 1.26, 1.62, -1.51], [s * 1.79, 1.34, -1.95],
          [s * 1.92, 1.88, -1.65], [s * 2.41, 1.72, -1.9], [s * 2.13, 2.36, -1.25]];
        for (let i = 1; i < wing.length; i++) {
          const a = wing[i - 1]!, b = wing[i]!;
          positions.push(...wrist, ...a, ...b, ...wrist, ...b, ...a);
          const c = new THREE.Color(i % 2 ? 0xff8621 : 0xffb82b);
          for (let j = 0; j < 6; j++) colors.push(c.r, c.g, c.b);
          if (i % 2) limb(ridge, wrist, b, 0.087);
        }
        limb(ridge, wing[0]!, wrist, 0.18);
        limb(ridge, wrist, wing[6]!, 0.15);
        limb(ridge, wing[6]!, wing[5]!, 0.12);
        oval(gold, ...wrist, 0.26);
      }
      limb(scales, [0, 0.87, -0.93], [0.38, 0.45, -2.56], 1.1, true);
      for (let i = 0; i < 4; i++) {
        const y = 2.16 - i * 0.39, z = -0.62 - i * 0.45;
        limb(gold, [0, y - 0.48, z], [0, y + 0.38, z - 0.27], 0.53, true);
      }
      oval(0xff651f, 0.39, 0.6, -2.48, 0.46, 0.7, 0.46, -0.36);
      limb(gold, [0.39, 0.61, -2.48], [0.39, 1.23, -2.88], 0.41, true);
      eyes(0.61, 2.48, 1.33, small ? 0.66 : 0.55);
      if (small) for (let i = 0; i < positions.length; i++) positions[i]! *= 0.53;
      break;
    }
    case "penguin":
      oval(ink, 0, 0.89, 0, 1.28, 1.67, 1.05);
      oval(white, 0, 0.83, 0.29, 1.07, 1.38, 0.73);
      oval(ink, 0, 1.6, 0.06, 1.16, 1.06, 1.01);
      for (const s of sides) {
        oval(white, s * 0.21, 1.59, 0.39, 0.53, 0.67, 0.41);
        oval(ink, s * 0.66, 0.9, 0, 0.32, 1.08, 0.45, 0, s * 0.46);
        oval(0xff9125, s * 0.29, 0.12, 0.17, 0.48, 0.24, 0.73);
      }
      limb(0xff8f14, [0, 1.48, 0.48], [0, 1.41, 0.92], 0.37, true);
      eyes(0.26, 1.67, 0.55, 0.24);
      break;
    case "polarbear":
      oval(0xe6eefc, 0, 1.77, 0, 2.86, 2.59, 3.74);
      legs(0xe6eefc, 0.89, 1.11, 1.59, 0.87, white);
      oval(white, 0, 2.46, 1.64, 2.19, 1.95, 2.01);
      for (const s of sides) {
        oval(white, s * 0.78, 3.17, 1.55, 0.71, 0.74, 0.53);
        oval(0x928ea7, s * 0.78, 3.17, 1.76, 0.41, 0.44, 0.25);
      }
      eyes(0.59, 2.63, 2.4, 0.37);
      muzzle(2.26, 2.58, 1.37, 0xd5dded);
      break;
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  result.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  result.computeVertexNormals();
  return result;
}

export function buildAnimal(kind: AnimalKind): THREE.Group {
  let geometry = shapes.get(kind);
  if (!geometry) {
    geometry = sculpt(kind);
    shapes.set(kind, geometry);
  }
  const group = new THREE.Group();
  const model = new THREE.Mesh(geometry, paint);
  model.castShadow = true;
  group.add(model);
  return group;
}
