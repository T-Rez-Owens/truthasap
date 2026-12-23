/**
 * Retro low-poly toy models for each car, built from simple shapes. Every model
 * faces +z, sits on y = 0 and is about 2 m wide and 3 m long, whatever the
 * animal: size never changes squash power, so it never changes the hitbox.
 */
import * as THREE from "three";

import type { CarDef } from "./cars";

export interface CarModel {
  root: THREE.Group;
  /** Everything but the shadow: scaled flat when squashed. */
  body: THREE.Group;
  wheels: THREE.Object3D[];
  wings: THREE.Object3D[];
  flame: THREE.Object3D;
}

const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 7, 5),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  cone: new THREE.ConeGeometry(0.5, 1, 5),
  wheel: new THREE.CylinderGeometry(0.42, 0.42, 0.34, 7),
};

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

function part(
  parent: THREE.Object3D,
  g: THREE.BufferGeometry,
  color: number,
  pos: [number, number, number],
  scale: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(...pos);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}

function eyes(body: THREE.Group, y: number, z: number, spread: number, size = 0.32): void {
  for (const s of [-1, 1]) {
    part(body, geo.sphere, 0xffffff, [s * spread, y, z], [size, size, size]);
    part(body, geo.sphere, 0x111111, [s * spread, y + 0.02, z + size * 0.38], [size * 0.5, size * 0.5, size * 0.5]);
  }
}

function wheelsAt(body: THREE.Group, list: THREE.Object3D[], r = 1, y = 0.42, w = 0.95, front = 0.95, back = -0.95): void {
  for (const z of [front, back]) {
    for (const s of [-1, 1]) {
      const wh = part(body, geo.wheel, 0x222222, [s * w, y * r, z], [r, r, r], [0, 0, Math.PI / 2]);
      part(wh, geo.cyl, 0xbbbbbb, [0, 0, 0], [0.45, 1.05, 0.45]);
      list.push(wh);
    }
  }
}

