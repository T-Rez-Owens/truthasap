/**
 * A track is a closed road ribbon sampled about every metre along a smooth
 * curve through hand-placed or generated points, plus optional side roads
 * ("spurs") that leave the main road and rejoin it further on: the split-road
 * shortcuts. Cars live in "track space": which sample they are near, how far
 * along it, and how far left or right of the middle.
 *
 * The land is shaped around the roads (see terrain.ts): you can drive off
 * onto it, slower, but a drop, the water or a gap means a reset.
 */

import type { AnimalKind } from "./critters";

export type Vec3 = [number, number, number];

/**
 * Road surfaces. Each slows most cars, but one car is at home on it: hippos
 * in water, monster trucks on rough sand, slugs in mud, T-Rex in ash, and the
 * dragon keeps its grip on ice.
 */
export type Surface = "water" | "rough" | "ice" | "mud" | "ash";

export interface TrackPoint {
  x: number;
  z: number;
  y: number;
  /** Full road width in metres. */
  w: number;
  /** Wall on the left or right edge from this point to the next one. */
  wallL?: boolean;
  wallR?: boolean;
  /** Ground type from this point to the next one. */
  surface?: Surface;
}

/**
 * What kind of split-road shortcut a spur is, which decides who takes it:
 * - shortcut: anyone, a gamble
 * - highjump: has a flat gap only a big jump (or a glide) can clear
 * - rough: sand and rocks; the monster truck rolls over them
 * - water: a swampy channel; the hippo swims through
 * - narrow: a single-lane path where slime blocks passing
 */
export type SpurKind = "shortcut" | "highjump" | "rough" | "water" | "narrow";

export interface SpurDef {
  kind: SpurKind;
  /** First point sits beside the main road where it forks; last where it rejoins. */
  points: TrackPoint[];
}

export type ThemeId =
  | "creek"
  | "beach"
  | "flowers"
  | "garden"
  | "swamp"
  | "jungle"
  | "desert"
  | "volcano"
  | "ice";

export interface TrackDef {
  id: string;
  name: string;
  theme: ThemeId;
  laps: number;
  /** Height of the valley floor below the roads. */
  floorY: number;
  points: TrackPoint[];
  spurs?: SpurDef[];
  /** Open gaps in the road (jumps): road is missing from `from` to `to`. */
  gaps: { from: Vec3; to: Vec3; flat?: boolean }[];
  waterfalls: { at: Vec3 }[];
  /** Big stones that slam down on the road and flatten cars. */
  stompers: { at: Vec3; offset: number }[];
  /**
   * Animals on the road: hitting one bumps you back and slows you. `u` is
   * metres right of the middle; crossing animals wander from side to side.
   */
  rocks: { at: Vec3; u: number; r: number; kind?: AnimalKind; move?: "rest" | "cross" }[];
  /** Where a car's power works best; computer drivers use it there. */
  powerSpots?: Vec3[];
  /** Counts for the shortcut rules, filled in by the track generator. */
  meta?: { openShortcuts: number; splitShortcuts: number; crossover: "later" | "earlier" | null; lobe: boolean };
}

export const FLAG_GAP = 1;
export const FLAG_WALL_L = 2;
export const FLAG_WALL_R = 4;
/** CPU drivers boost here: the run-up to a jump. */
export const FLAG_BOOST = 8;
export const FLAG_WATERFALL = 16;
/** The few samples just before a gap: never a respawn point. */
export const FLAG_LIP = 32;
export const FLAG_WATER = 64;
export const FLAG_ROUGH = 128;
export const FLAG_ICE = 256;
export const FLAG_MUD = 4096;
export const FLAG_ASH = 8192;
export const FLAG_SPUR = 512;
/** Computer drivers jump here: the edge of a flat gap with no ramp. */
export const FLAG_JUMP = 1024;
export const FLAG_POWER = 2048;

