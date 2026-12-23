/**
 * Retro low-poly toy models for each car, built from simple shapes. Every model
 * faces +z, sits on y = 0 and is about 2 m wide and 3 m long, whatever the
 * animal: size never changes squash power, so it never changes the hitbox.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { contact } from "./lighting";
import type { CarDef } from "./cars";

export interface CarModel {
  root: THREE.Group;
  /** Everything but the shadow: scaled flat when squashed. */
  body: THREE.Group;
  wheels: THREE.Object3D[];
  wings: THREE.Object3D[];
  flame: THREE.Object3D;
  shadow: THREE.Mesh;
}

const matCache = new Map<number, THREE.MeshLambertMaterial>();
export function mat(color: number): THREE.MeshLambertMaterial {
  let m = matCache.get(color);
  if (!m) {
    // Flat shading: every polygon one solid colour, for the retro look.
    m = new THREE.MeshLambertMaterial({ color, flatShading: true });
    matCache.set(color, m);
  }
  return m;
}

type Point = [number, number, number];
const box = new THREE.BoxGeometry();
const bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.2);
const oval = new THREE.SphereGeometry(0.5, 12, 8);
const bead = new THREE.SphereGeometry(0.5, 8, 6);
const barrel = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const cone = new THREE.ConeGeometry(0.5, 1, 8);
const paint = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const ink = 0x192033;
const cream = 0xfff8d9;
const gold = 0xffbe39;
const silver = 0xc7e2f2;

// Bake local transforms and paint into one draw per independently moving piece.
// Every copy of a car uses the same geometry, even when its wheels spin separately.
class Parts {
  private pieces: THREE.BufferGeometry[] = [];

  add(shape: THREE.BufferGeometry, color: number, pos: Point, scale: Point, rot: Point = [0, 0, 0]): void {
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    g.scale(...scale).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))).translate(...pos);
    const c = new THREE.Color(color);
    const colors = new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", colors);
    this.pieces.push(g);
  }

  finish(): THREE.BufferGeometry {
    const g = mergeGeometries(this.pieces);
    g.deleteAttribute("uv");
    return g;
  }
}

function eyes(p: Parts, y: number, z: number, x: number, size = 0.36): void {
  for (const s of [-1, 1]) {
    const cx = s * x;
    p.add(oval, 0xfffefa, [cx, y, z], [size, size * 1.08, size * 0.8]);
    p.add(bead, ink, [cx, y, z + 0.34 * size], [size * 0.66, size * 0.8, size * 0.36]);
    p.add(bead, 0xffffff, [cx - size * 0.08, y + size * 0.14, z + 0.49 * size], [size * 0.23, size * 0.23, size * 0.1]);
  }
}

function smile(p: Parts, y: number, z: number, width: number): void {
  for (const s of [-1, 1]) {
    p.add(bevel, ink, [s * width * 0.22, y, z], [width * 0.55, 0.049, 0.055], [0, s * 0.24, s * 0.34]);
  }
}

function makeWheel(tread: boolean): THREE.BufferGeometry {
  const p = new Parts();
  const across: Point = [0, 0, Math.PI / 2];
  const width = tread ? 0.46 : 0.36;
  p.add(barrel, 0x252739, [0, 0, 0], [tread ? 0.77 : 0.84, width, tread ? 0.77 : 0.84], across);
  if (tread) {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      p.add(box, 0x323140, [0, 0.38 * Math.cos(a), 0.38 * Math.sin(a)], [0.48, 0.08, 0.105], [a, 0, 0]);
    }
  }
  p.add(barrel, silver, [0, 0, 0], [0.55, width + 0.026, 0.55], across);
  p.add(barrel, ink, [0, 0, 0], [0.41, width + 0.054, 0.41], across);
  p.add(barrel, gold, [0, 0, 0], [0.23, width + 0.086, 0.23], across);
  return p.finish();
}

const tire = makeWheel(false);
const truckTire = makeWheel(true);

