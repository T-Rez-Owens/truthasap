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
// Same-colored gems that are almost touching drift together a little,
// so merges feel friendly instead of fiddly.
const SPARKLE_PULL_GAP = 12;
const SPARKLE_PULL = 260;

export function gemRadius(level: number): number {
  return 14 + level * 2.4;
}

export function createPit(width: number, height: number): Pit {
  return { width, height, gems: [], nextId: 1, wishStars: 0, splash: 0 };
}

export function addGem(pit: Pit, level: number, x: number, y: number): PitGem {
  const r = gemRadius(level);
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
  return addGem(pit, level, x, -gemRadius(level));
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

// Groups of three or more same-colored gems that touch each other (directly
// or through a chain of same-colored neighbors).
export function findMergeGroups(gems: readonly PitGem[]): PitGem[][] {
  const parent = gems.map((_, index) => index);
  const root = (index: number): number => {
    let current = index;
    while ((parent[current] ?? current) !== current) {
      current = parent[current] ?? current;
    }
    return current;
  };

  for (let i = 0; i < gems.length; i += 1) {
    const a = gems[i];
    if (!a) continue;
    for (let j = i + 1; j < gems.length; j += 1) {
      const b = gems[j];
      if (!b || a.level !== b.level) continue;
      if (gemsTouch(a, b)) {
        const rootA = root(i);
        const rootB = root(j);
        if (rootA !== rootB) parent[rootB] = rootA;
      }
    }
  }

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
  for (const gem of pit.gems) {
    gem.vy += GRAVITY * h;
    gem.x += gem.vx * h;
    gem.y += gem.vy * h;

    if (gem.x < gem.r) {
      gem.x = gem.r;
      gem.vx = Math.abs(gem.vx) * WALL_BOUNCE;
    } else if (gem.x > pit.width - gem.r) {
      gem.x = pit.width - gem.r;
      gem.vx = -Math.abs(gem.vx) * WALL_BOUNCE;
    }
    if (gem.y > pit.height - gem.r) {
      gem.y = pit.height - gem.r;
      gem.vy = -Math.abs(gem.vy) * WALL_BOUNCE;
      gem.vx *= pit.splash > 0 ? 0.95 : 0.75;
    }
  }

  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < pit.gems.length; i += 1) {
      const a = pit.gems[i];
      if (!a) continue;
      for (let j = i + 1; j < pit.gems.length; j += 1) {
        const b = pit.gems[j];
        if (!b) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const minDistance = a.r + b.r;
        let distanceSq = dx * dx + dy * dy;
        if (distanceSq >= minDistance * minDistance) {
          if (pass === 0 && a.level === b.level) {
            const gap = Math.sqrt(distanceSq) - minDistance;
            if (gap < SPARKLE_PULL_GAP) {
              const d = Math.sqrt(distanceSq);
              const pull = SPARKLE_PULL * h;
              a.vx += (dx / d) * pull;
              a.vy += (dy / d) * pull * 0.5;
              b.vx -= (dx / d) * pull;
              b.vy -= (dy / d) * pull * 0.5;
            }
          }
          continue;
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
          const impulse = (-(1 + GEM_BOUNCE) * relative) / (1 / massA + 1 / massB);
          a.vx -= (impulse / massA) * nx;
          a.vy -= (impulse / massA) * ny;
          b.vx += (impulse / massB) * nx;
          b.vy += (impulse / massB) * ny;
        }
      }
    }
  }

  for (const gem of pit.gems) {
    gem.x = Math.max(gem.r, Math.min(pit.width - gem.r, gem.x));
    gem.y = Math.min(pit.height - gem.r, gem.y);
    gem.vx = Math.max(-sideCap, Math.min(sideCap, gem.vx * 0.985));
  }
}

// Merge every group of three or more touching same-colored gems.
export function mergeTouchingGems(pit: Pit): PitEvent[] {
  const events: PitEvent[] = [];
  for (const group of findMergeGroups(pit.gems)) {
    const ids = new Set(group.map((gem) => gem.id));
    pit.gems = pit.gems.filter((gem) => !ids.has(gem.id));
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
  for (let index = 0; index < SUBSTEPS; index += 1) {
    settle(pit, h);
  }
  for (const gem of pit.gems) {
    gem.age += step;
  }
  pit.splash = Math.max(0, pit.splash - step);
  return mergeTouchingGems(pit);
}

// A splash tosses every gem up and sideways so the pool gets mixed up and
// new matches can form. power is about 1 for a small splash, up to 4.
export function splashPit(pit: Pit, power: number, random: () => number = Math.random): void {
  const strength = Math.max(0.3, Math.min(4, power));
  const lift = Math.sqrt(strength);
  for (const gem of pit.gems) {
    gem.vy = -(260 + random() * 280) * lift;
    gem.vx += (random() * 2 - 1) * (120 + 90 * strength);
  }
  pit.splash = SPLASH_SECONDS;
}
