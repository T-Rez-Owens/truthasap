// The gem ball pit pool: sparkle gems fall in, bump around, and any three
// or more touching gems of the same color merge into one gem of the next color.

import { TOP_GEM } from "./palette";

export interface PitGem {
  id: number;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
}

export interface Pit {
  width: number;
  height: number;
  // The swimming pool keeps its gems and sorts them by density.
  layered: boolean;
  gems: PitGem[];
  nextId: number;
  wishStars: number;
  // Seconds left of a splash. While it lasts, gems can fly sideways faster.
  splash: number;
}

export interface PitEvent {
  kind: "merge" | "wish";
  level: number;
  x: number;
  y: number;
}

const GRAVITY = 1100;
const SUBSTEPS = 4;
const TOUCH_SLACK = 2.5;
const WALL_BOUNCE = 0.3;
const GEM_BOUNCE = 0.05;
const MAX_SIDE_SPEED = 140;
const SPLASH_SIDE_SPEED = 420;
const SPLASH_SECONDS = 1.2;
const WATER_SCALE = .75;
const IMPACT_SPEED = 95;

// A restored pile may need to settle, but only launches and splashes can
// earn bounce credit. Never persist a pending reward or contact cooldown.
const bounces = new WeakMap<Pit, number>();
const active = new WeakMap<PitGem, { until: number; ready: number }>();

function wake(g: PitGem) {
  active.set(g, { until: g.age + 4, ready: active.get(g)?.ready ?? 0 });
}

function impact(pit: Pit, a: PitGem, b?: PitGem) {
  const first = active.get(a), second = b && active.get(b);
  if (!(first && first.ready <= a.age && first.until > a.age) &&
      !(second && b && second.ready <= b.age && second.until > b.age)) return;
  if (first) first.ready = a.age + .14;
  if (second && b) second.ready = b.age + .14;
  bounces.set(pit, (bounces.get(pit) ?? 0) + 1);
}

export function drainBounces(pit: Pit): number {
  const count = bounces.get(pit) ?? 0;
  if (count) bounces.delete(pit);
  return count;
}
// Same-colored gems that are almost touching drift together a little,
// so merges feel friendly instead of fiddly.
const SPARKLE_PULL_GAP = 12;
const SPARKLE_PULL = 260;

export function gemRadius(level: number): number {
  return 14 + level * 2.4;
}

export function createPit(width: number, height: number): Pit {
  return { width, height, layered: false, gems: [], nextId: 1, wishStars: 0, splash: 0 };
}

export function addGem(pit: Pit, level: number, x: number, y: number): PitGem {
  const r = gemRadius(level) * (pit.layered ? WATER_SCALE : 1);
  const gem: PitGem = {
    id: pit.nextId,
    level,
    x: Math.max(r, Math.min(pit.width - r, x)),
    y,
    vx: 0,
    vy: 0,
    r,
    age: 0,
  };
  pit.nextId += 1;
  pit.gems.push(gem);
  return gem;
}

// Drop a gem in from just above the top of the pool.
export function dropGem(pit: Pit, level: number, x: number): PitGem {
  const gem = addGem(pit, level, x, 0);
  gem.y = -gem.r;
  wake(gem);
  return gem;
}

// The pool is full when a gem that has settled still pokes out of the top.
export function isPitFull(pit: Pit): boolean {
  return pit.gems.some((gem) => gem.age > 1.2 && gem.y - gem.r < 2 && Math.abs(gem.vy) < 40);
}

export function gemsTouch(a: PitGem, b: PitGem): boolean {
  const reach = a.r + b.r + TOUCH_SLACK;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy <= reach * reach;
}

// Reuse a cell index for each solver pass. Each cell holds a linked list
// of earlier gems. A gem checks its own cell and its eight neighbors once.
const grids = new WeakMap<readonly PitGem[], { heads: Map<number, number>; next: Int32Array }>();
function pairs(gems: readonly PitGem[], gap: number, visit: (i: number, j: number) => void) {
  const n = gems.length;
  if (n < 28) {
    // Avoid the index overhead and retain original pair order in small pits.
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) visit(i, j);
    return;
  }
  let grid = grids.get(gems);
  if (!grid || grid.next.length < n) {
    grid = { heads: new Map(), next: new Int32Array(n * 2) };
    grids.set(gems, grid);
  }
  const { heads, next } = grid;
  heads.clear();
  let radius = 0;
  for (const gem of gems) radius = Math.max(radius, gem.r);
  const cell = 2 * radius + gap;
  const stride = 65536;
  for (let j = 0; j < n; j++) {
    const gem = gems[j]!;
    const key = Math.floor(gem.y / cell) * stride + Math.floor(gem.x / cell);
    for (let row = key - stride; row <= key + stride; row += stride) {
      for (let slot = row - 1; slot <= row + 1; slot++) {
        for (let i = heads.get(slot) ?? -1; i >= 0; i = next[i]!) visit(i, j);
      }
    }
    next[j] = heads.get(key) ?? -1;
    heads.set(key, j);
  }
}