export interface Spur {
  kind: SpurKind;
  /** Main sample where it forks off, and where it rejoins. */
  from: number;
  to: number;
  /** First and last sample of the spur itself. */
  first: number;
  last: number;
}

export interface Track {
  def: TrackDef;
  /** Samples in the main loop; spur samples come after them. */
  n: number;
  total: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  /** Horizontal unit tangent. Right is (-tz, tx). */
  tx: Float32Array;
  tz: Float32Array;
  hw: Float32Array;
  flags: Uint16Array;
  /** Next and previous sample along the road (-1 for none). */
  next: Int32Array;
  prev: Int32Array;
  /** A spur's first sample, for the main sample where it forks off (else -1). */
  fork: Int32Array;
  /** A spur's last sample, for the main sample where it rejoins (else -1). */
  join: Int32Array;
  /** Lap progress of each sample, measured in main-loop samples. */
  prog: Float32Array;
  spurs: Spur[];
  length: number;
  /** Heading change per metre, signed, smoothed. */
  curve: Float32Array;
  grid: Map<string, number[]>;
}

const CELL = 8;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function wrap(i: number, n: number): number {
  return ((i % n) + n) % n;
}

interface Sampled {
  x: number[];
  y: number[];
  z: number[];
  w: number[];
  f: number[];
}

function flagsOf(p: TrackPoint): number {
  let f = (p.wallL ? FLAG_WALL_L : 0) | (p.wallR ? FLAG_WALL_R : 0);
  if (p.surface === "water") f |= FLAG_WATER;
  else if (p.surface === "rough") f |= FLAG_ROUGH;
  else if (p.surface === "ice") f |= FLAG_ICE;
  else if (p.surface === "mud") f |= FLAG_MUD;
  else if (p.surface === "ash") f |= FLAG_ASH;
  return f;
}

/** Even samples along a Catmull-Rom curve through pts (closed loop, or open with phantom ends). */
function sampleCurve(pts: TrackPoint[], closed: boolean, spacing: number, out: Sampled, ends?: [TrackPoint, TrackPoint]): void {
  const m = pts.length;
  const spans = closed ? m : m - 1;
  const at = (k: number): TrackPoint => {
    if (closed) return pts[wrap(k, m)]!;
    if (k < 0) return ends![0];
    if (k >= m) return ends![1];
    return pts[k]!;
  };
  for (let k = 0; k < spans; k++) {
    const a = at(k - 1);
    const b = at(k);
    const c = at(k + 1);
    const d = at(k + 2);
    const fine: { x: number; y: number; z: number; s: number }[] = [];
    let s = 0;
    let lx = b.x;
    let lz = b.z;
    for (let j = 0; j <= 64; j++) {
      const t = j / 64;
      const x = catmull(a.x, b.x, c.x, d.x, t);
      const z = catmull(a.z, b.z, c.z, d.z, t);
      const y = catmull(a.y, b.y, c.y, d.y, t);
      s += Math.hypot(x - lx, z - lz);
      lx = x;
      lz = z;
      fine.push({ x, y, z, s });
    }
    const count = Math.max(1, Math.round(s / spacing));
    let f = 0;
    for (let q = 0; q < count; q++) {
      const target = (q / count) * s;
      while (f < fine.length - 2 && fine[f + 1]!.s < target) f++;
      const p = fine[f]!;
      const nxt = fine[f + 1]!;
      const u = nxt.s > p.s ? (target - p.s) / (nxt.s - p.s) : 0;
      out.x.push(p.x + (nxt.x - p.x) * u);
      out.z.push(p.z + (nxt.z - p.z) * u);
      out.y.push(p.y + (nxt.y - p.y) * u);
      const tt = q / count;
      out.w.push(b.w + (c.w - b.w) * (tt * tt * (3 - 2 * tt)));
      out.f.push(flagsOf(b));
    }
  }
}

