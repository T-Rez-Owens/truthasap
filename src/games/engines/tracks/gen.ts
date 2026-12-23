/**
 * Builds a track from a short recipe: a closed loop ("ring") or a figure
 * eight whose two passes cross on a jump, with hills, ramp jumps, wide
 * corners you can cut, an optional hairpin lobe with a risky drop, an
 * optional split-road shortcut, surfaces, waterfalls and hazards.
 * Everything along the lap is placed by fraction of the lap (0 to 1).
 */
import { type AnimalKind, BIOME_ANIMALS, ANIMAL_SIZE } from "../critters";
import type { SpurDef, SpurKind, Surface, ThemeId, TrackDef, TrackPoint, Vec3 } from "../track";


export interface TrackRecipe {
  id: string;
  name: string;
  theme: ThemeId;
  seed: number;
  shape: "ring" | "eight";
  /** Rough radius of the loop in metres. */
  size: number;
  /** How wiggly the loop is (0.05 calm to 0.32 twisty). */
  wobble: number;
  /** Height of the rolling hills in metres. */
  hills: number;
  /** Full road width. */
  width: number;
  /** Widen sharp corners so the inside is an open corner cut. */
  wideCorners?: boolean;
  /** Ramp jumps on the main road, by lap fraction. */
  jumps?: number[];
  /**
   * Figure eight only. "later": the jump crosses over road you drive later
   * (miss it and you explode). "earlier": a hard track, where the jump is on
   * the second pass and a miss drops you onto the earlier road.
   */
  crossover?: "later" | "earlier";
  /** A hairpin lobe whose high outbound leg passes beside the low return leg: drop off for a shortcut. */
  lobe?: number;
  /** One split-road shortcut. */
  spur?: { kind: SpurKind; at: number; span: number };
  surfaces?: { from: number; to: number; surface: Surface }[];
  /** Stretches of narrow road (bridges, garden paths). */
  narrow?: { from: number; to: number; width: number }[];
  waterfalls?: number[];
  stompers?: number[];
  /**
   * Animals on the road (the kind defaults to one from the biome). Without
   * this, a few resting and crossing animals are placed where they're fair.
   */
  rocks?: { at: number; u: number; kind?: AnimalKind; move?: "rest" | "cross" }[];
  powerSpots?: number[];
  laps?: number;
  /**
   * Gentle track for new drivers: rails on both sides everywhere except the
   * jump gaps, the open corner cuts, the hairpin drop and the split road.
   */
  safe?: boolean;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Pt {
  x: number;
  z: number;
}

/** A fine closed polyline for the base shape. */
function baseShape(r: TrackRecipe, rand: () => number): Pt[] {
  const fine: Pt[] = [];
  const N = 720;
  const harm = [2, 3, 4, 5].map((h) => ({ h, a: (rand() * 2 - 1) * r.wobble * (h === 2 ? 0.8 : 0.5) / Math.sqrt(h - 1), p: rand() * Math.PI * 2 }));
  if (r.shape === "ring") {
    // A rounded polygon: straights joined by corners of different tightness.
    const count = 5 + Math.round(r.wobble * 9);
    const verts: Pt[] = [];
    for (let k = 0; k < count; k++) {
      const th = ((k + (rand() - 0.5) * 0.5) / count) * Math.PI * 2;
      const rr = r.size * (1 + (rand() * 2 - 1) * r.wobble * 1.3);
      verts.push({ x: Math.cos(th) * rr, z: Math.sin(th) * rr * 0.85 });
    }
    // Work out each corner's curve first, so straights meet them exactly.
    const corners = verts.map((v, k) => {
      const a = verts[(k - 1 + count) % count]!;
      const b = verts[(k + 1) % count]!;
      const l1 = Math.hypot(v.x - a.x, v.z - a.z);
      const l2 = Math.hypot(b.x - v.x, b.z - v.z);
      const d1 = { x: (v.x - a.x) / l1, z: (v.z - a.z) / l1 };
      const d2 = { x: (b.x - v.x) / l2, z: (b.z - v.z) / l2 };
      const turn = Math.acos(Math.max(-1, Math.min(1, d1.x * d2.x + d1.z * d2.z)));
      const radius = 18 + rand() * 40;
      const tl = Math.min(radius * Math.tan(turn / 2), 0.45 * Math.min(l1, l2));
      return { v, p1: { x: v.x - d1.x * tl, z: v.z - d1.z * tl }, p2: { x: v.x + d2.x * tl, z: v.z + d2.z * tl } };
    });
    for (let k = 0; k < count; k++) {
      const { v, p1, p2 } = corners[k]!;
      const steps = 24;
      for (let q = 0; q <= steps; q++) {
        const t = q / steps;
        fine.push({
          x: (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * v.x + t * t * p2.x,
          z: (1 - t) * (1 - t) * p1.z + 2 * (1 - t) * t * v.z + t * t * p2.z,
        });
      }
      const end = corners[(k + 1) % count]!.p1;
      const len = Math.hypot(end.x - p2.x, end.z - p2.z);
      const m = Math.max(1, Math.floor(len / 6));
      for (let q = 1; q < m; q++) fine.push({ x: p2.x + ((end.x - p2.x) * q) / m, z: p2.z + ((end.z - p2.z) * q) / m });
    }
  } else {
    // Two round lobes of different sizes joined by long straights that cross
    // in the middle, so the crossing jump has straight road either side.
    // The lobe after crossing A is the small one, so crossing B comes well
    // before half a lap: a miss at A lands far ahead (a crash) and a miss at B
    // lands well behind (a setback onto earlier road).
    const R1 = r.size * 0.56;
    const R2 = r.size * 0.34;
    const D2 = r.size * 0.85;
    const D1 = (D2 * R1) / R2;
    const alpha = Math.asin(R1 / D1);
    const L1 = Math.sqrt(D1 * D1 - R1 * R1);
    const L2 = Math.sqrt(D2 * D2 - R2 * R2);
    const ca = Math.cos(alpha);
    const sa = Math.sin(alpha);
    const line = (a: Pt, b: Pt) => {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const m = Math.max(2, Math.floor(len / 4));
      for (let q = 0; q < m; q++) fine.push({ x: a.x + ((b.x - a.x) * q) / m, z: a.z + ((b.z - a.z) * q) / m });
    };
    const arc = (c: Pt, rad: number, from: Pt, to: Pt, heading: Pt) => {
      const a0 = Math.atan2(from.z - c.z, from.x - c.x);
      const a1 = Math.atan2(to.z - c.z, to.x - c.x);
      const ccw = -Math.sin(a0) * heading.x + Math.cos(a0) * heading.z > 0;
      let sweep = a1 - a0;
      if (ccw && sweep <= 0) sweep += Math.PI * 2;
      if (!ccw && sweep >= 0) sweep -= Math.PI * 2;
      const m = Math.max(8, Math.floor((Math.abs(sweep) * rad) / 4));
      for (let q = 0; q < m; q++) {
        const ang = a0 + (sweep * q) / m;
        const wob = 1 + r.wobble * 0.25 * Math.sin(3 * ang + harm[0]!.p) * Math.sin((Math.PI * q) / m);
        fine.push({ x: c.x + Math.cos(ang) * rad * wob, z: c.z + Math.sin(ang) * rad * wob });
      }
    };
    const O = { x: 0, z: 0 };
    const t2a = { x: L2 * ca, z: L2 * sa };
    const t2b = { x: L2 * ca, z: -L2 * sa };
    const t1a = { x: -L1 * ca, z: L1 * sa };
    const t1b = { x: -L1 * ca, z: -L1 * sa };
    line(O, t2a);
    arc({ x: D2, z: 0 }, R2, t2a, t2b, { x: ca, z: sa });
    line(t2b, t1a);
    arc({ x: -D1, z: 0 }, R1, t1a, t1b, { x: -ca, z: sa });
    line(t1b, O);
  }
  return fine;
}

/** Resample a closed polyline into m points evenly spaced along it. */
function even(fine: Pt[], m: number): { pts: Pt[]; length: number; fineU: number[] } {
  const s: number[] = [0];
  for (let k = 1; k <= fine.length; k++) {
    const a = fine[k - 1]!;
    const b = fine[k % fine.length]!;
    s.push(s[k - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const L = s[fine.length]!;
  const pts: Pt[] = [];
  let f = 0;
  for (let q = 0; q < m; q++) {
    const target = (q / m) * L;
    while (s[f + 1]! < target) f++;
    const a = fine[f]!;
    const b = fine[(f + 1) % fine.length]!;
    const u = (target - s[f]!) / (s[f + 1]! - s[f]! || 1);
    pts.push({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
  }
  return { pts, length: L, fineU: s.slice(0, fine.length).map((v) => v / L) };
}

function inRange(u: number, from: number, to: number): boolean {
  u = ((u % 1) + 1) % 1;
  return from <= to ? u >= from && u < to : u >= from || u < to;
}

function circDist(a: number, b: number): number {
  const d = Math.abs((((a - b) % 1) + 1) % 1);
  return Math.min(d, 1 - d);
}

export function generateTrack(r: TrackRecipe): TrackDef {
  const rand = rng(r.seed);
  const fine = baseShape(r, rand);
  const { pts: raw, length: L } = even(fine, Math.round(fine.length / 2));
  // Where the eight's passes cross, as lap fractions (before the start line is moved).
  let crossA = 0;
  let crossB = 0.5;
  if (r.shape === "eight") {
    // The first fine point is the middle crossing; find where the road passes it again.
    const s: number[] = [0];
    for (let k = 1; k < fine.length; k++) s.push(s[k - 1]! + Math.hypot(fine[k]!.x - fine[k - 1]!.x, fine[k]!.z - fine[k - 1]!.z));
    let best = 0;
    let bd = Infinity;
    for (let k = 0; k < fine.length; k++) {
      if (s[k]! < L * 0.2 || s[k]! > L * 0.8) continue;
      const d = Math.hypot(fine[k]!.x, fine[k]!.z);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    crossA = 0;
    crossB = s[best]! / L;
  }

  // Move the start line to the longest calm stretch, away from crossings.
  const M = raw.length;
  const turnAt = (k: number) => {
    const a = raw[(k - 2 + M) % M]!;
    const b = raw[k]!;
    const c = raw[(k + 2) % M]!;
    const h1 = Math.atan2(b.x - a.x, b.z - a.z);
    const h2 = Math.atan2(c.x - b.x, c.z - b.z);
    let d = h2 - h1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  let bestK = 0;
  let bestScore = Infinity;
  for (let k = 0; k < M; k++) {
    const u = k / M;
    if (r.shape === "eight" && (circDist(u, crossA) < 0.12 || circDist(u, crossB) < 0.12)) continue;
    let score = 0;
    for (let j = -14; j <= 4; j++) score += Math.abs(turnAt((k + j + M) % M));
    if (score < bestScore) {
      bestScore = score;
      bestK = k;
    }
  }
  const shift = bestK / M;
  const pts = [...raw.slice(bestK), ...raw.slice(0, bestK)];
  // A split road needs the main road to swing out, so the spur can cut across.
  if (r.spur) {
    const M2 = pts.length;
    const k0 = Math.round(r.spur.at * M2);
    const k1 = Math.round((r.spur.at + r.spur.span) * M2);
    const a = pts[k0 % M2]!;
    const b = pts[k1 % M2]!;
    const cx = pts.reduce((s2, p) => s2 + p.x, 0) / M2;
    const cz = pts.reduce((s2, p) => s2 + p.z, 0) / M2;
    let nx = -(b.z - a.z);
    let nz = b.x - a.x;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl;
    nz /= nl;
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    if (nx * (mx - cx) + nz * (mz - cz) < 0) {
      nx = -nx;
      nz = -nz;
    }
    const amp = Math.max(28, nl * 0.32);
    for (let k = k0; k <= k1; k++) {
      const t = (k - k0) / (k1 - k0);
      const p = pts[k % M2]!;
      const push = amp * Math.sin(t * Math.PI) ** 1.5;
      pts[k % M2] = { x: p.x + nx * push, z: p.z + nz * push };
    }
  }
  // Every fraction below is measured from the new start line.
  const cA = (((crossA - shift) % 1) + 1) % 1;
  const cB = (((crossB - shift) % 1) + 1) % 1;

  const n = pts.length;
  const step = L / n;
  const m2u = (metres: number) => metres / L;
  const curve: number[] = [];
  for (let k = 0; k < n; k++) {
    const a = pts[(k - 3 + n) % n]!;
    const b = pts[k]!;
    const c = pts[(k + 3) % n]!;
    const h1 = Math.atan2(b.x - a.x, b.z - a.z);
    const h2 = Math.atan2(c.x - b.x, c.z - b.z);
    let d = h2 - h1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    curve.push(d / (step * 3));
  }
  // Jumps go at the end of long straights: you can't steer in the air, so the
  // landing has to be straight too.
  const forbidden = (u: number) =>
    circDist(u, 0) < 0.06 ||
    (r.spur !== undefined && inRange(u, r.spur.at - 0.05, r.spur.at + r.spur.span + 0.05)) ||
    (r.lobe !== undefined && circDist(u, r.lobe) < 0.08) ||
    (r.shape === "eight" && (circDist(u, cA) < 0.1 || circDist(u, cB) < 0.1)) ||
    // Not just after slow ground: you'd arrive too slow to clear the gap.
    (r.surfaces ?? []).some((sf) => sf.surface !== "ice" && inRange(u, sf.from - 0.02, sf.to + 0.08));
  const runs: { start: number; len: number }[] = [];
  {
    let k = 0;
    while (k < n && Math.abs(curve[k]!) < 0.007) k++; // begin at a corner so runs don't wrap oddly
    const begin = k;
    let runStart = -1;
    for (let q = 0; q <= n; q++) {
      const kk = (begin + q) % n;
      const straight = q < n && Math.abs(curve[kk]!) < 0.007;
      if (straight && runStart < 0) runStart = begin + q;
      if (!straight && runStart >= 0) {
        runs.push({ start: runStart % n, len: begin + q - runStart });
        runStart = -1;
      }
    }
  }
  runs.sort((a, b) => b.len - a.len);
  const pickJumps = (wanted: number) => {
    const out: number[] = [];
    for (const run of runs) {
      if (out.length >= wanted) break;
      if (run.len * step < 88) break;
      // Best near the end of the straight (the longest run-up); if that spot
      // is taken, slide back along the straight while a run-up remains.
      for (let back = 62; back <= run.len * step - 26; back += 20) {
        const centre = ((run.start + run.len - Math.round(back / step)) % n) / n;
        if (forbidden(centre) || out.some((o) => circDist(o, centre) < 0.1)) continue;
        out.push(centre);
        break;
      }
    }
    return out;
  };
  const heights: number[] = [];
  const hillHarm = [1, 2, 3].map((h) => ({ h, a: (rand() * 2 - 1) * r.hills / h, p: rand() * Math.PI * 2 }));
  const gapsU: { fromU: number; toU: number }[] = [];
  const jumpCentres: { u: number; ramp: number }[] = pickJumps((r.jumps ?? []).length).map((u) => ({ u, ramp: 4 }));
  let crossHigh = -1;
  let crossLow = -1;
  if (r.shape === "eight") {
    crossHigh = r.crossover === "earlier" ? cB : cA;
    crossLow = r.crossover === "earlier" ? cA : cB;
    jumpCentres.push({ u: crossHigh, ramp: 5 });
  }
  for (let k = 0; k < n; k++) {
    const u = k / n;
    let y = 0;
    for (const { h, a, p } of hillHarm) y += a * Math.sin(h * Math.PI * 2 * u + p);
    // Keep the start straight level.
    y *= Math.min(1, circDist(u, 0) / 0.06);
    if (crossHigh >= 0) {
      const g = (c: number, w: number) => Math.exp(-((circDist(u, c) / w) ** 2));
      y += 9 * g(crossHigh, 0.16) - 9 * g(crossLow, 0.16);
    }
    for (const j of jumpCentres) {
      // A kicker ramp that steepens up to the lip, then a slightly lower landing that slopes away.
      let d = (u - j.u) * L;
      if (d > L / 2) d -= L;
      if (d < -L / 2) d += L;
      const R = j.ramp;
      if (d <= -8) y += R * Math.max(0, 1 - (-8 - d) / 24) ** 2;
      else if (d >= 9) y += (R - 1.5) * Math.max(0, 1 - (d - 9) / 30) ** 2;
      else y += R + ((d + 8) / 17) * -1.5;
    }
    heights.push(y);
  }
  for (const j of jumpCentres) {
    // Gentle tracks have shorter gaps, so a
    // slow or wobbly take-off still makes it across.
    if (r.safe && j.ramp < 5) gapsU.push({ fromU: j.u - m2u(8), toU: j.u + m2u(3) });
    else gapsU.push({ fromU: j.u - m2u(8), toU: j.u + m2u(9) });
  }

  // Widths, corner cuts and walls.
  const widths: number[] = [];
  let openCuts = 0;
  let inCut = false;
  for (let k = 0; k < n; k++) {
    const u = k / n;
    let w = r.width;
    for (const nr of r.narrow ?? []) if (inRange(u, nr.from, nr.to)) w = nr.width;
    const icy = (r.surfaces ?? []).some((sf) => sf.surface === "ice" && inRange(u, sf.from, sf.to));
    const sharp = Math.abs(curve[k]!) > 0.028 && !icy;
    const nearCross = crossHigh >= 0 && (circDist(u, crossHigh) < 0.06 || circDist(u, crossLow) < 0.06);
    if (r.wideCorners && sharp && !nearCross) {
      w = Math.max(w, r.width + 8);
      if (!inCut) openCuts++;
      inCut = true;
    } else inCut = false;
    widths.push(w);
  }

  const noWall: number[] = [...jumpCentres.map((j) => j.u)];
  if (crossHigh >= 0) noWall.push(crossLow);
  const points: TrackPoint[] = pts.map((p, k) => {
    const u = k / n;
    const tp: TrackPoint = { x: p.x, z: p.z, y: heights[k]!, w: widths[k]! };
    for (const s of r.surfaces ?? []) if (inRange(u, s.from, s.to)) tp.surface = s.surface;
    return tp;
  });

  // Hairpin lobe: replace a stretch with an out-and-back loop (high out, low back).
  let lobeDrop = 0;
  if (r.lobe !== undefined) {
    const k0 = Math.round(r.lobe * n);
    const p = points[k0]!;
    const q = points[(k0 + 1) % n]!;
    let fx = q.x - p.x;
    let fz = q.z - p.z;
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    // Outward: away from the middle of this part of the track.
    let lx = 0;
    let lz = 0;
    const reach = Math.round(n / 6);
    for (let k = -reach; k <= reach; k++) {
      const pt = points[(k0 + k + n) % n]!;
      lx += pt.x;
      lz += pt.z;
    }
    lx /= 2 * reach + 1;
    lz /= 2 * reach + 1;
    let nx = -fz;
    let nz = fx;
    if (nx * (p.x - lx) + nz * (p.z - lz) < 0) {
      nx = -nx;
      nz = -nz;
    }
    const y0 = p.y;
    const at = (a: number, b: number, dy: number, w: number): TrackPoint => ({ x: p.x + fx * a + nx * b, z: p.z + fz * a + nz * b, y: y0 + dy, w });
    const lobe: TrackPoint[] = [
      at(-20, 8, 1, r.width),
      at(-14, 26, 5, r.width),
      at(-13, 44, 7, r.width),
      at(-14, 58, 7, r.width),
      at(-10, 68, 7, r.width),
      at(0, 72, 7, r.width),
      at(10, 68, 7, r.width),
      at(14, 58, 6, r.width),
      at(13, 44, 4, r.width),
      at(14, 26, 1, r.width),
      at(20, 8, 0, r.width),
    ];
    const half = Math.round(18 / step);
    const before = points.slice(0, Math.max(0, k0 - half));
    const after = points.slice(Math.min(n, k0 + half));
    points.length = 0;
    points.push(...before, ...lobe, ...after);
    lobeDrop = 1;
  }

  // Convert lap fractions into world points on the final loop.
  const total = points.length;
  const fracToIdx = (u: number) => {
    // Fractions are measured on the loop before the lobe; map through the splice.
    if (r.lobe === undefined) return Math.round((((u % 1) + 1) % 1) * total) % total;
    const k = Math.round((((u % 1) + 1) % 1) * n) % n;
    const k0 = Math.round(r.lobe * n);
    const half = Math.round(18 / step);
    if (k < k0 - half) return k;
    if (k < k0 + half) return k0 - half;
    return k - 2 * half + 11;
  };
  const P = (u: number, dy = 0): Vec3 => {
    const pt = points[fracToIdx(u)]!;
    return [pt.x, pt.y + dy, pt.z];
  };
  const realGaps: TrackDef["gaps"] = gapsU.map((g) => ({ from: P(g.fromU), to: P(g.toU) }));

  // Animals: where the recipe says, or a few placed where they're fair (on
  // open road, away from the start, jumps, crossings, drops and leapers).
  let animals = r.rocks ?? [];
  if (!r.rocks) {
    const busy = [
      0,
      ...jumpCentres.map((j) => j.u),
      ...(crossHigh >= 0 ? [crossHigh, crossLow] : []),
      ...(r.lobe !== undefined ? [r.lobe] : []),
      ...(r.stompers ?? []),
      ...(r.waterfalls ?? []),
    ];
    const picked: { at: number; u: number; move: "rest" | "cross" }[] = [];
    for (const u of [0.16, 0.33, 0.58, 0.76, 0.9, 0.45, 0.68, 0.24]) {
      if (picked.length >= 3) break;
      if (busy.some((b) => circDist(u, b) < 0.07)) continue;
      if (r.spur && inRange(u, r.spur.at - 0.04, r.spur.at + r.spur.span + 0.04)) continue;
      const k = picked.length;
      picked.push({ at: u, u: (k % 2 ? -1 : 1) * r.width * 0.25, move: k === 1 ? "cross" : "rest" });
    }
    animals = picked;
  }

  // A wall on the outside of tight corners, unless the corner is an open cut
  // or next to a jump, a crossing or the lobe's open drop.
  const quiet = noWall.map(fracToIdx);
  const gapIdx = gapsU.map((g) => [fracToIdx(g.fromU), fracToIdx(g.toU)] as const);
  const lobeStart = r.lobe === undefined ? -1 : fracToIdx(r.lobe) ;
  for (let k = 0; k < total; k++) {
    const a = points[(k - 2 + total) % total]!;
    const b = points[k]!;
    const c = points[(k + 2) % total]!;
    const h1 = Math.atan2(b.x - a.x, b.z - a.z);
    const h2 = Math.atan2(c.x - b.x, c.z - b.z);
    let d = h2 - h1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const len = Math.hypot(b.x - a.x, b.z - a.z) + Math.hypot(c.x - b.x, c.z - b.z) || 1;
    const cv = d / len;
    const idxDist = (q: number) => Math.min(Math.abs(k - q), total - Math.abs(k - q));
    // In the lobe, only its far end gets walls: the legs stay open for the drop.
    if (lobeStart >= 0 && k >= lobeStart - 3 && k < lobeStart + 14 && (k < lobeStart + 3 || k > lobeStart + 8)) continue;
    if (r.safe) {
      if (gapIdx.some(([g0, g1]) => k >= g0 - 1 && k <= g1 + 1)) continue;
      if (b.w > r.width + 0.5) continue; // open corner cut
      b.wallL = b.wallR = true;
      continue;
    }
    if (quiet.some((q) => idxDist(q) < total * 0.05)) continue;
    // Narrow stretches (bridges, garden paths) get rails on both sides.
    if (b.w < r.width - 0.5) {
      b.wallL = b.wallR = true;
      continue;
    }
    if (Math.abs(cv) > (b.surface === "ice" ? 0.01 : 0.022) && b.w <= r.width + 0.5) {
      if (cv > 0) b.wallR = true;
      else b.wallL = true;
    }
  }

  // The split road: a chord inside the loop between two main-road points.
  const spurs: SpurDef[] = [];
  if (r.spur) {
    const ka = fracToIdx(r.spur.at);
    const kb = fracToIdx(r.spur.at + r.spur.span);
    for (let d = -4; d <= 4; d++) {
      points[(ka + d + total) % total]!.wallL = points[(ka + d + total) % total]!.wallR = false;
      points[(kb + d + total) % total]!.wallL = points[(kb + d + total) % total]!.wallR = false;
    }
    const a = points[ka]!;
    const b = points[kb]!;
    const an = points[(ka + 1) % total]!;
    const bn = points[(kb + 1) % total]!;
    const side = (p: TrackPoint, pn: TrackPoint, toward: TrackPoint) => {
      let rx = -(pn.z - p.z);
      let rz = pn.x - p.x;
      const l = Math.hypot(rx, rz) || 1;
      rx /= l;
      rz /= l;
      if (rx * (toward.x - p.x) + rz * (toward.z - p.z) < 0) {
        rx = -rx;
        rz = -rz;
      }
      return [rx, rz] as const;
    };
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const sw = r.spur.kind === "narrow" ? 7 : 9;
    const [ax, az] = side(a, an, { ...a, ...mid });
    const [bx, bz] = side(b, bn, { ...b, ...mid });
    const surface: Surface | undefined = r.spur.kind === "rough" ? "rough" : r.spur.kind === "water" ? "water" : undefined;
    const dyMid = r.spur.kind === "water" ? -2 : 0;
    const off = a.w / 2 - sw / 2 + 0.5;
    const pts2: TrackPoint[] = [];
    const steps = 6;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const ox = k === 0 ? ax * off : k === steps ? bx * (b.w / 2 - sw / 2 + 0.5) : 0;
      const oz = k === 0 ? az * off : k === steps ? bz * (b.w / 2 - sw / 2 + 0.5) : 0;
      const x = a.x + (b.x - a.x) * t + ox;
      const z = a.z + (b.z - a.z) * t + oz;
      const y = a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * dyMid;
      pts2.push({ x, z, y, w: sw, surface: k > 0 && k < steps ? surface : undefined });
    }
    if (r.spur.kind === "highjump") {
      // Level the middle and open a flat gap only a big jump clears.
      const yl = Math.max(...pts2.map((p) => p.y));
      for (const p of pts2) p.y = yl;
      const c = pts2[Math.floor(steps / 2)]!;
      const dxl = b.x - a.x;
      const dzl = b.z - a.z;
      const len = Math.hypot(dxl, dzl) || 1;
      realGaps.push({ from: [c.x - (dxl / len) * 17, yl, c.z - (dzl / len) * 17], to: [c.x + (dxl / len) * 17, yl, c.z + (dzl / len) * 17], flat: true });
    }
    spurs.push({ kind: r.spur.kind, points: pts2 });
  }

  const minY = Math.min(...points.map((p) => p.y));
  const rand2 = rng(r.seed + 99);
  return {
    id: r.id,
    name: r.name,
    theme: r.theme,
    laps: r.laps ?? 3,
    floorY: minY - 16,
    points,
    spurs,
    gaps: realGaps,
    waterfalls: (r.waterfalls ?? []).map((u) => ({ at: P(u) })),
    stompers: (r.stompers ?? []).map((u) => ({ at: P(u), offset: rand2() * 3 })),
    rocks: animals.map((rk, k) => {
      const bio = BIOME_ANIMALS[r.theme];
      const move = rk.move ?? "rest";
      const list = move === "cross" ? bio.cross : bio.rest;
      const kind = rk.kind ?? list[k % list.length]!;
      return { at: P(rk.at), u: move === "cross" ? 0 : rk.u, r: ANIMAL_SIZE[kind].r, kind, move };
    }),
    powerSpots: (r.powerSpots ?? []).map((u) => P(u)),
    meta: { openShortcuts: openCuts + lobeDrop, splitShortcuts: spurs.length, crossover: r.crossover ?? null, lobe: lobeDrop > 0 },
  };
}