// Groups of three or more same-colored gems that touch each other (directly
// or through a chain of same-colored neighbors).
export function findMergeGroups(gems: readonly PitGem[]): PitGem[][] {
  const parent = gems.map((_, index) => index);
  const root = (index: number): number => {
    let current = index;
    while ((parent[current] ?? current) !== current) {
      parent[current] = parent[parent[current]!]!;
      current = parent[current]!;
    }
    return current;
  };

  pairs(gems, TOUCH_SLACK, (i, j) => {
    const a = gems[i]!, b = gems[j]!;
    if (a.level !== b.level || !gemsTouch(a, b)) return;
    const rootA = root(i), rootB = root(j);
    if (rootA !== rootB) parent[rootB] = rootA;
  });

  const groups = new Map<number, PitGem[]>();
  gems.forEach((gem, index) => {
    const key = root(index);
    const group = groups.get(key) ?? [];
    group.push(gem);
    groups.set(key, group);
  });

  return [...groups.values()].filter((group) => group.length >= 3);
}

function settle(pit: Pit, h: number): void {
  const sideCap = pit.splash > 0 ? SPLASH_SIDE_SPEED : MAX_SIDE_SPEED;
  const verticalDrag = Math.exp(-2.65 * h);
  const lateralDrag = pit.layered ? Math.exp(-2.3 * h) : .985;
  for (const gem of pit.gems) {
    if (pit.layered && gem.y >= 0) {
      // Water becomes denser with depth. The larger gems displace less
      // water per unit of mass, so it takes denser water to support them.
      // The net force reverses continuously as each gem crosses neutral
      // buoyancy. No position is assigned to a color or snapped to a row.
      const density = (gem.r / WATER_SCALE - gemRadius(0)) / (gemRadius(TOP_GEM) - gemRadius(0));
      const water = (gem.y / pit.height - .14) / .8;
      const buoyancy = Math.max(0, Math.min(3, 1 + 5 * (water - density)));
      gem.vy = (gem.vy + GRAVITY * (1 - buoyancy) * h) * verticalDrag;
    } else gem.vy += GRAVITY * h;
    gem.x += gem.vx * h;
    gem.y += gem.vy * h;

    if (gem.x < gem.r) {
      if (gem.vx < -IMPACT_SPEED) impact(pit, gem);
      gem.x = gem.r;
      gem.vx = Math.abs(gem.vx) * WALL_BOUNCE;
    } else if (gem.x > pit.width - gem.r) {
      if (gem.vx > IMPACT_SPEED) impact(pit, gem);
      gem.x = pit.width - gem.r;
      gem.vx = -Math.abs(gem.vx) * WALL_BOUNCE;
    }
    if (gem.y > pit.height - gem.r) {
      if (gem.vy > IMPACT_SPEED) impact(pit, gem);
      gem.y = pit.height - gem.r;
      gem.vy = -Math.abs(gem.vy) * WALL_BOUNCE;
      gem.vx *= pit.splash > 0 ? 0.95 : 0.75;
    }
  }

  for (let pass = 0; pass < 2; pass += 1) {
    const attract = pass === 0 && !pit.layered;
    pairs(pit.gems, attract ? SPARKLE_PULL_GAP : 0, (i, j) => {
        const a = pit.gems[i]!, b = pit.gems[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const minDistance = a.r + b.r;
        let distanceSq = dx * dx + dy * dy;
        if (distanceSq >= minDistance * minDistance) {
          if (attract && a.level === b.level && distanceSq < (minDistance + SPARKLE_PULL_GAP) ** 2) {
              const d = Math.sqrt(distanceSq);
              const pull = SPARKLE_PULL * h;
              a.vx += (dx / d) * pull;
              a.vy += (dy / d) * pull * 0.5;
              b.vx -= (dx / d) * pull;
              b.vy -= (dy / d) * pull * 0.5;
          }
          return;
        }
        if (distanceSq < 0.0001) {
          dx = 0.5 - ((a.id * 7 + b.id * 13) % 10) / 10;
          dy = -1;
          distanceSq = dx * dx + dy * dy;
        }
        const distance = Math.sqrt(distanceSq);
        const nx = dx / distance;
        const ny = dy / distance;
        const overlap = minDistance - distance;
        const massA = a.r * a.r;
        const massB = b.r * b.r;
        const shareA = massB / (massA + massB);
        const shareB = massA / (massA + massB);
        a.x -= nx * overlap * shareA;
        a.y -= ny * overlap * shareA;
        b.x += nx * overlap * shareB;
        b.y += ny * overlap * shareB;

        const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (relative < 0) {
          if (relative < -IMPACT_SPEED) impact(pit, a, b);
          const impulse = (-(1 + GEM_BOUNCE) * relative) / (1 / massA + 1 / massB);
          a.vx -= (impulse / massA) * nx;
          a.vy -= (impulse / massA) * ny;
          b.vx += (impulse / massB) * nx;
          b.vy += (impulse / massB) * ny;
        }
        // An exactly vertical drop must be able to roll off the lighter
        // gem underneath instead of pinning it forever in a column.
        if (pit.layered && pass === 0 && Math.abs(nx) < .24) {
          const inverted = dy * (b.level - a.level) < 0;
          const slide = (Math.sign(dx) || (a.id < b.id ? 1 : -1)) * (inverted ? 800 : 120) * h;
          a.vx -= slide * shareA;
          b.vx += slide * shareB;
        }
    });
  }

  for (const gem of pit.gems) {
    gem.x = Math.max(gem.r, Math.min(pit.width - gem.r, gem.x));
    gem.y = Math.min(pit.height - gem.r, gem.y);
    gem.vx = Math.max(-sideCap, Math.min(sideCap, gem.vx * lateralDrag));
  }
}

// Merge every group of three or more touching same-colored gems.
export function mergeTouchingGems(pit: Pit): PitEvent[] {
  const events: PitEvent[] = [];
  const groups = findMergeGroups(pit.gems);
  if (!groups.length) return events;
  const merging = new Set(groups.flat());
  pit.gems = pit.gems.filter(gem => !merging.has(gem));
  for (const group of groups) {
    const x = group.reduce((sum, gem) => sum + gem.x, 0) / group.length;
    const y = group.reduce((sum, gem) => sum + gem.y, 0) / group.length;
    const level = group[0]?.level ?? 0;
    if (level >= TOP_GEM) {
      pit.wishStars += 1;
      events.push({ kind: "wish", level, x, y });
    } else {
      addGem(pit, level + 1, x, y);
      events.push({ kind: "merge", level: level + 1, x, y });
    }
  }
  return events;
}

export function stepPit(pit: Pit, dt: number): PitEvent[] {
  const step = Math.min(dt, 1 / 30);
  const h = step / SUBSTEPS;
  for (const gem of pit.gems) {
    gem.r = gemRadius(gem.level) * (pit.layered ? WATER_SCALE : 1);
    if (gem.age === 0 && gem.vx ** 2 + gem.vy ** 2 > IMPACT_SPEED ** 2) wake(gem);
  }
  for (let index = 0; index < SUBSTEPS; index += 1) {
    settle(pit, h);
  }
  for (const gem of pit.gems) {
    gem.age += step;
  }
  pit.splash = Math.max(0, pit.splash - step);
  return pit.layered ? [] : mergeTouchingGems(pit);
}

// A diver displaces water only near the entry point. Impulse falls off at
// the edge of the splash and heavier gems respond less to the same push.
export function splashAt(pit: Pit, x: number, y: number, power = 1): number {
  if (!(power > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
  const strength = Math.sqrt(Math.min(4, power));
  const radius = 78 + 44 * strength;
  let count = 0;
  for (const gem of pit.gems) {
    const dx = gem.x - x, dy = gem.y - y;
    const d = Math.hypot(dx, dy);
    if (d >= radius) continue;
    const impulse = 570 * strength * (1 - d / radius) * gemRadius(0) / gemRadius(gem.level);
    gem.vx += d ? dx / d * impulse : 0;
    gem.vy += d ? dy / d * impulse : -impulse;
    wake(gem);
    count++;
  }
  if (count) pit.splash = SPLASH_SECONDS;
  return count;
}

// A splash tosses every gem up and sideways so the pool gets mixed up and
// new matches can form. power is about 1 for a small splash, up to 4.
export function splashPit(pit: Pit, power: number, random: () => number = Math.random): void {
  const strength = Math.max(0.3, Math.min(4, power));
  const lift = Math.sqrt(strength);
  for (const gem of pit.gems) {
    gem.vy = -(260 + random() * 280) * lift;
    gem.vx += (random() * 2 - 1) * (120 + 90 * strength);
    wake(gem);
  }
  pit.splash = SPLASH_SECONDS;
}
