/**
 * Builds the 3D scenery for a track: the road ribbon with its curbs and
 * walls, the land it runs through (hills, the creek and its waterfall, trees),
 * stompers, obstacles and the start banner.
 */
import * as THREE from "three";

import { BIOME_ANIMALS, buildAnimal } from "./animals";
import { alignContact, contact } from "./lighting";
import { pavement } from "./pavement";
import { mat } from "./models";
import type { Race } from "./race";
import { type Plant, THEMES, type Theme } from "./themes";
import { groundAt, terrainOf, waterAt } from "./terrain";
import { FLAG_ASH, FLAG_GAP, FLAG_ICE, FLAG_MUD, FLAG_ROUGH, FLAG_SPUR, FLAG_WALL_L, FLAG_WALL_R, FLAG_WATER, type Track, roadBelow } from "./track";

export interface World {
  group: THREE.Group;
  waterTextures: THREE.Texture[];
  stomperMeshes: THREE.Object3D[];
  stomperShadows: THREE.Mesh[];
  animalMeshes: THREE.Object3D[];
  animalShadows: THREE.Mesh[];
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

function textTexture(text: string, bg: string, fg: string, w = 1024, h = 128): THREE.CanvasTexture {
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
  const cell = h / 4;
  for (const left of [0, w - 6 * cell]) {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? "#fff8dd" : "#22253b";
      g.fillRect(left + i * cell, j * cell, cell, cell);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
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
  t.anisotropy = 4;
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
  const surfaces = new Map<number, { pos: number[]; uv: number[] }>();
  const side: number[] = [];
  const wall: number[] = [];
  const thick = 1.3;
  const finish = 1 << 16;
  const bands = [0, 0.48, 0.52, 1];
  const quad = (arr: number[], a: number[], b: number[], c: number[], d: number[]) => {
    arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  for (let i = 0; i < t.total; i++) {
    const j = t.next[i]!;
    if (t.flags[i]! & FLAG_GAP || t.flags[j]! & FLAG_GAP) continue;
    const lift = t.flags[i]! & FLAG_SPUR ? 0.045 : 0;
    const yi = t.py[i]! + lift;
    const yj = t.py[j]! + lift;
    const hi = t.hw[i]!;
    const hj = t.hw[j]!;
    const [rix, riz] = edge(t, i, hi);
    const [lix, liz] = edge(t, i, -hi);
    const [rjx, rjz] = edge(t, j, hj);
    const [ljx, ljz] = edge(t, j, -hj);
    const surface = t.flags[i]! & (FLAG_WATER | FLAG_ROUGH | FLAG_ICE | FLAG_MUD | FLAG_ASH);
    const key = i < 2 ? surface | finish : surface;
    let sheet = surfaces.get(key);
    if (!sheet) {
      sheet = { pos: [], uv: [] };
      surfaces.set(key, sheet);
    }
    // Anchor both sides of the stripe. Interpolating across one large diagonal
    // bends a straight dash into a zigzag on the inside of tight curves.
    const v = (i % 8) / 8;
    for (let k = 1; k < bands.length; k++) {
      const u0 = bands[k - 1]!, u1 = bands[k]!;
      const start = (u: number) => [lix + u * (rix - lix), yi, liz + u * (riz - liz)];
      const end = (u: number) => [ljx + u * (rjx - ljx), yj, ljz + u * (rjz - ljz)];
      quad(sheet.pos, start(u0), start(u1), end(u1), end(u0));
      quad(sheet.uv, [u0, v], [u1, v], [u1, v + 0.125], [u0, v + 0.125]);
    }
    // Sides and underside
    quad(side, [rix, yi, riz], [rix, yi - thick, riz], [rjx, yj - thick, rjz], [rjx, yj, rjz]);
    quad(side, [lix, yi, liz], [lix, yi - thick, liz], [ljx, yj - thick, ljz], [ljx, yj, ljz]);
    quad(side, [lix, yi - thick, liz], [rix, yi - thick, riz], [rjx, yj - thick, rjz], [ljx, yj - thick, ljz]);
    for (const s of [-1, 1]) {
      if (!(t.flags[i]! & (s > 0 ? FLAG_WALL_R : FLAG_WALL_L))) continue;
      const [ax, az] = edge(t, i, s * hi);
      const [dx, dz] = edge(t, j, s * hj);
      quad(wall, [ax, yi, az], [ax, yi + 1.1, az], [dx, yj + 1.1, dz], [dx, yj, dz]);
    }
  }
  const mk = (pos: number[], material: THREE.Material, uv?: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  for (const [key, sheet] of surfaces) {
    mk(sheet.pos, pavement(key, theme, !!(key & finish)), sheet.uv);
  }
  mk(side, new THREE.MeshLambertMaterial({ color: theme.side, side: THREE.DoubleSide, flatShading: true }));
  const rail = mk(wall, new THREE.MeshLambertMaterial({ color: theme.wall, side: THREE.DoubleSide, flatShading: true }));
  rail.castShadow = true;
  rail.receiveShadow = false;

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

  // ---- The land: ground shaped around the roads, the creek and its waterfall
  const T = terrainOf(t);
  const r = rng(42);

  // Pillars only where a road crosses open air (bridges over a creek or road).
  const pillarGeo = new THREE.CylinderGeometry(1, 1.25, 1, 5);
  const pillarMat = mat(theme.pillar);
  for (let i = 0; i < t.total; i += 10) {
    if (t.flags[i]! & FLAG_GAP) continue;
    const y = t.py[i]! - thick;
    const g = Math.min(groundAt(T, t.px[i]!, t.pz[i]!), y);
    if (y - g < 2.5) continue;
    const below = roadBelow(t, t.px[i]!, t.pz[i]!, y - 1);
    let blocked = below !== null;
    for (const [ox, oz] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
      if (roadBelow(t, t.px[i]! + ox, t.pz[i]! + oz, y - 1) !== null) blocked = true;
    }
    if (blocked) continue;
    const h = y - g + 1;
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.scale.set(1, h, 1);
    p.position.set(t.px[i]!, g - 1 + h / 2, t.pz[i]!);
    group.add(p);
  }

  // Faceted ground: every triangle one flat colour, chosen by height and steepness.
  {
    const pos: number[] = [];
    const cols: number[] = [];
    const greens = theme.ground.map((c) => new THREE.Color(c));
    const rockC = new THREE.Color(theme.rock);
    const bedC = new THREE.Color(theme.bed);
    const snowC = new THREE.Color(0xffffff);
    let maxRoad = -Infinity;
    for (let i = 0; i < t.total; i++) maxRoad = Math.max(maxRoad, t.py[i]!);
    const H = (gx: number, gz: number) => T.h[gz * T.nx + gx]!;
    const W = (gx: number, gz: number) => T.w[gz * T.nx + gx]!;
    const tri = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => {
      const ya = H(ax, az);
      const yb = H(bx, bz);
      const yc = H(cx, cz);
      const X = (g: number) => T.x0 + g * T.cell;
      const Z = (g: number) => T.z0 + g * T.cell;
      pos.push(X(ax), ya, Z(az), X(bx), yb, Z(bz), X(cx), yc, Z(cz));
      const hi = Math.max(ya, yb, yc);
      const lo = Math.min(ya, yb, yc);
      const wet = Math.max(W(ax, az), W(bx, bz), W(cx, cz)) > lo;
      let c: THREE.Color;
      if (wet) c = bedC;
      else if (theme.snowCaps && hi > maxRoad + 30 + r() * 10) c = snowC;
      else if (hi - lo > T.cell * 0.9) c = rockC;
      else {
        // Large swathes of colour keep distant hills from turning into static.
        const patch = 0.5 + 0.23 * Math.sin(ax * 0.46 + az * 0.26) + 0.21 * Math.sin(az * 0.41 - ax * 0.17);
        c = greens[Math.floor((patch + 0.1 * (r() - 0.5)) * greens.length)]!;
      }
      for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
    };
    for (let gz = 0; gz < T.nz - 1; gz++) {
      for (let gx = 0; gx < T.nx - 1; gx++) {
        tri(gx, gz, gx, gz + 1, gx + 1, gz);
        tri(gx + 1, gz, gx, gz + 1, gx + 1, gz + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    ground.receiveShadow = true;
    group.add(ground);

    // Water (or lava): flat pieces over every wet cell.
    const wpos: number[] = [];
    const lavaColors: number[] = [];
    for (let gz = 0; gz < T.nz - 1; gz++) {
      for (let gx = 0; gx < T.nx - 1; gx++) {
        const lvl = Math.max(W(gx, gz), W(gx + 1, gz), W(gx, gz + 1), W(gx + 1, gz + 1));
        if (!Number.isFinite(lvl)) continue;
        if (Math.min(H(gx, gz), H(gx + 1, gz), H(gx, gz + 1), H(gx + 1, gz + 1)) >= lvl) continue;
        const x = T.x0 + gx * T.cell;
        const z = T.z0 + gz * T.cell;
        const y = lvl - 0.05;
        const c = T.cell;
        if (theme.riverGlow) {
          const heat = Math.sin(gx * 1.3 + gz * 0.44) * Math.sin(gz * 2.16 - gx * 0.53);
          const tint = new THREE.Color(heat > 0.48 ? 0xffce44 : heat < -0.28 ? 0xf3421a : theme.river);
          for (let k = 0; k < 6; k++) lavaColors.push(tint.r, tint.g, tint.b);
        }
        wpos.push(x, y, z, x, y, z + c, x + c, y, z, x + c, y, z, x, y, z + c, x + c, y, z + c);
      }
    }
    if (wpos.length) {
      const wg = new THREE.BufferGeometry();
      wg.setAttribute("position", new THREE.Float32BufferAttribute(wpos, 3));
      wg.computeVertexNormals();
      if (lavaColors.length) wg.setAttribute("color", new THREE.Float32BufferAttribute(lavaColors, 3));
      const wmat = theme.riverGlow
        ? new THREE.MeshBasicMaterial({ vertexColors: true })
        : new THREE.MeshLambertMaterial({ color: theme.river, transparent: true, opacity: 0.82 });
      group.add(new THREE.Mesh(wg, wmat));
    }
  }

  // Far mountains beyond the land, for the horizon.
  const hillGeo = new THREE.ConeGeometry(1, 1, 5);
  for (let k = 0; k < 22; k++) {
    const ang = (k / 22) * Math.PI * 2 + r() * 0.2;
    const dist = radius + 230 + r() * 120;
    const h = 90 + r() * 110;
    const hill = new THREE.Mesh(hillGeo, mat(theme.hills[k % theme.hills.length]!));
    hill.scale.set(70 + r() * 60, h, 70 + r() * 60);
    hill.position.set(center.x + Math.cos(ang) * dist, T.low + h / 2, center.z + Math.sin(ang) * dist);
    group.add(hill);
    if (h > 150 && theme.snowCaps) {
      const cap = new THREE.Mesh(hillGeo, mat(0xffffff));
      cap.scale.set(hill.scale.x * 0.306, h * 0.306, hill.scale.z * 0.306);
      cap.position.set(hill.position.x, T.low + h * 0.85, hill.position.z);
      group.add(cap);
    }
  }

  // Plants on the land, clear of the roads and the water.
  const occupied = new Set<string>();
  for (let i = 0; i < t.total; i += 2) {
    const reach = t.hw[i]! + 4;
    for (let ox = -reach; ox <= reach; ox += 4) {
      for (let oz = -reach; oz <= reach; oz += 4) {
        occupied.add(`${Math.floor((t.px[i]! + ox) / 4)},${Math.floor((t.pz[i]! + oz) / 4)}`);
      }
    }
  }
  const spots: { x: number; y: number; z: number; s: number; yaw: number; kind: Plant }[] = [];
  const span = Math.max(T.nx, T.nz) * T.cell;
  for (let tries = 0; tries < theme.plantCount * 20 && spots.length < theme.plantCount * 1.4; tries++) {
    const x = T.x0 + r() * T.nx * T.cell;
    const z = T.z0 + r() * T.nz * T.cell;
    if (occupied.has(`${Math.floor(x / 4)},${Math.floor(z / 4)}`)) continue;
    if (Number.isFinite(waterAt(T, x, z))) continue;
    const y = groundAt(T, x, z);
    const steep = Math.max(...[-2, 2].map((d) =>
      Math.abs(groundAt(T, x + d, z) - y) + Math.abs(groundAt(T, x, z + d) - y)));
    if (steep > 1.65 || Math.hypot(x - center.x, z - center.z) > span * 0.48) continue;
    spots.push({ x, y, z, s: 0.8 + r() * 0.9, yaw: r() * Math.PI * 2, kind: theme.plants[Math.floor(r() * theme.plants.length)]! });
  }
  addPlants(group, spots, r);

  // ---- Waterfalls: the creek runs over a rock bridge across the road and
  // pours off its edge, so you drive through the falling water.
  const waterTextures: THREE.Texture[] = [];
  for (const f of T.falls) {
    const k = f.i;
    const y = t.py[k]!;
    const hw = t.hw[k]!;
    const yaw = Math.atan2(t.tx[k]!, t.tz[k]!);
    const fall = new THREE.Group();
    fall.position.set(t.px[k]!, y, t.pz[k]!);
    fall.rotation.y = yaw;
    const rock = mat(theme.rock);
    const top = f.top - y;
    // The rock bridge: lumps of stone from the cliff side out past the far edge.
    for (let q = 0; q < 9; q++) {
      const xx = f.side * (hw + 6) - f.side * q * ((hw * 2 + 10) / 8);
      const lump = new THREE.Mesh(blob, rock);
      lump.scale.set(3.6 + r() * 1.5, 2.2 + r() * 0.8, 4 + r());
      lump.position.set(-xx, top - 1.2 + r() * 0.6, -1.5 + r() * 1.5);
      lump.rotation.set(r(), r(), r());
      fall.add(lump);
    }
    // The far end rests on a rock buttress on the creek bank.
    const butt = new THREE.Mesh(blob, rock);
    butt.scale.set(3.4, top + 4, 4);
    butt.position.set(f.side * (hw + 4.5), (top - 4) / 2, -1);
    fall.add(butt);
    // Falling water across the whole road, and spilling down into the creek.
    const curtainH = top - 2.2;
    for (const off of [1.2, 0.6]) {
      const tex = waterTexture();
      tex.repeat.set(2, 1.2);
      waterTextures.push(tex);
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(hw * 2 + 1, curtainH),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      );
      curtain.position.set(0, curtainH / 2, off);
      fall.add(curtain);
    }
    // White water where it lands on the road.
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 3), new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.7, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, 0.09, 1.5);
    fall.add(foam);
    group.add(fall);
  }

  // ---- Start banner and grid
  {
    const i = 0;
    const yaw = Math.atan2(t.tx[i]!, t.tz[i]!);
    const g = new THREE.Group();
    g.position.set(t.px[i]!, t.py[i]!, t.pz[i]!);
    g.rotation.y = yaw;
    const hw = t.hw[i]!;
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 9, 4), mat(0xdddddd));
      pole.position.set(s * (hw + 0.6), 4.5, 0);
      pole.castShadow = true;
      g.add(pole);
    }
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 1.6, 2.4, 0.4),
      new THREE.MeshBasicMaterial({ map: textTexture("ENGINES", "#d8322b", "#fff6d0") }),
    );
    banner.position.set(0, 8.2, 0);
    banner.castShadow = true;
    g.add(banner);
    group.add(g);
  }

  // ---- Animals on the road, and each biome's big leapers
  const animalMeshes: THREE.Object3D[] = [];
  const animalShadows: THREE.Mesh[] = [];
  for (const a of race.animals) {
    const m = buildAnimal(a.kind);
    m.position.set(a.x, a.y, a.z);
    m.rotation.y = a.yaw + (a.move === "rest" ? Math.PI : 0);
    group.add(m);
    animalMeshes.push(m);
    const patch = contact(a.r * 1.12, a.r + a.half + 0.26, 0.56);
    patch.position.set(a.x, a.y + 0.055, a.z);
    group.add(patch);
    animalShadows.push(patch);
  }
  const stomperMeshes: THREE.Object3D[] = [];
  const stomperShadows: THREE.Mesh[] = [];
  const leaper = BIOME_ANIMALS[t.def.theme].leap;
  for (const s of race.stompers) {
    const i = nearestIdx(t, s.x, s.y, s.z);
    const m = buildAnimal(leaper);
    m.position.set(s.x, s.y, s.z);
    m.rotation.y = Math.atan2(t.tx[i]!, t.tz[i]!) + Math.PI * 0.68;
    group.add(m);
    stomperMeshes.push(m);
    // A dark patch on the road that grows as it comes down: get out of the way!
    const warn = new THREE.Mesh(new THREE.CircleGeometry(3.4, 10), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    warn.geometry.rotateX(-Math.PI / 2);
    alignContact(warn, t, i, 0);
    warn.position.set(s.x, s.y + 0.08, s.z);
    group.add(warn);
    stomperShadows.push(warn);
  }

  return { group, waterTextures, stomperMeshes, stomperShadows, animalMeshes, animalShadows, center, radius, theme };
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
  pine: [
    P(cyl4, [0x6b4a2b], [0, 1.5, 0], [0.45, 3.5, 0.45]),
    P(cone5, [0x216543, 0x236044], [0, 4.45, 0], [2.9, 5.7, 2.9]),
    P(cone5, [0x318049, 0x29834b], [0, 6.57, 0], [2.4, 5.6, 2.4], [0, 0.46, 0]),
    P(cone5, [0x4d9e4b, 0x44a562], [0, 8.6, 0], [1.79, 4.89, 1.79]),
  ],
  snowpine: [P(cyl4, [0x5a4030], [0, 1.5, 0], [0.5, 3, 0.5]), P(cone4, [0x2a5a40], [0, 5.5, 0], [2.6, 7, 2.6]), P(cone4, [0xffffff], [0, 8.6, 0], [1.6, 3.6, 1.6])],
  palm: [
    P(cyl4, [0x9a7448], [0.6, 4, 0], [0.35, 8, 0.35], [0, 0, -0.15]),
    ...[0, 1, 2, 3, 4].map((k) => P(box, [0x3a9a3a, 0x4aaa45], [1.2 + Math.cos(k * 1.26) * 1.6, 7.8, Math.sin(k * 1.26) * 1.6], [3.4, 0.15, 0.9], [0, -k * 1.26, -0.35])),
  ],
  flower: [P(cyl4, [0x3f8a30], [0, 0.7, 0], [0.12, 1.4, 0.12]), P(blob, [0xff5a7a, 0xffd23d, 0xffffff, 0xb07aff, 0xff8a3d], [0, 1.6, 0], [0.55, 0.4, 0.55])],
  hedge: [
    P(blob, [0x276a36, 0x348037], [0, 0.93, 0], [2.5, 1.6, 1.57]),
    P(blob, [0x4d963b, 0x57a84b], [-0.53, 1.89, 0], [1.65, 1.37, 1.42]),
    P(blob, [0x7bbd38], [0.95, 1.56, 0], [1.4, 1.08, 1.36]),
  ],
  reed: [0, 1, 2].map((k) => P(box, [0x8a8a3a, 0x6a7a35], [Math.cos(k * 2.1) * 0.5, 1.8, Math.sin(k * 2.1) * 0.5], [0.15, 3.6, 0.15], [0.1 * k, 0, 0.1])),
  jungle: [P(cyl4, [0x5a4028], [0, 4, 0], [0.5, 8, 0.5]), P(blob, [0x2a8a35, 0x35a040, 0x207a2a], [0, 9, 0], [3.6, 2.4, 3.6]), P(blob, [0x30903a], [1.4, 7.4, 0.6], [2, 1.5, 2])],
  cactus: [P(box, [0x3f8a3a], [0, 2.2, 0], [0.9, 4.4, 0.9]), P(box, [0x3f8a3a], [0.9, 2.4, 0], [0.9, 0.6, 0.6]), P(box, [0x3f8a3a], [1.2, 3.1, 0], [0.5, 1.6, 0.5]), P(box, [0x4a9a42], [-0.8, 3, 0], [0.5, 1.2, 0.5])],
  basalt: [
    P(blob, [0x45334c, 0x402b3c, 0x633445], [0, 0.74, 0], [2.4, 1.65, 1.74]),
    P(cone5, [0xf04a1b, 0xe63b27], [0.52, 2.66, 0], [0.78, 3.18, 0.78], [0, 0, -0.22]),
    P(cone5, [0xffac21], [-0.4, 2.02, 0.49], [0.58, 2.24, 0.58], [0, 0, 0.31]),
  ],
  deadtree: [P(cyl4, [0x3a2a22], [0, 2.5, 0], [0.35, 5, 0.35]), P(box, [0x3a2a22], [0.7, 4.2, 0], [1.6, 0.25, 0.25], [0, 0, 0.6]), P(box, [0x3a2a22], [-0.6, 3.4, 0.2], [1.3, 0.22, 0.22], [0, 0.5, -0.7])],
};

function addPlants(group: THREE.Group, spots: { x: number; y: number; z: number; s: number; yaw: number; kind: Plant }[], r: () => number): void {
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
        m.compose(new THREE.Vector3(sp.x, sp.y - 0.3, sp.z), q, new THREE.Vector3(sp.s, sp.s, sp.s)).multiply(part.local);
        im.setMatrixAt(k, m);
        im.setColorAt(k, col.set(part.colors[Math.floor(r() * part.colors.length)]!));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = true;
      group.add(im);
    }
  }
}