export function buildTrack(def: TrackDef, spacing = 1): Track {
  const main: Sampled = { x: [], y: [], z: [], w: [], f: [] };
  sampleCurve(def.points, true, spacing, main);
  const n = main.x.length;

  // Main-loop tangents first: spurs need them to find their fork points.
  const mtx = (i: number) => main.x[wrap(i + 1, n)]! - main.x[wrap(i - 1, n)]!;
  const mtz = (i: number) => main.z[wrap(i + 1, n)]! - main.z[wrap(i - 1, n)]!;
  const nearestMain = (x: number, y: number, z: number) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const d = (main.x[i]! - x) ** 2 + (main.z[i]! - z) ** 2 + 4 * (main.y[i]! - y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };

  const all: Sampled = { x: [...main.x], y: [...main.y], z: [...main.z], w: [...main.w], f: [...main.f] };
  const spurs: Spur[] = [];
  for (const sd of def.spurs ?? []) {
    const p0 = sd.points[0]!;
    const pl = sd.points[sd.points.length - 1]!;
    const a = nearestMain(p0.x, p0.y, p0.z);
    const b = nearestMain(pl.x, pl.y, pl.z);
    const ta = Math.hypot(mtx(a), mtz(a)) || 1;
    const tb = Math.hypot(mtx(b), mtz(b)) || 1;
    const ends: [TrackPoint, TrackPoint] = [
      { ...p0, x: p0.x - (mtx(a) / ta) * 12, z: p0.z - (mtz(a) / ta) * 12 },
      { ...pl, x: pl.x + (mtx(b) / tb) * 12, z: pl.z + (mtz(b) / tb) * 12 },
    ];
    const s: Sampled = { x: [], y: [], z: [], w: [], f: [] };
    sampleCurve(sd.points, false, spacing, s, ends);
    const first = all.x.length;
    for (let k = 0; k < s.x.length; k++) {
      all.x.push(s.x[k]!);
      all.y.push(s.y[k]!);
      all.z.push(s.z[k]!);
      all.w.push(s.w[k]!);
      all.f.push(s.f[k]! | FLAG_SPUR);
    }
    spurs.push({ kind: sd.kind, from: a, to: b, first, last: all.x.length - 1 });
  }

  const total = all.x.length;
  const track: Track = {
    def,
    n,
    total,
    px: Float32Array.from(all.x),
    py: Float32Array.from(all.y),
    pz: Float32Array.from(all.z),
    tx: new Float32Array(total),
    tz: new Float32Array(total),
    hw: Float32Array.from(all.w.map((w) => w / 2)),
    flags: Uint16Array.from(all.f),
    next: new Int32Array(total),
    prev: new Int32Array(total),
    fork: new Int32Array(total).fill(-1),
    join: new Int32Array(total).fill(-1),
    prog: new Float32Array(total),
    spurs,
    length: 0,
    curve: new Float32Array(total),
    grid: new Map(),
  };
  for (let i = 0; i < n; i++) {
    track.next[i] = wrap(i + 1, n);
    track.prev[i] = wrap(i - 1, n);
    track.prog[i] = i;
  }
  for (const sp of spurs) {
    const m = sp.last - sp.first + 1;
    const span = wrap(sp.to - sp.from, n);
    for (let k = 0; k < m; k++) {
      const i = sp.first + k;
      track.next[i] = k === m - 1 ? sp.to : i + 1;
      track.prev[i] = k === 0 ? sp.from : i - 1;
      track.prog[i] = (sp.from + (span * (k + 1)) / (m + 1)) % n;
    }
    track.fork[sp.from] = sp.first;
    track.join[sp.to] = sp.last;
  }

  let totalLen = 0;
  for (let i = 0; i < total; i++) {
    const j = track.next[i]!;
    const h = track.prev[i]!;
    let dx = track.px[j]! - track.px[h]!;
    let dz = track.pz[j]! - track.pz[h]!;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    track.tx[i] = dx;
    track.tz[i] = dz;
    if (i < n) totalLen += Math.hypot(track.px[j]! - track.px[i]!, track.pz[j]! - track.pz[i]!);
  }
  track.length = totalLen;

  // Signed heading change per metre over a short window.
  const walk = (i: number, k: number) => {
    let j = i;
    for (let s = 0; s < Math.abs(k); s++) j = k > 0 ? track.next[j]! : track.prev[j]!;
    return j;
  };
  const raw = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const a = walk(i, -3);
    const b = walk(i, 3);
    raw[i] = angleDiff(Math.atan2(track.tx[b]!, track.tz[b]!), Math.atan2(track.tx[a]!, track.tz[a]!)) / 6;
  }
  for (let i = 0; i < total; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += raw[walk(i, k)]!;
    track.curve[i] = sum / 9;
  }

  for (const g of def.gaps) {
    const a = nearestSample(track, g.from);
    const b = nearestSample(track, g.to);
    for (let i = a, guard = 0; i !== b && guard < 400; i = track.next[i]!, guard++) track.flags[i]! |= FLAG_GAP;
    // Walls along the landing, so a wobbly landing costs speed, not a life.
    let land = b;
    for (let k = 0; k < 60; k++) {
      if (track.fork[land]! >= 0 || track.join[land]! >= 0) break;
      track.flags[land]! |= FLAG_WALL_L | FLAG_WALL_R;
      land = track.next[land]!;
    }
    let j = a;
    for (let k = 1; k <= 45; k++) {
      j = track.prev[j]!;
      track.flags[j]! |= FLAG_BOOST;
      if (k <= 14) track.flags[j]! |= FLAG_LIP;
      if (g.flat && k <= 3) track.flags[j]! |= FLAG_JUMP;
    }
  }
  // The start straight and grid have walls: a pack of six shouldn't shove anyone off.
  for (let k = -40; k <= 30; k++) {
    const i = wrap(k, n);
    if (!(track.flags[i]! & FLAG_GAP) && track.fork[i]! < 0 && track.join[i]! < 0) track.flags[i]! |= FLAG_WALL_L | FLAG_WALL_R;
  }
  for (const w of def.waterfalls) {
    const a = nearestSample(track, w.at);
    let j = a;
    for (let k = 0; k < 2; k++) j = track.prev[j]!;
    for (let k = 0; k < 5; k++) {
      track.flags[j]! |= FLAG_WATERFALL;
      j = track.next[j]!;
    }
  }
  for (const p of def.powerSpots ?? []) {
    let j = nearestSample(track, p);
    for (let k = 0; k < 6; k++) {
      track.flags[j]! |= FLAG_POWER;
      j = track.next[j]!;
    }
  }

  for (let i = 0; i < total; i++) {
    if (track.flags[i]! & FLAG_GAP) continue;
    const key = cellKey(track.px[i]!, track.pz[i]!);
    const list = track.grid.get(key);
    if (list) list.push(i);
    else track.grid.set(key, [i]);
  }
  return track;
}

