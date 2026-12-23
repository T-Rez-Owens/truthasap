/**
 * Builds the 3D scenery for a track: the road ribbon on its pillars, curbs,
 * walls, the valley with its creek and trees, the waterfall arch, stompers,
 * rocks and the start banner.
 */
import * as THREE from "three";

import { mat } from "./models";
import type { Race } from "./race";
import { type Plant, THEMES, type Theme } from "./themes";
import { FLAG_GAP, FLAG_ICE, FLAG_ROUGH, FLAG_SPUR, FLAG_WALL_L, FLAG_WALL_R, FLAG_WATER, FLAG_WATERFALL, type Track, roadBelow } from "./track";

export interface World {
  group: THREE.Group;
  waterTextures: THREE.Texture[];
  stomperMeshes: THREE.Object3D[];
  center: THREE.Vector3;
  radius: number;
  theme: Theme;
}

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function textTexture(text: string, bg: string, fg: string, w = 128, h = 24): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `900 ${Math.floor(h * 0.62)}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2 + 1);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function waterTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(120,190,255,0.6)";
  g.fillRect(0, 0, 16, 64);
  const r = rng(7);
  for (let k = 0; k < 18; k++) {
    g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`;
    g.fillRect(Math.floor(r() * 16), Math.floor(r() * 64), 1, 4 + Math.floor(r() * 14));
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Right-hand edge point of sample i at lateral offset u. */
function edge(t: Track, i: number, u: number): [number, number] {
  return [t.px[i]! - t.tz[i]! * u, t.pz[i]! + t.tx[i]! * u];
}