function sculpt(def: CarDef) {
  const { body: c, accent: a, dark: d } = def.colors;
  const p = new Parts();
  const wings: THREE.BufferGeometry[] = [];
  let radiusScale = 0.84;
  const truck = def.id === "monster";
  const deck = truck ? 1.35 : 0.5;
  // A darker sill, inset brake lights and short exhaust tips read from the chase camera.
  p.add(bevel, ink, [0, deck, 0], [1.67, 0.33, 2.85]);
  p.add(bevel, d, [0, deck + 0.17, 0], [1.78, 0.26, 2.91]);
  for (const s of [-1, 1]) {
    p.add(bevel, 0xff483f, [s * 0.58, deck + 0.17, -1.46], [0.37, 0.145, 0.075]);
    p.add(bevel, cream, [s * 0.58, deck + 0.15, 1.46], [0.36, 0.15, 0.075]);
    p.add(barrel, silver, [s * 0.42, deck - 0.06, -1.44], [0.18, 0.23, 0.18], [Math.PI / 2, 0, 0]);
    p.add(barrel, ink, [s * 0.42, deck - 0.06, -1.56], [0.115, 0.024, 0.115], [Math.PI / 2, 0, 0]);
  }

  switch (def.id) {
    case "flea": {
      p.add(oval, c, [0, 1.03, -0.28], [1.58, 1.25, 2.37]);
      p.add(oval, a, [0, 1.18, -0.35], [1.38, 1.05, 1.94]);
      p.add(oval, d, [0, 1.21, 1], [1.2, 1.1, 0.99]);
      eyes(p, 1.35, 1.4, 0.29, 0.42);
      smile(p, 1.055, 1.46, 0.49);
      for (const s of [-1, 1]) {
        // Folded jumping legs with gold knee joints and hooked feet.
        p.add(oval, c, [s * 0.84, 1.29, -0.3], [0.45, 1.38, 0.5], [-0.53, 0, -s * 0.2]);
        p.add(barrel, d, [s * 1.02, 1.27, -1], [0.19, 1.33, 0.19], [0.59, 0, s * 0.1]);
        p.add(bead, gold, [s * 0.96, 1.82, -0.64], [0.37, 0.37, 0.37]);
        p.add(bevel, a, [s * 1.08, 0.73, -1.32], [0.27, 0.19, 0.56]);
        p.add(barrel, d, [s * 0.33, 1.89, 1.02], [0.079, 0.79, 0.079], [-0.3, 0, -s * 0.5]);
        p.add(bead, gold, [s * 0.52, 2.22, 0.91], [0.21, 0.21, 0.21]);
      }
      break;
    }
    case "ladybug": {
      p.add(oval, c, [0, 1, -0.16], [2, 1.56, 2.63]);
      p.add(oval, ink, [0, 1, -0.16], [0.077, 1.62, 2.69]);
      p.add(oval, ink, [0, 1.05, 1.19], [1.24, 1.06, 0.95]);
      eyes(p, 1.22, 1.54, 0.29, 0.4);
      smile(p, 0.96, 1.64, 0.42);
      for (const s of [-1, 1]) {
        // Spots follow the curvature of the shell, including its back.
        for (const [x, y, z] of [[0.45, 1.52, 0.37], [0.68, 1.37, -0.39], [0.37, 1.32, -1.09]] as const) {
          p.add(bead, ink, [s * x, y, z], [0.48, 0.32, 0.48]);
        }
        p.add(barrel, ink, [s * 0.38, 1.68, 1.15], [0.07, 0.6, 0.07], [0, 0, -s * 0.5]);
        p.add(bead, c, [s * 0.52, 1.94, 1.15], [0.21, 0.21, 0.21]);
        const wing = new Parts();
        wing.add(oval, 0xdafaff, [s * 1.02, 0, -0.3], [2.32, 0.12, 1.47], [0, s * 0.25, 0]);
        wings.push(wing.finish());
      }
      break;
    }
    case "banana": {
      radiusScale = 0.76;
      // A single faceted, curved peel with a tapered fruit stem.
      const peel = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 12);
      const pos = peel.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const t = pos.getY(i) * 2;
        const taper = 1 - 0.69 * t ** 4;
        pos.setXYZ(i, 1.45 * pos.getX(i) * taper, 0.96 + 0.62 * t * t - pos.getZ(i) * taper, t * 1.75);
      }
      peel.computeVertexNormals();
      p.add(peel, c, [0, 0, 0], [1, 1, 1]);
      p.add(bevel, a, [0, 1.74, -1.84], [0.39, 0.55, 0.36], [-0.68, 0, 0]);
      p.add(bevel, d, [0, 1.95, -2.02], [0.38, 0.14, 0.34], [-0.68, 0, 0]);
      p.add(bead, a, [0, 1.64, 1.77], [0.32, 0.24, 0.18]);
      eyes(p, 1.49, 1.52, 0.31, 0.4);
      smile(p, 1.31, 1.63, 0.32);
      break;
    }
    case "slug": {
      radiusScale = 0.75;
      p.add(oval, c, [0, 0.85, -0.25], [1.72, 1.14, 3.07]);
      p.add(oval, c, [0, 1.05, 1.05], [1.2, 1.16, 1.29]);
      p.add(oval, a, [0, 1.05, -0.32], [0.7, 0.87, 2.75]);
      for (const s of [-1, 1]) {
        p.add(barrel, c, [s * 0.39, 1.72, 1.12], [0.2, 1.13, 0.2], [0.2, 0, -s * 0.35]);
        p.add(bead, c, [s * 0.58, 2.21, 1.2], [0.58, 0.59, 0.5]);
        for (const z of [-1.03, -0.4, 0.23]) p.add(bead, a, [s * 0.62, 1.1, z], [0.26, 0.23, 0.3]);
      }
      eyes(p, 2.23, 1.35, 0.58, 0.48);
      smile(p, 1.16, 1.665, 0.52);
      break;
    }
    case "hippo": {
      p.add(oval, c, [0, 1.08, -0.35], [2.1, 1.55, 2.49]);
      p.add(bevel, c, [0, 1.24, 0.85], [1.77, 1.37, 1.33]);
      p.add(oval, a, [0, 1.09, 1.55], [1.95, 0.83, 1.12]);
      for (const s of [-1, 1]) {
        p.add(bead, d, [s * 0.42, 1.25, 2], [0.21, 0.15, 0.13]);
        p.add(bevel, cream, [s * 0.47, 0.78, 1.91], [0.26, 0.35, 0.19]);
        p.add(bead, c, [s * 0.69, 1.96, 0.56], [0.49, 0.56, 0.31]);
        p.add(bead, a, [s * 0.69, 2, 0.66], [0.31, 0.35, 0.16]);
      }
      eyes(p, 1.74, 1.41, 0.45, 0.4);
      break;
    }
    case "fairy": {
      p.add(oval, c, [0, 0.9, -0.05], [1.82, 1.04, 2.98]);
      p.add(oval, d, [0, 1.23, 0.24], [1.04, 0.54, 1.35]);
      p.add(oval, 0xffd5ad, [0, 1.76, 0.57], [1.04, 1, 0.95]);
      p.add(oval, 0xb94969, [0, 1.94, 0.39], [1.18, 1.06, 1.02]);
      p.add(oval, 0xdf5871, [0, 2.23, 0.04], [0.69, 0.68, 0.72]);
      eyes(p, 1.79, 0.99, 0.205, 0.24);
      smile(p, 1.59, 1, 0.24);
      for (const x of [-0.24, 0, 0.24]) {
        p.add(cone, gold, [x, 2.48, 0.65], [0.31, x === 0 ? 0.56 : 0.36, 0.29], [0, 0, -x]);
      }
      for (const s of [-1, 1]) {
        const wing = new Parts();
        // Two pairs of jewel wings with contrasting rims, visible from both sides.
        for (const upper of [true, false]) {
          const w = upper ? 1.93 : 1.37;
          const loc: Point = [s * (upper ? 0.81 : 0.73), upper ? 0.56 : -0.25, 0];
          const rot: Point = [0, s * 0.42, s * (upper ? 0.65 : -0.39)];
          wing.add(oval, 0x4b9ec9, loc, [w, 0.87, 0.13], rot);
          wing.add(oval, a, loc, [w * 0.86, 0.67, 0.18], rot);
        }
        wings.push(wing.finish());
      }
      break;
    }
    case "monster": {
      radiusScale = 1.6;
      p.add(bevel, c, [0, 1.79, 0], [1.99, 0.68, 2.97]);
      p.add(bevel, d, [0, 2.26, -0.12], [1.63, 0.82, 1.65]);
      p.add(bevel, a, [0, 2.65, -0.12], [1.74, 0.18, 1.48]);
      p.add(bevel, 0x4484ae, [0, 2.31, -0.95], [1.23, 0.4, 0.08]);
      p.add(bevel, 0x9fd3ff, [0, 2.32, 0.69], [1.39, 0.41, 0.1]);
      p.add(bevel, ink, [0, 1.7, 1.49], [1.19, 0.29, 0.08]);
      for (let k = -2; k <= 2; k++) p.add(box, silver, [k * 0.19, 1.7, 1.54], [0.08, 0.2, 0.04]);
      for (const s of [-1, 1]) {
        p.add(box, a, [s * 0.39, 1.88, -1.5], [0.22, 0.32, 0.045]);
        p.add(barrel, silver, [s * 0.77, 2.18, -1.04], [0.16, 0.95, 0.16]);
        p.add(barrel, ink, [s * 0.77, 2.66, -1.04], [0.105, 0.04, 0.105]);
        for (const z of [-1, 1]) {
          p.add(barrel, a, [s * 0.68, 1.01, z], [0.21, 0.85, 0.21], [0, 0, s * 0.54]);
        }
        p.add(barrel, silver, [0, 0.68, s], [0.27, 2, 0.27], [0, 0, Math.PI / 2]);
      }
      eyes(p, 2.02, 1.44, 0.48, 0.34);
      break;
    }
    case "trex": {
      p.add(oval, c, [0, 1, -0.22], [1.85, 1.48, 2.5]);
      p.add(bevel, c, [0, 1.77, 0.87], [1.58, 1.41, 1.24]);
      p.add(bevel, c, [0, 1.87, 1.58], [1.46, 0.57, 0.94]);
      p.add(bevel, d, [0, 1.51, 1.6], [1.34, 0.33, 0.8]);
      p.add(bevel, a, [0, 1.25, 1.53], [1.45, 0.34, 0.99]);
      for (let k = -2; k <= 2; k++) p.add(cone, cream, [k * 0.25, 1.53, 2.02], [0.21, 0.28, 0.21], [Math.PI, 0, 0]);
      p.add(cone, c, [0, 1.16, -1.67], [0.94, 1.68, 0.76], [-1.3, 0, 0]);
      for (const s of [-1, 1]) {
        p.add(bead, d, [s * 0.41, 1.96, 2.04], [0.13, 0.11, 0.08]);
        p.add(bead, c, [s * 0.89, 1.26, 0.87], [0.26, 0.69, 0.31], [-0.68, 0, 0]);
        p.add(bead, a, [s * 0.9, 1.02, 1.16], [0.29, 0.25, 0.33]);
        for (const z of [-0.51, -0.08, 0.35]) {
          p.add(cone, d, [s * 0.43, 1.47, z], [0.41, 0.6, 0.27], [0, 0, s * 0.92]);
        }
      }
      eyes(p, 2.28, 1.43, 0.44, 0.44);
      break;
    }
    case "dragon": {
      p.add(oval, c, [0, 1.07, -0.21], [1.76, 1.27, 2.57]);
      p.add(bevel, c, [0, 1.64, 1.06], [1.29, 1.18, 1.12]);
      p.add(bevel, a, [0, 1.43, 1.66], [1.12, 0.55, 0.77]);
      p.add(cone, c, [0, 1.09, -1.56], [0.76, 1.47, 0.74], [-1.49, 0, 0]);
      for (const s of [-1, 1]) {
        p.add(bead, d, [s * 0.23, 1.52, 2.04], [0.14, 0.12, 0.07]);
        p.add(cone, cream, [s * 0.52, 2.39, 0.86], [0.37, 0.94, 0.36], [-0.55, 0, -s * 0.39]);
        const wing = new Parts();
        // Scalloped bat wings, each with a bright leading edge and three ribs.
        for (let i = 0; i < 3; i++) {
          const len = 1.7 - i * 0.28;
          const tilt = 0.56 - i * 0.48;
          const x = s * len * Math.cos(tilt) / 2;
          const y = len * Math.sin(tilt) / 2;
          wing.add(oval, d, [x, y, 0], [len, 0.81, 0.14], [0, 0, s * tilt]);
          wing.add(barrel, i === 0 ? a : c, [x, y, 0], [0.18, len, 0.18], [0, 0, s * (tilt - Math.PI / 2)]);
        }
        wings.push(wing.finish());
      }
      for (let k = 0; k < 5; k++) p.add(cone, a, [0, 1.83 - k * 0.11, 0.37 - k * 0.49], [0.35, 0.69, 0.48], [-0.36, 0, 0]);
      eyes(p, 1.96, 1.59, 0.35, 0.4);
      break;
    }
  }
  return { shell: p.finish(), wings, radiusScale };
}

