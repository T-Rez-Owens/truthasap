/**
 * The land the roads run through. It is shaped around the roads so they sit
 * on the ground, on banks and in cuttings, and climb with the hills. A creek
 * runs beside the road and tumbles off a cliff as a waterfall across it, the
 * jumps leap gullies, and the hills rise to mountains at the edge. Cars can
 * drive on it (slower than on the road); water and lava are where you fall in.
 *
 * No drawing here: the race uses it for physics and world.ts draws it.
 */
import { FLAG_GAP, FLAG_WATERFALL, type ThemeId, type Track } from "./track";

export type WaterKind = "water" | "lava" | "none";

export interface Terrain {
  x0: number;
  z0: number;
  cell: number;
  nx: number;
  nz: number;
  /** Ground height at each grid corner. */
  h: Float32Array;
  /** Water (or lava) surface height at each grid corner; -Infinity where dry. */
  w: Float32Array;
  kind: WaterKind;
  /** Lowest ground anywhere. */
  low: number;
  /** The creek's path with its water level, for the world to draw ripples along. */
  creek: { x: number; z: number; y: number }[];
  /** Waterfalls across the road: the cliff side (+1 right, -1 left) and the cliff top. */
  falls: { i: number; side: number; top: number }[];
}

interface Land {
  kind: WaterKind;
  /** Height of the hills away from the road. */
  hills: number;
  creek: boolean;
  /** Sea along one side of the map (beach). */
  sea: boolean;
  /** Standing water in every hollow (swamp). */
  table: boolean;
}

const LAND: Record<ThemeId, Land> = {
  creek: { kind: "water", hills: 12, creek: true, sea: false, table: false },
  beach: { kind: "water", hills: 6, creek: false, sea: true, table: false },
  flowers: { kind: "water", hills: 9, creek: true, sea: false, table: false },
  garden: { kind: "water", hills: 5, creek: true, sea: false, table: false },
  swamp: { kind: "water", hills: 3, creek: true, sea: false, table: true },
  jungle: { kind: "water", hills: 14, creek: true, sea: false, table: false },
  desert: { kind: "none", hills: 10, creek: false, sea: false, table: false },
  volcano: { kind: "lava", hills: 14, creek: true, sea: false, table: false },
  ice: { kind: "water", hills: 12, creek: true, sea: false, table: false },
};