export function buildWorld(race: Race): World {
  const t = race.track;
  const group = new THREE.Group();
  const floorY = t.def.floorY;
  const theme = THEMES[t.def.theme] ?? THEMES.creek;

  // Bounds
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < t.total; i++) {
    minX = Math.min(minX, t.px[i]!);
    maxX = Math.max(maxX, t.px[i]!);
    minZ = Math.min(minZ, t.pz[i]!);
    maxZ = Math.max(maxZ, t.pz[i]!);
  }
  const center = new THREE.Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const radius = Math.max(maxX - minX, maxZ - minZ) / 2 + 40;

  // ---- Road ribbon
  const top: number[] = [];
  const topC: number[] = [];
  const side: number[] = [];
  const curb: number[] = [];
  const curbC: number[] = [];
  const wall: number[] = [];
  const line: number[] = [];
  const thick = 1.3;
  const asphaltA = new THREE.Color(theme.road[0]);
  const asphaltB = new THREE.Color(theme.road[1]);
  const waterC = new THREE.Color(0x3b78b0);
  const roughC = [new THREE.Color(0xc29a5e), new THREE.Color(0xa8824a)];
  const iceC = [new THREE.Color(0xd6eeff), new THREE.Color(0xc2e2fa)];
  const red = new THREE.Color(0xd8322b);
  const white = new THREE.Color(0xf2f2f2);
  const quad = (arr: number[], a: number[], b: number[], c: number[], d: number[]) => {
    arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  for (let i = 0; i < t.total; i++) {
    const j = t.next[i]!;
    if (t.flags[i]! & FLAG_GAP || t.flags[j]! & FLAG_GAP) continue;
    const lift = t.flags[i]! & FLAG_SPUR ? 0.012 : 0;
    const yi = t.py[i]! + lift;
    const yj = t.py[j]! + lift;
    const hi = t.hw[i]!;
    const hj = t.hw[j]!;
    const [rix, riz] = edge(t, i, hi);
    const [lix, liz] = edge(t, i, -hi);
    const [rjx, rjz] = edge(t, j, hj);
    const [ljx, ljz] = edge(t, j, -hj);
    quad(top, [lix, yi + 0.02, liz], [rix, yi + 0.02, riz], [rjx, yj + 0.02, rjz], [ljx, yj + 0.02, ljz]);
    const fl = t.flags[i]!;
    const alt = Math.floor(i / 3) % 2;
    const col = fl & FLAG_WATER ? waterC : fl & FLAG_ROUGH ? roughC[alt]! : fl & FLAG_ICE ? iceC[alt]! : alt ? asphaltA : asphaltB;
    for (let k = 0; k < 6; k++) topC.push(col.r, col.g, col.b);
    // Sides and underside
    quad(side, [rix, yi, riz], [rix, yi - thick, riz], [rjx, yj - thick, rjz], [rjx, yj, rjz]);
    quad(side, [lix, yi, liz], [lix, yi - thick, liz], [ljx, yj - thick, ljz], [ljx, yj, ljz]);
    quad(side, [lix, yi - thick, liz], [rix, yi - thick, riz], [rjx, yj - thick, rjz], [ljx, yj - thick, ljz]);
    // Curbs, red and white
    const cc = Math.floor(i / 2) % 2 ? red : white;
    for (const s of [-1, 1]) {
      const [ax, az] = edge(t, i, s * hi);
      const [bx, bz] = edge(t, i, s * (hi - 0.7));
      const [cx, cz] = edge(t, j, s * (hj - 0.7));
      const [dx, dz] = edge(t, j, s * hj);
      quad(curb, [ax, yi + 0.06, az], [bx, yi + 0.06, bz], [cx, yj + 0.06, cz], [dx, yj + 0.06, dz]);
      for (let k = 0; k < 6; k++) curbC.push(cc.r, cc.g, cc.b);
      const flag = s > 0 ? FLAG_WALL_R : FLAG_WALL_L;
      if (t.flags[i]! & flag) {
        quad(wall, [ax, yi, az], [ax, yi + 1.1, az], [dx, yj + 1.1, dz], [dx, yj, dz]);
      }
    }
    if (i % 8 < 4) {
      const [ax, az] = edge(t, i, 0.15);
      const [bx, bz] = edge(t, i, -0.15);
      const [cx, cz] = edge(t, j, -0.15);
      const [dx, dz] = edge(t, j, 0.15);
      quad(line, [ax, yi + 0.05, az], [bx, yi + 0.05, bz], [cx, yj + 0.05, cz], [dx, yj + 0.05, dz]);
    }
  }
  const mk = (pos: number[], material: THREE.Material, colors?: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    if (colors) g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    group.add(m);
    return m;
  };
  mk(top, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }), topC);
  mk(side, new THREE.MeshLambertMaterial({ color: theme.side, side: THREE.DoubleSide, flatShading: true }));
  mk(curb, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }), curbC);
  mk(wall, new THREE.MeshLambertMaterial({ color: theme.wall, side: THREE.DoubleSide, flatShading: true }));
  mk(line, new THREE.MeshBasicMaterial({ color: 0xf5e6a0, side: THREE.DoubleSide }));

  // Ramp lips: a bright stripe at the edge of each gap, so jumps read clearly.
  for (let i = 0; i < t.total; i++) {
    const j = t.next[i]!;
    const startGap = !(t.flags[i]! & FLAG_GAP) && t.flags[j]! & FLAG_GAP;
    const endGap = t.flags[i]! & FLAG_GAP && !(t.flags[j]! & FLAG_GAP);
    if (!startGap && !endGap) continue;
    const k = startGap ? i : j;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(t.hw[k]! * 2, 0.15, 1.2), mat(0xffcf3a));
    stripe.position.set(t.px[k]!, t.py[k]! + 0.05, t.pz[k]!);
    stripe.rotation.y = Math.atan2(t.tx[k]!, t.tz[k]!);
    group.add(stripe);
  }

  // ---- Pillars
  const pillarGeo = new THREE.CylinderGeometry(1, 1.25, 1, 5);
  const pillarMat = mat(theme.pillar);
  for (let i = 0; i < t.total; i += 16) {
    if (t.flags[i]! & FLAG_GAP) continue;
    const y = t.py[i]! - thick;
    const below = roadBelow(t, t.px[i]!, t.pz[i]!, y - 1);
    let blocked = below !== null;
    for (const [ox, oz] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
      if (roadBelow(t, t.px[i]! + ox, t.pz[i]! + oz, y - 1) !== null) blocked = true;
    }
    if (blocked) continue;
    const h = y - floorY;
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.scale.set(1, h, 1);
    p.position.set(t.px[i]!, floorY + h / 2, t.pz[i]!);
    group.add(p);
  }

  // ---- Valley floor, creek and hills
  // Faceted valley floor: a coarse grid of tilted triangles, each one flat colour.
  {
    const size = radius * 6;
    const plane = new THREE.PlaneGeometry(size, size, 48, 48).toNonIndexed();
    plane.rotateX(-Math.PI / 2);
    const pos = plane.getAttribute("position");
    const heights = new Map<string, number>();
    const hr = rng(9);
    for (let v = 0; v < pos.count; v++) {
      const key = `${Math.round(pos.getX(v))},${Math.round(pos.getZ(v))}`;
      let h = heights.get(key);
      if (h === undefined) {
        h = -hr() * 2.6;
        heights.set(key, h);
      }
      pos.setY(v, h);
    }
    const greens = theme.ground.map((c) => new THREE.Color(c));
    const cols: number[] = [];
    for (let f = 0; f < pos.count / 3; f++) {
      const c = greens[Math.floor(hr() * greens.length)]!;
      for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
    }
    plane.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    plane.computeVertexNormals();
    const floor = new THREE.Mesh(plane, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    floor.position.set(center.x, floorY, center.z);
    group.add(floor);
  }

  const creekPts: THREE.Vector3[] = [];
  for (let k = -30; k <= 30; k++) {
    const z = center.z + k * (radius / 12);
    creekPts.push(new THREE.Vector3(center.x - 30 + Math.sin(k * 0.45) * 35, floorY + 0.55, z));
  }
  const creek: number[] = [];
  for (let k = 0; k < creekPts.length - 1; k++) {
    const a = creekPts[k]!;
    const b = creekPts[k + 1]!;
    quad(creek, [a.x - 7, a.y, a.z], [a.x + 7, a.y, a.z], [b.x + 7, b.y, b.z], [b.x - 7, b.y, b.z]);
  }
  mk(creek, theme.riverGlow ? new THREE.MeshBasicMaterial({ color: theme.river, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: theme.river, side: THREE.DoubleSide, flatShading: true }));

  const r = rng(42);
  const hillGeo = new THREE.ConeGeometry(1, 1, 5);
  for (let k = 0; k < 26; k++) {
    const ang = (k / 26) * Math.PI * 2 + r() * 0.2;
    const dist = radius * (1.25 + r() * 0.6);
    const h = 40 + r() * 70;
    const hill = new THREE.Mesh(hillGeo, mat(theme.hills[k % theme.hills.length]!));
    hill.scale.set(35 + r() * 40, h, 35 + r() * 40);
    hill.position.set(center.x + Math.cos(ang) * dist, floorY + h / 2 - 2, center.z + Math.sin(ang) * dist);
    group.add(hill);
    if (h > 85 && theme.snowCaps) {
      const cap = new THREE.Mesh(hillGeo, mat(0xffffff));
      cap.scale.set(hill.scale.x * 0.3, h * 0.3, hill.scale.z * 0.3);
      cap.position.set(hill.position.x, floorY + h * 0.85 - 2, hill.position.z);
      group.add(cap);
    }
  }

  // Plants on the valley floor, kept clear of the roads above.
  const occupied = new Set<string>();
  for (let i = 0; i < t.total; i += 2) {
    const reach = t.hw[i]! + 5;
    for (let ox = -reach; ox <= reach; ox += 4) {
      for (let oz = -reach; oz <= reach; oz += 4) {
        occupied.add(`${Math.floor((t.px[i]! + ox) / 4)},${Math.floor((t.pz[i]! + oz) / 4)}`);
      }
    }
  }
  const spots: { x: number; z: number; s: number; yaw: number; kind: Plant }[] = [];
  for (let tries = 0; tries < theme.plantCount * 14 && spots.length < theme.plantCount; tries++) {
    const x = center.x + (r() - 0.5) * radius * 2.4;
    const z = center.z + (r() - 0.5) * radius * 2.4;
    if (occupied.has(`${Math.floor(x / 4)},${Math.floor(z / 4)}`)) continue;
    spots.push({ x, z, s: 0.8 + r() * 0.9, yaw: r() * Math.PI * 2, kind: theme.plants[Math.floor(r() * theme.plants.length)]! });
  }
  addPlants(group, spots, floorY - 1.2, r);
  // ---- Waterfall arches you drive through
  const waterTextures: THREE.Texture[] = [];
  for (let i = 0; i < t.n; i++) {
    if (!(t.flags[i]! & FLAG_WATERFALL) || t.flags[t.prev[i]!]! & FLAG_WATERFALL) continue;
    const k = t.next[t.next[i]!]!;
    const y = t.py[k]!;
    const hw = t.hw[k]!;
    const yaw = Math.atan2(t.tx[k]!, t.tz[k]!);
    const arch = new THREE.Group();
    arch.position.set(t.px[k]!, y, t.pz[k]!);
    arch.rotation.y = yaw;
    const rock = mat(theme.rock);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(4, y - floorY + 14, 6), rock);
      post.position.set(s * (hw + 2.2), (floorY - y + 14) / 2, 0);
      arch.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 8.4, 3, 7), rock);
    lintel.position.set(0, 13.5, 0);
    arch.add(lintel);
    const cliffTop = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 14, 2, 16), mat(0x5f9a48));
    cliffTop.position.set(0, 15.5, -2);
    arch.add(cliffTop);
    for (const off of [0.2, -0.4]) {
      const tex = waterTexture();
      tex.repeat.set(2, 1.2);
      waterTextures.push(tex);
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(hw * 2 + 0.4, 12 + y - floorY),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      );
      curtain.position.set(0, 12 - (12 + y - floorY) / 2, off);
      arch.add(curtain);
    }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(hw + 6, 7), mat(0x6fb8ff));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, floorY - y + 0.6, 0);
    arch.add(pool);
    group.add(arch);
  }

  // ---- Start banner and grid
  {
    const i = 0;
    const yaw = Math.atan2(t.tx[i]!, t.tz[i]!);
    const g = new THREE.Group();
    g.position.set(t.px[i]!, t.py[i]!, t.pz[i]!);
    g.rotation.y = yaw;
    const hw = t.hw[i]!;
    const check = document.createElement("canvas");
    check.width = 64;
    check.height = 8;
    const cg = check.getContext("2d")!;
    for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
      cg.fillStyle = (x + y) % 2 ? "#111" : "#fff";
      cg.fillRect(x * 4, y * 4, 4, 4);
    }
    const ct = new THREE.CanvasTexture(check);
    ct.magFilter = THREE.NearestFilter;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 2), new THREE.MeshBasicMaterial({ map: ct }));
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.07;
    g.add(strip);
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 9, 4), mat(0xdddddd));
      pole.position.set(s * (hw + 0.6), 4.5, 0);
      g.add(pole);
    }
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 1.6, 2.4, 0.4),
      new THREE.MeshBasicMaterial({ map: textTexture("ENGINES", "#d8322b", "#fff6d0") }),
    );
    banner.position.set(0, 8.2, 0);
    g.add(banner);
    group.add(g);
  }

  // ---- Rocks
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  for (const rk of race.rocks) {
    const m = new THREE.Mesh(rockGeo, mat(theme.rock));
    m.scale.set(rk.r, rk.r * 0.9, rk.r);
    m.position.set(rk.x, rk.y + rk.r * 0.6, rk.z);
    group.add(m);
  }

  // ---- Stompers: a stone face on two posts
  const stomperMeshes: THREE.Object3D[] = [];
  for (const s of race.stompers) {
    const i = nearestIdx(t, s.x, s.y, s.z);
    const yaw = Math.atan2(t.tx[i]!, t.tz[i]!);
    const hw = t.hw[i]!;
    const frame = new THREE.Group();
    frame.position.set(s.x, s.y, s.z);
    frame.rotation.y = yaw;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12, 0.8), mat(0x6b4a2b));
      post.position.set(side * (hw + 0.6), 6, 0);
      frame.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 2, 0.8, 0.8), mat(0x6b4a2b));
    beam.position.set(0, 12, 0);
    frame.add(beam);
    group.add(frame);
    const stone = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 6), mat(0x9a948a));
    block.position.y = 1.6;
    stone.add(block);
    const face = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.1), mat(0x222222));
    face.position.set(0, 1.2, 3.02);
    stone.add(face);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.1), mat(0x222222));
      eye.position.set(side * 1.1, 2.2, 3.02);
      stone.add(eye);
    }
    stone.position.set(s.x, s.y, s.z);
    stone.rotation.y = yaw;
    group.add(stone);
    stomperMeshes.push(stone);
  }

  return { group, waterTextures, stomperMeshes, center, radius, theme };
}

