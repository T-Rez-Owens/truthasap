// The plan is an allow-list. The player can paint ahead of the shore,
// but the crew can only build outward from ground the garage can reach.
import { onBelt } from "./belts";
import { FILL_LIMIT, type Circuits, type FillKind } from "./circuits";
import {
  BUILDINGS, COLS, ROWS, baseTile, inMap, machineAt, neighbors, plotAt, protectedTile,
  reachable, setLand, spotAt, terrainAt, type Pos, type World,
} from "./world";

export const EXPANSION_GOAL = 10;
export const SECONDS_PER_TILE = 2;
export const FILL_COST: Record<FillKind, number> = { grass: 1, field: 2, mud: 3 };

interface Site extends Pos { terrain: FillKind }

export interface Expansion {
  plan: Site[];
  enabled: boolean;
  reserve: number; // Keep this much of each type of fill in the grinder.
  elapsed: number;
  built: number;
}

const index = ({ x, y }: Pos): number => y * COLS + x;
const water = (p: Pos): boolean => inMap(p.x, p.y) && baseTile(p.x, p.y).terrain === "water";

export function readExpansion(raw?: unknown): Expansion {
  const data = (typeof raw === "object" && raw ? raw : {}) as Partial<Expansion>;
  const plan = new Map<number, Site>();
  if (Array.isArray(data.plan)) {
    for (const site of data.plan.slice(0, COLS * ROWS)) {
      if (!site || !water(site)) continue;
      const { x, y, terrain } = site;
      if (terrain === "grass" || terrain === "mud" || terrain === "field") plan.set(index(site), { x, y, terrain });
    }
  }
  const count = (n: unknown, cap: number) =>
    typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(cap, Math.floor(n))) : 0;
  const enabled = data.enabled === true && plan.size > 0;
  return {
    plan: [...plan.values()], enabled, reserve: count(data.reserve, FILL_LIMIT), built: count(data.built, COLS * ROWS),
    elapsed: enabled && typeof data.elapsed === "number" && data.elapsed >= 0 && data.elapsed < SECONDS_PER_TILE
      ? data.elapsed : 0,
  };
}

function open(world: World, p: Pos): boolean {
  const { x, y } = p;
  return water(p) && terrainAt(world, x, y) === "water" && !protectedTile(x, y) &&
    !world.paths.has(index(p)) && !plotAt(world, x, y) && !spotAt(world, x, y) &&
    !machineAt(world, x, y) && !world.machines.some(m => m.job?.tx === x && m.job.ty === y) &&
    !world.walkers.some(w => Math.round(w.x) === x && Math.round(w.y) === y) &&
    !world.piles.some(pile => index(pile) === index(p)) && !onBelt(world, x, y);
}

// Painting or erasing pauses the crew so a half-finished plan never spends fill.
export function paintExpansion(state: Expansion, world: World, tiles: Pos[], terrain: FillKind | null): void {
  const sites = new Map(state.plan.map(s => [index(s), s]));
  for (const p of tiles) {
    if (!inMap(p.x, p.y)) continue;
    if (!terrain) sites.delete(index(p));
    else if (open(world, p)) sites.set(index(p), { x: p.x, y: p.y, terrain });
  }
  state.plan = [...sites.values()];
  state.enabled = false;
  state.elapsed = 0;
}

export function expansionCoast(world: World): Set<number> {
  const coast = new Set<number>();
  for (const { x, y } of reachable(world, BUILDINGS.garage, COLS * ROWS)) {
    for (const p of neighbors(x, y)) {
      if (open(world, p)) coast.add(index(p));
    }
  }
  return coast;
}

// A shortcut for small screens. Leave the pond for deliberate manual marking.
export function coastStrip(state: Expansion, coast: Set<number>, kind: FillKind): Pos[] {
  const taken = new Set(state.plan.map(index));
  const target = kind === "mud" ? BUILDINGS.shed : kind === "field" ? BUILDINGS.garage : BUILDINGS.pit;
  const distance = (p: Pos) => (p.x - target.x) ** 2 + (p.y - target.y) ** 2;
  return [...coast].filter(i => !taken.has(i))
    .map(i => ({ x: i % COLS, y: Math.floor(i / COLS) }))
    .filter(p => {
      for (let x = p.x; x < COLS; x++) if (baseTile(x, p.y).terrain !== "water") return false;
      return true;
    })
    .sort((a, b) => distance(a) - distance(b)).slice(0, 8);
}

export function nextExpansion(state: Expansion, circuits: Circuits, coast: Set<number>) {
  let short: FillKind | undefined;
  for (const site of state.plan) {
    if (!coast.has(index(site))) continue;
    const kind = site.terrain;
    if (circuits.fill[kind] >= state.reserve + FILL_COST[kind]) return { next: site };
    short ??= kind;
  }
  return { short };
}

export function stepExpansion(state: Expansion, circuits: Circuits, world: World, dt: number): number {
  if (!state.enabled || circuits.ground < EXPANSION_GOAL || dt <= 0 || !Number.isFinite(dt)) return 0;
  state.elapsed += dt;
  if (state.elapsed < SECONDS_PER_TILE) return 0;
  // A player may have manually filled a marked tile in the meantime.
  state.plan = state.plan.filter(p => terrainAt(world, p.x, p.y) === "water");
  const coast = expansionCoast(world);
  let added = 0;
  // Each pass consumes one site. A blocked crew cannot bank catch-up time.
  while (state.plan.length && state.elapsed >= SECONDS_PER_TILE) {
    const { next } = nextExpansion(state, circuits, coast);
    if (!next) {
      state.elapsed = 0;
      break;
    }
    circuits.fill[next.terrain] -= FILL_COST[next.terrain];
    setLand(world, { ...next, height: 0 });
    state.plan.splice(state.plan.indexOf(next), 1);
    state.built++;
    added++;
    state.elapsed -= SECONDS_PER_TILE;
    for (const p of neighbors(next.x, next.y)) if (open(world, p)) coast.add(index(p));
  }
  if (!state.plan.length) {
    state.enabled = false;
    state.elapsed = 0;
  }
  return added;
}