function hash(seed: number, x: number, z: number): number {
  let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(z, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(seed: number, x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash(seed, xi, zi);
  const b = hash(seed, xi + 1, zi);
  const c = hash(seed, xi, zi + 1);
  const d = hash(seed, xi + 1, zi + 1);
  return (a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz) * 2 - 1;
}

function fbm(seed: number, x: number, z: number): number {
  return valueNoise(seed, x / 90, z / 90) * 0.6 + valueNoise(seed + 1, x / 40, z / 40) * 0.3 + valueNoise(seed + 2, x / 17, z / 17) * 0.1;
}

function seedOf(id: string): number {
  let h = 2166136261;
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  return h >>> 0;
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Distance from a point to segment ab, and how far along it (0 to 1). */
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return [Math.hypot(px - (ax + dx * t), pz - (az + dz * t)), t];
}

export function buildTerrain(track: Track): Terrain {
  const t = track;
  const land = LAND[t.def.theme] ?? LAND.creek;
  const seed = seedOf(t.def.id);
  const cell = 4;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;
  let sumY = 0;
  for (let i = 0; i < t.total; i++) {
    minX = Math.min(minX, t.px[i]!);
    maxX = Math.max(maxX, t.px[i]!);
    minZ = Math.min(minZ, t.pz[i]!);
    maxZ = Math.max(maxZ, t.pz[i]!);
    minY = Math.min(minY, t.py[i]!);
    sumY += t.py[i]!;
  }
  const meanY = sumY / t.total;
  const margin = 150;
  const x0 = minX - margin;
  const z0 = minZ - margin;
  const nx = Math.ceil((maxX - minX + margin * 2) / cell) + 1;
  const nz = Math.ceil((maxZ - minZ + margin * 2) / cell) + 1;
  const N = nx * nz;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const radius = Math.max(maxX - minX, maxZ - minZ) / 2;

  // Nearest road for every grid corner. Where roads cross, the lower road
  // shapes the ground (the upper one passes over on its jump).
  const nearD = new Float32Array(N).fill(Infinity);
  const nearI = new Int32Array(N).fill(-1);
  const reach = 30;
  for (let i = 0; i < t.total; i++) {
    if (t.flags[i]! & FLAG_GAP) continue;
    const hw = t.hw[i]!;
    const r = hw + reach;
    const gx0 = Math.max(0, Math.floor((t.px[i]! - r - x0) / cell));
    const gx1 = Math.min(nx - 1, Math.ceil((t.px[i]! + r - x0) / cell));
    const gz0 = Math.max(0, Math.floor((t.pz[i]! - r - z0) / cell));
    const gz1 = Math.min(nz - 1, Math.ceil((t.pz[i]! + r - z0) / cell));
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const k = gz * nx + gx;
        const d = Math.hypot(x0 + gx * cell - t.px[i]!, z0 + gz * cell - t.pz[i]!) - hw;
        const cur = nearI[k]!;
        if (cur < 0) {
          nearD[k] = d;
          nearI[k] = i;
          continue;
        }
        // On both roads' surface: the lower one wins.
        if (d < 1 && nearD[k]! < 1) {
          if (t.py[i]! < t.py[cur]! - 2) {
            nearD[k] = d;
            nearI[k] = i;
          } else if (Math.abs(t.py[i]! - t.py[cur]!) <= 2 && d < nearD[k]!) {
            nearD[k] = d;
            nearI[k] = i;
          }
        } else if (d < nearD[k]! && !(nearD[k]! < 1 && t.py[i]! > t.py[cur]! + 2)) {
          nearD[k] = d;
          nearI[k] = i;
        }
      }
    }
  }

  // The lie of the land: roughly the road's own height near the road,
  // blurred, so the hills follow the roads.
  const base = new Float32Array(N);
  for (let k = 0; k < N; k++) base[k] = nearI[k]! >= 0 ? t.py[nearI[k]!]! : meanY;
  const tmp = new Float32Array(N);
  for (let pass = 0; pass < 10; pass++) {
    for (let gz = 0; gz < nz; gz++) {
      for (let gx = 0; gx < nx; gx++) {
        let s = 0;
        let c = 0;
        for (let dz = -1; dz <= 1; dz++) {
          const zz = gz + dz;
          if (zz < 0 || zz >= nz) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = gx + dx;
            if (xx < 0 || xx >= nx) continue;
            s += base[zz * nx + xx]!;
            c++;
          }
        }
        tmp[gz * nx + gx] = s / c;
      }
    }
    base.set(tmp);
  }

  const h = new Float32Array(N);
  const w = new Float32Array(N).fill(-Infinity);
  const seaLevel = minY - 2.5;
  for (let gz = 0; gz < nz; gz++) {
    for (let gx = 0; gx < nx; gx++) {
      const k = gz * nx + gx;
      const x = x0 + gx * cell;
      const z = z0 + gz * cell;
      const d = nearD[k]!;
      const away = smooth((Math.min(d, 90) - 10) / 60);
      let natural = base[k]! + fbm(seed, x, z) * land.hills * (0.25 + away);
      // Mountains rise round the edge of the map.
      const dc = Math.hypot(x - cx, z - cz) - radius - 30;
      if (dc > 0) natural += (dc * 0.35) ** 1.25 * (0.7 + 0.6 * (fbm(seed + 7, x, z) + 1) * 0.5);
      if (land.sea) {
        // The shore: the land falls away into the sea on one side.
        const side = (x - cx) / (radius + 40);
        if (side > 0.55) natural = Math.min(natural, seaLevel + 1 - (side - 0.55) * 60);
      }
      let y = natural;
      if (nearI[k]! >= 0) {
        const ry = t.py[nearI[k]!]! - 0.35;
        if (d <= 1) y = ry;
        else if (d < 18) y = ry + (natural - ry) * smooth((d - 1) / 17);
      }
      h[k] = y;
      if (land.sea && y < seaLevel) w[k] = seaLevel;
    }
  }

  // Gullies under the jumps (not where the jump crosses another road).
  for (let i = 0; i < t.total; i++) {
    if (!(t.flags[i]! & FLAG_GAP)) continue;
    let crossing = false;
    for (let j = 0; j < t.total && !crossing; j++) {
      if (t.flags[j]! & FLAG_GAP) continue;
      if (Math.abs(t.px[j]! - t.px[i]!) < 12 && Math.abs(t.pz[j]! - t.pz[i]!) < 12 && t.py[j]! < t.py[i]! - 4) crossing = true;
    }
    if (crossing) continue;
    const hw = t.hw[i]!;
    const floor = t.py[i]! - 11;
    const water = floor + 3;
    const r = hw + 26;
    const gx0 = Math.max(0, Math.floor((t.px[i]! - r - x0) / cell));
    const gx1 = Math.min(nx - 1, Math.ceil((t.px[i]! + r - x0) / cell));
    const gz0 = Math.max(0, Math.floor((t.pz[i]! - r - z0) / cell));
    const gz1 = Math.min(nz - 1, Math.ceil((t.pz[i]! + r - z0) / cell));
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const k = gz * nx + gx;
        // Only across the gap, not along the road either side of it.
        const ex = x0 + gx * cell - t.px[i]!;
        const ez = z0 + gz * cell - t.pz[i]!;
        const along = Math.abs(ex * t.tx[i]! + ez * t.tz[i]!);
        if (along > 3.5) continue;
        const across = Math.abs(-ex * t.tz[i]! + ez * t.tx[i]!);
        const target = floor + Math.max(0, across - hw - 4) * 0.5;
        if (target < h[k]!) h[k] = target;
        if (land.kind !== "none" && h[k]! < water) w[k] = Math.max(w[k]!, water);
      }
    }
  }

  // The creek: it pours off a cliff across the road at the waterfall, runs
  // down beside the road and passes under the next jump.
  const creek: { x: number; z: number; y: number }[] = [];
  const falls: Terrain["falls"] = [];
  // A cliff beside the road at a waterfall, for the water to fall from.
  const raiseCliff = (W: number, side: number, top: number) => {
    const hwW = t.hw[W]!;
    const r = 60;
    const gx0 = Math.max(0, Math.floor((t.px[W]! - r - x0) / cell));
    const gx1 = Math.min(nx - 1, Math.ceil((t.px[W]! + r - x0) / cell));
    const gz0 = Math.max(0, Math.floor((t.pz[W]! - r - z0) / cell));
    const gz1 = Math.min(nz - 1, Math.ceil((t.pz[W]! + r - z0) / cell));
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const k = gz * nx + gx;
        const ex = x0 + gx * cell - t.px[W]!;
        const ez = z0 + gz * cell - t.pz[W]!;
        const along = ex * t.tx[W]! + ez * t.tz[W]!;
        const across = (-ex * t.tz[W]! + ez * t.tx[W]!) * side;
        if (across < hwW + 1.5) continue;
        const fall = 1 - smooth((Math.abs(along) - 8) / 26);
        const out = smooth((across - hwW - 1.5) / 3);
        const cliff = top + 1 + fbm(seed + 3, ex, ez) * 2;
        const y = h[k]! + (cliff - h[k]!) * fall * out;
        if (y > h[k]!) h[k] = y;
      }
    }
  };
  // A pool beside the road where a waterfall without a creek lands.
  const pool = (W: number, side: number) => {
    const px = t.px[W]! - t.tz[W]! * side * (t.hw[W]! + 9);
    const pz = t.pz[W]! + t.tx[W]! * side * (t.hw[W]! + 9);
    const lvl = t.py[W]! - 3;
    for (let gz = 0; gz < nz; gz++) {
      for (let gx = 0; gx < nx; gx++) {
        const d = Math.hypot(x0 + gx * cell - px, z0 + gz * cell - pz);
        if (d > 16) continue;
        const k = gz * nx + gx;
        if (nearD[k]! <= 1) continue;
        const target = lvl - 1.5 + Math.max(0, d - 7) * 0.9;
        if (target < h[k]!) h[k] = target;
        if (d < 8 && h[k]! < lvl) w[k] = Math.max(w[k]!, lvl);
      }
    }
  };

  const fallStarts: number[] = [];
  for (let i = 0; i < t.n; i++) if (t.flags[i]! & FLAG_WATERFALL && !(t.flags[t.prev[i]!]! & FLAG_WATERFALL)) fallStarts.push(t.next[t.next[i]!]!);
  // Without a waterfall the creek still comes down from the hills to the road.
  const fallAt = fallStarts.length ? fallStarts[0]! : land.creek && land.kind !== "none" ? Math.round(t.n * 0.25) : -1;
  const hasFall = fallStarts.length > 0;
  if (land.creek && land.kind !== "none" && fallAt >= 0) {
    const W = fallAt;
    // Which side of the road has room for the creek?
    const conflicts = (s: number) => {
      let c = 0;
      for (let k = 0; k < 220; k += 6) {
        let i = W;
        for (let q = 0; q < k; q++) i = t.next[i]!;
        const ox = t.px[i]! - t.tz[i]! * s * (t.hw[i]! + 12);
        const oz = t.pz[i]! + t.tx[i]! * s * (t.hw[i]! + 12);
        for (let j = 0; j < t.total; j += 3) {
          const ring = Math.min(Math.abs(j - i), t.n - Math.abs(j - i));
          if (j < t.n && ring < 30) continue;
          if (Math.hypot(t.px[j]! - ox, t.pz[j]! - oz) < t.hw[j]! + 6) {
            c++;
            break;
          }
        }
      }
      return c;
    };
    const s = conflicts(1) <= conflicts(-1) ? 1 : -1;
    const top = hasFall ? t.py[W]! + 11 : t.py[W]! - 1;
    if (hasFall) falls.push({ i: W, side: -s, top });
    // Upstream, on the cliff: from the far hills down to the cliff edge.
    for (let q = 6; q >= (hasFall ? 1 : 2); q--) {
      const off = (hasFall ? -s : s) * (t.hw[W]! + q * 9);
      creek.push({ x: t.px[W]! - t.tz[W]! * off, z: t.pz[W]! + t.tx[W]! * off, y: top + q * 0.5 });
    }
    // Downstream, beside the road until a gap or about 220 m.
    let i = W;
    let level = t.py[W]! - 3.5;
    let crossed = false;
    for (let k = 0; k < 400; k++) {
      i = t.next[i]!;
      if (t.flags[i]! & FLAG_GAP) {
        // Under the jump, then away from the road on the other side.
        level = Math.min(level, t.py[i]! - 8);
        creek.push({ x: t.px[i]!, z: t.pz[i]!, y: level });
        const ax = -t.tz[i]! * -s;
        const az = t.tx[i]! * -s;
        for (let q = 1; q <= 8; q++) creek.push({ x: t.px[i]! + ax * q * 16, z: t.pz[i]! + az * q * 16, y: level - q * 0.6 });
        crossed = true;
        break;
      }
      if (k % 5 === 0) {
        level = Math.min(level - 0.03 * 5, t.py[i]! - 3);
        const off = s * (t.hw[i]! + 11);
        creek.push({ x: t.px[i]! - t.tz[i]! * off, z: t.pz[i]! + t.tx[i]! * off, y: level });
      }
      if (k > 220) break;
    }
    if (!crossed) {
      // Off into the hills.
      const ax = -t.tz[i]! * s;
      const az = t.tx[i]! * s;
      const last = creek[creek.length - 1]!;
      for (let q = 1; q <= 8; q++) creek.push({ x: last.x + ax * q * 16, z: last.z + az * q * 16, y: last.y - q * 0.5 });
    }

    if (hasFall) raiseCliff(W, -s, top);

    // Carve the channel and fill it with water.
    for (let gz = 0; gz < nz; gz++) {
      for (let gx = 0; gx < nx; gx++) {
        const k = gz * nx + gx;
        const x = x0 + gx * cell;
        const z = z0 + gz * cell;
        let best = Infinity;
        let lvl = 0;
        for (let q = 0; q < creek.length - 1; q++) {
          const a = creek[q]!;
          const b = creek[q + 1]!;
          if (Math.abs(x - a.x) > 40 && Math.abs(x - b.x) > 40) continue;
          if (Math.abs(z - a.z) > 40 && Math.abs(z - b.z) > 40) continue;
          const [d, f] = segDist(x, z, a.x, a.z, b.x, b.z);
          if (d < best) {
            best = d;
            lvl = a.y + (b.y - a.y) * f;
          }
        }
        if (best > 13) continue;
        const onRoad = nearD[k]! <= 1 && nearI[k]! >= 0;
        // Under a road the creek only passes where there's room (a bridge).
        if (onRoad && lvl > t.py[nearI[k]!]! - 3) continue;
        const width = 4.5;
        const target = lvl - 1.4 + Math.max(0, best - width) * 0.9;
        if (target < h[k]!) h[k] = target;
        if (best <= width + 1.5 && h[k]! < lvl) w[k] = Math.max(w[k]!, lvl);
      }
    }
  }

  // More waterfalls along the way: a cliff on one side, a pool on the other.
  if (land.kind === "water") {
    for (const W of fallStarts.slice(1)) {
      const top = t.py[W]! + 11;
      raiseCliff(W, -1, top);
      pool(W, 1);
      falls.push({ i: W, side: -1, top });
    }
  }

  // Swamps: standing water in every hollow.
  if (land.table) {
    const table = minY - 1.2;
    for (let k = 0; k < N; k++) if (h[k]! < table && !(nearD[k]! <= 1)) w[k] = Math.max(w[k]!, table);
  }

  let low = Infinity;
  for (let k = 0; k < N; k++) low = Math.min(low, h[k]!);
  return { x0, z0, cell, nx, nz, h, w, kind: land.kind, low, creek, falls };
}