function cellKey(x: number, z: number): string {
  return `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
}

export function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Nearest sample to a point, preferring samples at a similar height. */
export function nearestSample(track: Track, p: Vec3, mainOnly = false): number {
  let best = 0;
  let bestD = Infinity;
  const end = mainOnly ? track.n : track.total;
  for (let i = 0; i < end; i++) {
    const dx = track.px[i]! - p[0];
    const dz = track.pz[i]! - p[2];
    const dy = track.py[i]! - p[1];
    const d = dx * dx + dz * dz + dy * dy * 4;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export interface TrackPos {
  i: number;
  /** Metres right of the middle. */
  u: number;
  /** Road height at the point. */
  y: number;
}

/** Track-space coordinates of (x, z) relative to sample i. */
export function localAt(track: Track, i: number, x: number, z: number): TrackPos {
  const tx = track.tx[i]!;
  const tz = track.tz[i]!;
  const dx = x - track.px[i]!;
  const dz = z - track.pz[i]!;
  const along = dx * tx + dz * tz;
  const u = -dx * tz + dz * tx;
  const j = along >= 0 ? track.next[i]! : track.prev[i]!;
  const seg = Math.hypot(track.px[j]! - track.px[i]!, track.pz[j]! - track.pz[i]!) || 1;
  const f = Math.min(1, Math.abs(along) / seg);
  const y = track.py[i]! + (track.py[j]! - track.py[i]!) * f;
  return { i, u, y };
}

const stamp = { list: new Int32Array(0), gen: 0 };

/**
 * Nearest road sample near the hint, searching the roads within a few steps
 * of it (both ways round every fork) and ignoring road at a very different
 * height (a bridge above or below).
 */
export function findLocal(track: Track, x: number, y: number, z: number, hint: number, back = 8, fwd = 14, maxDy = 5): number {
  if (stamp.list.length < track.total) stamp.list = new Int32Array(track.total);
  const gen = ++stamp.gen;
  let best = hint;
  let bestD = Infinity;
  const consider = (i: number) => {
    const dy = track.py[i]! - y;
    if (Math.abs(dy) > maxDy) return;
    const dx = track.px[i]! - x;
    const dz = track.pz[i]! - z;
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  };
  // Walk forward and back, following forks and joins too.
  const stack: [number, number, number][] = [[hint, fwd, 1], [hint, back, -1]];
  while (stack.length) {
    const [i, left, dir] = stack.pop()!;
    if (stamp.list[i] === gen && i !== hint) continue;
    stamp.list[i] = gen;
    consider(i);
    if (left <= 0) continue;
    if (dir > 0) {
      const nx = track.next[i]!;
      if (nx >= 0) stack.push([nx, left - 1, 1]);
      const f = track.fork[i]!;
      if (f >= 0) stack.push([f, left - 1, 1]);
    } else {
      const pv = track.prev[i]!;
      if (pv >= 0) stack.push([pv, left - 1, -1]);
      const jn = track.join[i]!;
      if (jn >= 0) stack.push([jn, left - 1, -1]);
    }
  }
  return best;
}

/**
 * Where a falling car touches road between two heights, if anywhere: the
 * highest road surface under (x, z) that it passed through this step.
 */
export function findLanding(track: Track, x: number, z: number, yBefore: number, yAfter: number): TrackPos | null {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  let best: TrackPos | null = null;
  for (let ox = -1; ox <= 1; ox++) {
    for (let oz = -1; oz <= 1; oz++) {
      const list = track.grid.get(`${cx + ox},${cz + oz}`);
      if (!list) continue;
      for (const i of list) {
        const dx = x - track.px[i]!;
        const dz = z - track.pz[i]!;
        const hw = track.hw[i]!;
        if (dx * dx + dz * dz > (hw + 1) * (hw + 1)) continue;
        const along = dx * track.tx[i]! + dz * track.tz[i]!;
        if (Math.abs(along) > 0.75) continue; // only the sample beside us
        const p = localAt(track, i, x, z);
        if (Math.abs(p.u) > hw) continue;
        if (p.y > yBefore + 0.35 || p.y < yAfter - 0.05) continue;
        if (!best || p.y > best.y) best = p;
      }
    }
  }
  return best;
}

/** Is there any road under (x, z) at all, below the given height? */
export function roadBelow(track: Track, x: number, z: number, y: number): number | null {
  const p = findLanding(track, x, z, y, -1e6);
  return p ? p.y : null;
}

/** Index on the main loop, wrapped. */
export function wrapIndex(track: Track, i: number): number {
  return wrap(i, track.n);
}

/** Heading (yaw) that faces along the road at sample i. */
export function headingAt(track: Track, i: number): number {
  return Math.atan2(track.tx[i]!, track.tz[i]!);
}

/** The spur starting or containing sample i, if any. */
export function spurOf(track: Track, i: number): Spur | undefined {
  if (i < track.n) return undefined;
  return track.spurs.find((s) => i >= s.first && i <= s.last);
}