export function buildCarModel(def: CarDef): CarModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wheels: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];
  const { body: c, accent: a, dark: d } = def.colors;

  switch (def.id) {
    case "flea": {
      part(body, geo.sphere, c, [0, 0.95, -0.1], [1.5, 1.1, 2.4]);
      part(body, geo.sphere, d, [0, 1.15, 1.05], [0.9, 0.8, 0.8]);
      eyes(body, 1.35, 1.35, 0.25, 0.26);
      for (const s of [-1, 1]) {
        // Big spring legs at the back.
        part(body, geo.cyl, a, [s * 0.85, 1.1, -0.9], [0.2, 1.4, 0.2], [0.7, 0, s * 0.3]);
        part(body, geo.cyl, d, [s * 0.25, 1.75, 1.35], [0.05, 0.8, 0.05], [0.5, 0, s * 0.4]);
      }
      wheelsAt(body, wheels, 0.8);
      break;
    }
    case "ladybug": {
      part(body, geo.sphere, c, [0, 0.95, 0], [1.9, 1.2, 2.6]);
      part(body, geo.box, 0x111111, [0, 1.25, 0], [0.06, 0.6, 2.5]);
      for (const [x, z] of [[-0.5, 0.5], [0.5, 0.5], [-0.55, -0.5], [0.55, -0.5], [0, -0.95]] as const) {
        part(body, geo.sphere, 0x111111, [x, 1.45, z], [0.38, 0.18, 0.38]);
      }
      part(body, geo.sphere, 0x111111, [0, 1.0, 1.3], [1.0, 0.8, 0.7]);
      eyes(body, 1.15, 1.55, 0.28, 0.24);
      for (const s of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(s * 0.3, 1.5, 0.2);
        part(wing, geo.box, 0xcfe8ff, [s * 1.1, 0, -0.3], [2.0, 0.04, 1.3]);
        wing.visible = false;
        body.add(wing);
        wings.push(wing);
      }
      wheelsAt(body, wheels, 0.8);
      break;
    }
    case "banana": {
      for (let k = 0; k < 4; k++) {
        const z = -1.2 + k * 0.8;
        const y = 0.9 + Math.abs(k - 1.5) * 0.25;
        part(body, geo.box, c, [0, y, z], [1.4, 0.8, 0.9], [-(k - 1.5) * 0.25, 0, 0]);
      }
      part(body, geo.box, a, [0, 1.55, 1.55], [0.3, 0.35, 0.35]);
      part(body, geo.box, d, [0, 1.45, -1.6], [0.25, 0.3, 0.3]);
      eyes(body, 1.2, 1.25, 0.32, 0.24);
      wheelsAt(body, wheels, 0.75);
      break;
    }
    case "slug": {
      part(body, geo.sphere, c, [0, 0.7, -0.2], [1.7, 0.95, 3.4]);
      part(body, geo.sphere, a, [0, 0.95, 0.2], [1.2, 0.8, 1.9]);
      for (const s of [-1, 1]) {
        part(body, geo.cyl, c, [s * 0.3, 1.55, 1.2], [0.12, 0.9, 0.12], [0.3, 0, s * 0.25]);
        part(body, geo.sphere, 0xffffff, [s * 0.42, 2.0, 1.33], [0.28, 0.28, 0.28]);
        part(body, geo.sphere, 0x111111, [s * 0.44, 2.02, 1.45], [0.13, 0.13, 0.13]);
      }
      wheelsAt(body, wheels, 0.7);
      break;
    }
    case "hippo": {
      part(body, geo.box, c, [0, 1.0, -0.2], [2.0, 1.2, 2.6]);
      part(body, geo.box, c, [0, 1.05, 1.35], [1.7, 1.0, 0.9]);
      part(body, geo.box, a, [0, 0.85, 1.85], [1.5, 0.6, 0.3]);
      for (const s of [-1, 1]) {
        part(body, geo.sphere, d, [s * 0.4, 0.95, 2.02], [0.18, 0.18, 0.08]);
        part(body, geo.sphere, c, [s * 0.6, 1.7, 1.0], [0.35, 0.4, 0.2]);
      }
      eyes(body, 1.6, 1.45, 0.45, 0.24);
      wheelsAt(body, wheels, 0.85);
      break;
    }
    case "fairy": {
      part(body, geo.sphere, c, [0, 0.95, 0], [1.6, 1.0, 2.6]);
      part(body, geo.sphere, 0xffe0c4, [0, 1.6, 0.6], [0.7, 0.7, 0.7]);
      eyes(body, 1.7, 0.92, 0.15, 0.16);
      part(body, geo.cone, 0xffef7a, [0, 2.1, 0.6], [0.4, 0.4, 0.4]);
      for (const s of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(s * 0.3, 1.6, -0.3);
        part(wing, geo.sphere, a, [s * 0.9, 0.3, 0], [1.6, 1.1, 0.06], [0, s * 0.5, s * 0.3]);
        body.add(wing);
        wings.push(wing);
      }
      wheelsAt(body, wheels, 0.75);
      break;
    }
    case "monster": {
      part(body, geo.box, c, [0, 1.8, 0], [1.9, 0.8, 2.8]);
      part(body, geo.box, a, [0, 2.45, -0.2], [1.6, 0.6, 1.4]);
      part(body, geo.box, 0x9fd3ff, [0, 2.45, 0.52], [1.5, 0.45, 0.05]);
      part(body, geo.box, d, [0, 1.25, 0], [1.4, 0.4, 2.2]);
      eyes(body, 1.95, 1.42, 0.5, 0.25);
      wheelsAt(body, wheels, 1.6, 0.42, 1.05, 1.0, -1.0);
      break;
    }
    case "trex": {
      part(body, geo.box, c, [0, 1.0, -0.3], [1.7, 1.0, 2.4]);
      part(body, geo.box, c, [0, 1.75, 1.05], [1.2, 0.9, 1.3]);
      part(body, geo.box, a, [0, 1.45, 1.55], [1.1, 0.3, 0.6]);
      for (let k = -2; k <= 2; k++) part(body, geo.cone, 0xffffff, [k * 0.2, 1.62, 1.82], [0.12, 0.2, 0.12], [Math.PI, 0, 0]);
      part(body, geo.cone, c, [0, 1.05, -1.9], [0.8, 1.4, 0.8], [-Math.PI / 2, 0, 0]);
      for (const s of [-1, 1]) part(body, geo.box, c, [s * 0.55, 1.2, 0.95], [0.18, 0.5, 0.18], [0.6, 0, 0]);
      eyes(body, 2.1, 1.2, 0.4, 0.22);
      wheelsAt(body, wheels, 0.85);
      break;
    }
    case "dragon": {
      part(body, geo.box, c, [0, 1.0, -0.2], [1.7, 1.0, 2.6]);
      part(body, geo.box, c, [0, 1.6, 1.2], [1.0, 0.8, 1.1]);
      part(body, geo.box, a, [0, 1.4, 1.8], [0.8, 0.4, 0.4]);
      for (const s of [-1, 1]) {
        part(body, geo.cone, 0xf3e5c0, [s * 0.35, 2.2, 1.0], [0.18, 0.5, 0.18], [-0.4, 0, 0]);
        const wing = new THREE.Group();
        wing.position.set(s * 0.6, 1.6, -0.2);
        part(wing, geo.box, d, [s * 0.9, 0.2, 0], [1.8, 0.06, 1.2], [0, 0, s * 0.35]);
        body.add(wing);
        wings.push(wing);
      }
      for (let k = 0; k < 4; k++) part(body, geo.cone, a, [0, 1.6, 0.4 - k * 0.6], [0.25, 0.4, 0.25]);
      eyes(body, 1.95, 1.4, 0.32, 0.22);
      wheelsAt(body, wheels, 0.85);
      break;
    }
  }

  const flame = part(body, geo.cone, 0xffa21f, [0, 1.0, -2.2], [0.7, 1.6, 0.7], [-Math.PI / 2, 0, 0]);
  part(flame, geo.cone, 0xfff1a0, [0, 0.15, 0], [0.55, 0.7, 0.55]);
  flame.visible = false;

  // A soft round shadow so you can judge jumps.
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.3, 7),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.name = "shadow";
  root.add(shadow);

  outline(body);
  return { root, body, wheels, wings, flame };
}

// Thin dark edges on the hard corners of every part, for a crisp look on top
// of the flat shading. Built once per shared shape.
const edgeCache = new Map<THREE.BufferGeometry, THREE.EdgesGeometry>();
const edgeMat = new THREE.LineBasicMaterial({ color: 0x0b0b14, transparent: true, opacity: 0.55 });
function outline(group: THREE.Object3D): void {
  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry !== geo.sphere) meshes.push(o);
  });
  for (const m of meshes) {
    let e = edgeCache.get(m.geometry);
    if (!e) {
      e = new THREE.EdgesGeometry(m.geometry, 30);
      edgeCache.set(m.geometry, e);
    }
    const lines = new THREE.LineSegments(e, edgeMat);
    lines.raycast = () => {};
    m.add(lines);
  }
}