function corner(T: Terrain, arr: Float32Array, x: number, z: number): [number, number, number, number, number, number] | null {
  const fx = (x - T.x0) / T.cell;
  const fz = (z - T.z0) / T.cell;
  const gx = Math.floor(fx);
  const gz = Math.floor(fz);
  if (gx < 0 || gz < 0 || gx >= T.nx - 1 || gz >= T.nz - 1) return null;
  const k = gz * T.nx + gx;
  return [arr[k]!, arr[k + 1]!, arr[k + T.nx]!, arr[k + T.nx + 1]!, fx - gx, fz - gz];
}

/** Ground height under a point (very high outside the map, like a cliff). */
export function groundAt(T: Terrain, x: number, z: number): number {
  const c = corner(T, T.h, x, z);
  if (!c) return 1e4;
  const [a, b, d, e, u, v] = c;
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + d * (1 - u) * v + e * u * v;
}

/** Water (or lava) surface height at a point, or -Infinity where it's dry. */
export function waterAt(T: Terrain, x: number, z: number): number {
  const c = corner(T, T.w, x, z);
  if (!c) return -Infinity;
  const [a, b, d, e, u, v] = c;
  // Water at the nearest corner, if the ground there is below it.
  const wl = u < 0.5 ? (v < 0.5 ? a : d) : v < 0.5 ? b : e;
  if (!Number.isFinite(wl)) return -Infinity;
  return groundAt(T, x, z) < wl ? wl : -Infinity;
}

const cache = new WeakMap<Track, Terrain>();
/** The terrain for a track, built once. */
export function terrainOf(track: Track): Terrain {
  let T = cache.get(track);
  if (!T) {
    T = buildTerrain(track);
    cache.set(track, T);
  }
  return T;
}
