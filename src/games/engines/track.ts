/**
 * A track is a closed road ribbon sampled about every metre along a smooth
 * curve through hand-placed points. Cars live in "track space": which sample
 * they are near, how far along it, and how far left or right of the middle.
 *
 * Roads float above the valley floor on pillars. Leaving the road without a
 * wall means a fall, a big explosion and a respawn.
 */

export type Vec3 = [number, number, number];

export interface TrackPoint {
  x: number;
  z: number;
  y: number;
  /** Full road width in metres. */
  w: number;
  /** Wall on the left or right edge from this point to the next one. */
  wallL?: boolean;
  wallR?: boolean;
}

export interface TrackDef {
  id: string;
  name: string;
  biome: string;
  laps: number;
  /** Height of the valley floor below the roads. */
  floorY: number;
  points: TrackPoint[];
  /** Open gaps in the road (jumps): road is missing from `from` to `to`. */
  gaps: { from: Vec3; to: Vec3 }[];
  waterfalls: { at: Vec3 }[];
  /** Big stones that slam down on the road and flatten cars. */
  stompers: { at: Vec3; offset: number }[];
  /** Rocks on the road: hitting one slows you. `u` is metres right of the middle. */
  rocks: { at: Vec3; u: number; r: number }[];
}

export const FLAG_GAP = 1;
export const FLAG_WALL_L = 2;
export const FLAG_WALL_R = 4;
/** CPU drivers boost here: the run-up to a jump. */
export const FLAG_BOOST = 8;
export const FLAG_WATERFALL = 16;
/** The few samples just before a gap: never a respawn point. */
export const FLAG_LIP = 32;

export interface Track {
  def: TrackDef;
  n: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  /** Horizontal unit tangent. Right is (-tz, tx). */
  tx: Float32Array;
  tz: Float32Array;
  hw: Float32Array;
  flags: Uint8Array;
  /** Distance from the start line to each sample. */
  dist: Float32Array;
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

export function buildTrack(def: TrackDef, spacing = 1): Track {
  const pts = def.points;
  const m = pts.length;
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  const ws: number[] = [];
  const fl: number[] = [];

  for (let k = 0; k < m; k++) {
    const a = pts[wrap(k - 1, m)]!;
    const b = pts[k]!;
    const c = pts[wrap(k + 1, m)]!;
    const d = pts[wrap(k + 2, m)]!;
    // Fine pass to measure this span, then even samples along it.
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
    const spanLen = s;
    const count = Math.max(1, Math.round(spanLen / spacing));
    let f = 0;
    for (let q = 0; q < count; q++) {
      const target = (q / count) * spanLen;
      while (f < fine.length - 2 && fine[f + 1]!.s < target) f++;
      const p = fine[f]!;
      const nxt = fine[f + 1]!;
      const u = nxt.s > p.s ? (target - p.s) / (nxt.s - p.s) : 0;
      xs.push(p.x + (nxt.x - p.x) * u);
      zs.push(p.z + (nxt.z - p.z) * u);
      ys.push(p.y + (nxt.y - p.y) * u);
      const tt = q / count;
      ws.push(b.w + (c.w - b.w) * (tt * tt * (3 - 2 * tt)));
      fl.push((b.wallL ? FLAG_WALL_L : 0) | (b.wallR ? FLAG_WALL_R : 0));
    }
  }

  const n = xs.length;
  const track: Track = {
    def,
    n,
    px: Float32Array.from(xs),
    py: Float32Array.from(ys),
    pz: Float32Array.from(zs),
    tx: new Float32Array(n),
    tz: new Float32Array(n),
    hw: Float32Array.from(ws.map((w) => w / 2)),
    flags: Uint8Array.from(fl),
    dist: new Float32Array(n),
    length: 0,
    curve: new Float32Array(n),
    grid: new Map(),
  };

  let total = 0;
  for (let i = 0; i < n; i++) {
    const j = wrap(i + 1, n);
    const h = wrap(i - 1, n);
    let dx = track.px[j]! - track.px[h]!;
    let dz = track.pz[j]! - track.pz[h]!;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    track.tx[i] = dx;
    track.tz[i] = dz;
    track.dist[i] = total;
    total += Math.hypot(track.px[j]! - track.px[i]!, track.pz[j]! - track.pz[i]!);
  }
  track.length = total;

  // Signed heading change per metre over a short window.
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(track.tx[wrap(i - 3, n)]!, track.tz[wrap(i - 3, n)]!);
    const b = Math.atan2(track.tx[wrap(i + 3, n)]!, track.tz[wrap(i + 3, n)]!);
    raw[i] = angleDiff(b, a) / 6;
  }
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += raw[wrap(i + k, n)]!;
    track.curve[i] = sum / 9;
  }

  for (const g of def.gaps) {
    const a = nearestSample(track, g.from);
    const b = nearestSample(track, g.to);
    for (let i = a; i !== b; i = wrap(i + 1, n)) track.flags[i]! |= FLAG_GAP;
    for (let k = 1; k <= 45; k++) track.flags[wrap(a - k, n)]! |= FLAG_BOOST;
    for (let k = 1; k <= 14; k++) track.flags[wrap(a - k, n)]! |= FLAG_LIP;
  }
  for (const w of def.waterfalls) {
    const a = nearestSample(track, w.at);
    for (let k = -2; k <= 2; k++) track.flags[wrap(a + k, n)]! |= FLAG_WATERFALL;
  }

  for (let i = 0; i < n; i++) {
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
export function nearestSample(track: Track, p: Vec3): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < track.n; i++) {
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
  const n = track.n;
  const tx = track.tx[i]!;
  const tz = track.tz[i]!;
  const dx = x - track.px[i]!;
  const dz = z - track.pz[i]!;
  const along = dx * tx + dz * tz;
  const u = -dx * tz + dz * tx;
  const j = along >= 0 ? wrap(i + 1, n) : wrap(i - 1, n);
  const seg = Math.hypot(track.px[j]! - track.px[i]!, track.pz[j]! - track.pz[i]!) || 1;
  const f = Math.min(1, Math.abs(along) / seg);
  const y = track.py[i]! + (track.py[j]! - track.py[i]!) * f;
  return { i, u, y };
}

/**
 * Nearest road sample near the hint, searching a window around it and
 * ignoring road at a very different height (a bridge above or below).
 */
export function findLocal(track: Track, x: number, y: number, z: number, hint: number, back = 8, fwd = 14): number {
  const n = track.n;
  let best = hint;
  let bestD = Infinity;
  for (let k = -back; k <= fwd; k++) {
    const i = wrap(hint + k, n);
    const dy = track.py[i]! - y;
    if (Math.abs(dy) > 5) continue;
    const dx = track.px[i]! - x;
    const dz = track.pz[i]! - z;
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      best = i;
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

export function wrapIndex(track: Track, i: number): number {
  return wrap(i, track.n);
}

/** Heading (yaw) that faces along the road at sample i. */
export function headingAt(track: Track, i: number): number {
  return Math.atan2(track.tx[i]!, track.tz[i]!);
}