function nearestIdx(t: Track, x: number, y: number, z: number): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < t.n; i++) {
    const d = (t.px[i]! - x) ** 2 + (t.pz[i]! - z) ** 2 + 4 * (t.py[i]! - y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

interface PlantPart {
  geo: THREE.BufferGeometry;
  colors: number[];
  /** Position, rotation and size of this part inside a plant of size 1. */
  local: THREE.Matrix4;
}

const P = (geo: THREE.BufferGeometry, colors: number[], pos: [number, number, number], scale: [number, number, number], rot: [number, number, number] = [0, 0, 0]): PlantPart => ({
  geo,
  colors,
  local: new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)),
});

const cone4 = new THREE.ConeGeometry(1, 1, 4);
const cone5 = new THREE.ConeGeometry(1, 1, 5);
const cyl4 = new THREE.CylinderGeometry(1, 1, 1, 4);
const box = new THREE.BoxGeometry(1, 1, 1);
const blob = new THREE.DodecahedronGeometry(1, 0);

const PLANTS: Record<Plant, PlantPart[]> = {
  pine: [P(cyl4, [0x6b4a2b], [0, 1.5, 0], [0.5, 3, 0.5]), P(cone4, [0x2f7a3a], [0, 5.5, 0], [2.6, 7, 2.6]), P(cone4, [0x3b9147], [0, 8.2, 0], [2.1, 5, 2.1])],
  snowpine: [P(cyl4, [0x5a4030], [0, 1.5, 0], [0.5, 3, 0.5]), P(cone4, [0x2a5a40], [0, 5.5, 0], [2.6, 7, 2.6]), P(cone4, [0xffffff], [0, 8.6, 0], [1.6, 3.6, 1.6])],
  palm: [
    P(cyl4, [0x9a7448], [0.6, 4, 0], [0.35, 8, 0.35], [0, 0, -0.15]),
    ...[0, 1, 2, 3, 4].map((k) => P(box, [0x3a9a3a, 0x4aaa45], [1.2 + Math.cos(k * 1.26) * 1.6, 7.8, Math.sin(k * 1.26) * 1.6], [3.4, 0.15, 0.9], [0, -k * 1.26, -0.35])),
  ],
  flower: [P(cyl4, [0x3f8a30], [0, 0.7, 0], [0.12, 1.4, 0.12]), P(blob, [0xff5a7a, 0xffd23d, 0xffffff, 0xb07aff, 0xff8a3d], [0, 1.6, 0], [0.55, 0.4, 0.55])],
  hedge: [P(box, [0x2f6b2a, 0x3a7a32], [0, 1.4, 0], [4, 2.8, 2])],
  reed: [0, 1, 2].map((k) => P(box, [0x8a8a3a, 0x6a7a35], [Math.cos(k * 2.1) * 0.5, 1.8, Math.sin(k * 2.1) * 0.5], [0.15, 3.6, 0.15], [0.1 * k, 0, 0.1])),
  jungle: [P(cyl4, [0x5a4028], [0, 4, 0], [0.5, 8, 0.5]), P(blob, [0x2a8a35, 0x35a040, 0x207a2a], [0, 9, 0], [3.6, 2.4, 3.6]), P(blob, [0x30903a], [1.4, 7.4, 0.6], [2, 1.5, 2])],
  cactus: [P(box, [0x3f8a3a], [0, 2.2, 0], [0.9, 4.4, 0.9]), P(box, [0x3f8a3a], [0.9, 2.4, 0], [0.9, 0.6, 0.6]), P(box, [0x3f8a3a], [1.2, 3.1, 0], [0.5, 1.6, 0.5]), P(box, [0x4a9a42], [-0.8, 3, 0], [0.5, 1.2, 0.5])],
  deadtree: [P(cyl4, [0x3a2a22], [0, 2.5, 0], [0.35, 5, 0.35]), P(box, [0x3a2a22], [0.7, 4.2, 0], [1.6, 0.25, 0.25], [0, 0, 0.6]), P(box, [0x3a2a22], [-0.6, 3.4, 0.2], [1.3, 0.22, 0.22], [0, 0.5, -0.7])],
};

function addPlants(group: THREE.Group, spots: { x: number; z: number; s: number; yaw: number; kind: Plant }[], baseY: number, r: () => number): void {
  const byKind = new Map<Plant, typeof spots>();
  for (const sp of spots) {
    const list = byKind.get(sp.kind);
    if (list) list.push(sp);
    else byKind.set(sp.kind, [sp]);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  for (const [kind, list] of byKind) {
    for (const part of PLANTS[kind]) {
      const im = new THREE.InstancedMesh(part.geo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), list.length);
      list.forEach((sp, k) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.yaw);
        m.compose(new THREE.Vector3(sp.x, baseY, sp.z), q, new THREE.Vector3(sp.s, sp.s, sp.s)).multiply(part.local);
        im.setMatrixAt(k, m);
        im.setColorAt(k, col.set(part.colors[Math.floor(r() * part.colors.length)]!));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      group.add(im);
    }
  }
}