const designs = new Map<CarDef, ReturnType<typeof sculpt>>();

function solid(parent: THREE.Group, geo: THREE.BufferGeometry): THREE.Mesh {
  const m = new THREE.Mesh(geo, paint);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export function buildCarModel(def: CarDef): CarModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let design = designs.get(def);
  if (!design) {
    design = sculpt(def);
    designs.set(def, design);
  }
  solid(body, design.shell);
  const wheels: THREE.Object3D[] = [];
  const truck = def.id === "monster";
  const scale = design.radiusScale;
  for (const z of [-1, 1]) {
    for (const s of [-1, 1]) {
      const wheel = solid(body, truck ? truckTire : tire);
      wheel.scale.setScalar(scale);
      wheel.position.set(s * (truck ? 1.05 : 0.95), 0.42 * scale, z);
      wheels.push(wheel);
    }
  }
  const wings = design.wings.map((geometry, i) => {
    const wing = solid(body, geometry);
    wing.position.set((i === 0 ? -1 : 1) * (def.id === "dragon" ? 0.55 : 0.3), 1.57, def.id === "ladybug" ? 0.17 : -0.22);
    wing.visible = def.id !== "ladybug";
    return wing;
  });

  const flame = new THREE.Mesh(cone, mat(0xffa21f));
  flame.position.set(0, 1, -2.2);
  flame.rotation.x = -Math.PI / 2;
  const core = new THREE.Mesh(cone, mat(0xfff1a0));
  core.position.y = 0.28;
  core.scale.set(0.55, 0.7, 0.55);
  flame.add(core);
  flame.visible = false;
  body.add(flame);

  const shadow = contact(1.45, 2.05, 0.6);
  root.add(shadow);

  return { root, body, wheels, wings, flame, shadow };
}
