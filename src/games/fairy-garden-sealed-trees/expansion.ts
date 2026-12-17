import { growthReserve } from "./geography";
// The plan is an allow-list. The player can paint ahead of the shore,
// but the crew can only build outward from ground the garage can reach.
import { onBelt } from "./belts";
import { pausePaving } from "./paving";
import { FILL_LIMIT, type Circuits, type FillKind } from "./circuits";
import { assign, availableHauler, beside, eligible, findCarrier, routeTo, walk } from "./delivery";
import {
  BUILDINGS, serviceSite, COLS, ROWS, baseTile, inMap, machineAt, machineCanEnter, neighbors, plotAt, protectedTile,
  NEIGHBOR_IDS, heightAt, indexOfTile, isMudPit, openSea, reachable, searchPath, setLand, spotAt, terrainAt, tileAtIndex, walkerCanEnter,
  type Pos, type World,
} from "./world";

export { availableHauler };
export const EXPANSION_GOAL = 10;
export const FILL_COST: Record<FillKind, number> = { grass: 1, field: 2, mud: 3 };

// The original grinder bin and saved foundation orders keep their key.
// A load from that bin now delivers bare dirt. Emerald turf is never fill.
export function fillTerrain(kind: FillKind) {
  return kind === "grass" ? "dirt" : kind;
}

// Original blueprints were always painted on water. Record the original dry
// surface explicitly so a later manual change takes precedence over the plan.
interface Site extends Pos { terrain: FillKind; from?: "dirt" | "mud" }

interface Delivery {
  worker: number;
  pos: Pos;
  pickup: Pos;
  site: Site;
  count: number;
  loaded: boolean;
  mud?: true; // The shed stays the source for this trip, even if Blue arrives.
}

export interface Expansion {
  plan: Site[];
  enabled: boolean;
  reserve: number; // Keep this much of each type of fill in the grinder.
  job?: Delivery;
  blocked?: "worker" | "route";
  built: number;
}

// Direct callers may step freshly parsed saves without a separate load hook.
// Profile snapshots lose object identity, so explicit restore always rebinds.
const pending = new WeakSet<Expansion>();
const index = ({ x, y }: Pos): number => indexOfTile(x, y);
// A newer garden has a smaller starting coastline than the original one.
// The live world, available on restore, decides which sites are still water.
const plannable = (p: Pos, world?: World): boolean => inMap(p.x, p.y) && !protectedTile(p.x, p.y, world);

export function readExpansion(raw?: unknown, world?: World): Expansion {
  const data = (typeof raw === "object" && raw ? raw : {}) as Partial<Expansion>;
  const plan = new Map<number, Site>();
  if (Array.isArray(data.plan)) {
    for (const site of data.plan.slice(0, COLS * ROWS)) {
      if (!site || !plannable(site, world)) continue;
      const { x, y, terrain } = site;
      if (terrain !== "grass" && terrain !== "mud" && terrain !== "field") continue;
      // Old saves called bare ground grass. Restoration below rechecks the
      // actual ground and discards the order if real turf now occupies it.
      const original: unknown = site.from;
      const from = original === "grass" ? "dirt" : original;
      if (from === undefined) plan.set(index(site), { x, y, terrain });
      else if ((from === "dirt" || from === "mud") && from !== fillTerrain(terrain)) plan.set(index(site), { x, y, terrain, from });
    }
  }
  const count = (n: unknown, cap: number) =>
    typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(cap, Math.floor(n))) : 0;
  // Empty lists are valid for road-only builds. Missing/malformed lists
  // cannot opt a corrupted save into automation.
  const enabled = data.enabled === true && Array.isArray(data.plan);
  const state: Expansion = {
    plan: [...plan.values()], enabled, reserve: count(data.reserve, FILL_LIMIT), built: count(data.built, COLS * ROWS),
  };
  if (enabled) pending.add(state);
  const job = data.job;
  if (!enabled || !job?.site || !plannable(job.site, world) || !job.pos || !job.pickup) return state;
  const site = plan.get(index(job.site));
  const { x, y } = job.pos;
  const source = job.mud ? "shed" : "pit";
  if (!site || site.terrain !== job.site.terrain || job.count !== FILL_COST[site.terrain] ||
      !Number.isSafeInteger(job.worker) || job.worker <= 0 || typeof job.loaded !== "boolean" ||
      !Number.isFinite(x) || !Number.isFinite(y) || (!Number.isInteger(x) && !Number.isInteger(y)) ||
      !inMap(Math.round(x), Math.round(y)) || !inMap(job.pickup.x, job.pickup.y) ||
      (job.mud !== undefined && (job.mud !== true || site.terrain !== "field")) ||
      !beside(job.pickup, world ? serviceSite(world, source) : BUILDINGS[source])) return state;
  state.job = {
    worker: job.worker, pos: { x, y }, site, count: job.count, loaded: job.loaded,
    pickup: { x: job.pickup.x, y: job.pickup.y }, ...(job.mud ? { mud: true } : {}),
  };
  return state;
}

function open(world: World, p: Pos, worker?: number): boolean {
  const { x, y } = p;
  return inMap(x, y) && !protectedTile(x, y, world) &&
    !world.meadow?.flights.some(f => f.to.x === x && f.to.y === y) &&
    !world.paths.has(index(p)) && !plotAt(world, x, y) && !spotAt(world, x, y) &&
    !machineAt(world, x, y) && !world.machines.some(m => m.job?.tx === x && m.job.ty === y) &&
    !world.walkers.some(w => w.id !== worker && Math.round(w.x) === x && Math.round(w.y) === y) &&
    !world.piles.some(pile => index(pile) === index(p)) && !onBelt(world, x, y);
}

function available(world: World, p: Pos, kind: FillKind, worker?: number): boolean {
  if (world.meadow && growthReserve(p.x, p.y)) return false;
  const here = terrainAt(world, p.x, p.y);
  if (here === fillTerrain(kind) || (here !== "water" && here !== "dirt" && here !== "mud")) return false;
  if (isMudPit(world, p.x, p.y) || (kind === "field" && world.sculpt.has(index(p)))) return false;
  if (kind !== "grass" && world.paving.plan.some(r => r.x === p.x && r.y === p.y)) return false;
  return open(world, p, worker);
}

export function canPlan(world: World, p: Pos, kind: FillKind): boolean {
  return available(world, p, kind);
}

function unchanged(world: World, site: Site): boolean {
  return !(world.meadow && growthReserve(site.x, site.y)) && terrainAt(world, site.x, site.y) === (site.from ?? "water") &&
    !isMudPit(world, site.x, site.y) && !protectedTile(site.x, site.y, world) && !world.paths.has(index(site));
}

// Painting or erasing pauses the crew so a half-finished plan never spends fill.
export function paintExpansion(state: Expansion, world: World, tiles: Pos[], terrain: FillKind | null): void {
  const sites = new Map(state.plan.map(s => [index(s), s]));
  for (const p of tiles) {
    if (!inMap(p.x, p.y)) continue;
    if (!terrain) sites.delete(index(p));
    else if (canPlan(world, p, terrain)) {
      const from = terrainAt(world, p.x, p.y);
      const site: Site = { x: p.x, y: p.y, terrain };
      if (from === "dirt" || from === "mud") site.from = from;
      sites.set(index(p), site);
    }
  }
  state.plan = [...sites.values()];
  pauseExpansion(state, world);
}

export function expansionCoast(world: World): Set<number> {
  const coast = new Set<number>();
  for (const { x, y } of reachable(world, serviceSite(world, "garage"), COLS * ROWS)) {
    for (const p of neighbors(x, y)) {
      if (terrainAt(world, p.x, p.y) === "water" && canPlan(world, p, "grass")) coast.add(index(p));
    }
  }
  return coast;
}

// A shortcut for small screens. Leave the pond for deliberate manual marking.
export function coastStrip(state: Expansion, coast: Set<number>, kind: FillKind, world?: World): Pos[] {
  const taken = new Set(state.plan.map(index));
  const home = kind === "mud" ? "shed" : kind === "field" ? "garage" : "pit";
  const target = world ? serviceSite(world, home, world.activeIsland) : BUILDINGS[home];
  const distance = (p: Pos) => (p.x - target.x) ** 2 + (p.y - target.y) ** 2;
  return [...coast].filter(i => !taken.has(i))
    .map(tileAtIndex)
    .filter(p => openSea(p.x, p.y) || baseTile(p.x, p.y).terrain !== "water")
    .sort((a, b) => distance(a) - distance(b)).slice(0, 8);
}

// One flood fill covers an entire brush stroke. Every destination needs a
// connected neighbor where the carrier can stand to unload.
function access(world: World): Uint8Array {
  const mask = new Uint8Array(COLS * ROWS);
  for (const p of reachable(world, serviceSite(world, "garage"), COLS * ROWS)) {
    for (const id of NEIGHBOR_IDS[index(p)]!) mask[id] = 1;
  }
  return mask;
}

function mudEra(world?: World): boolean {
  return !!world?.meadow && !world.meadow.blue;
}

function funded(state: Expansion, circuits: Circuits, kind: FillKind, world?: World, mud = mudEra(world)): boolean {
  if (mud) return kind === "field" && (world?.meadow?.mud ?? 0) >= FILL_COST.field;
  return circuits.fill[kind] >= state.reserve + FILL_COST[kind];
}

export function nextExpansion(state: Expansion, circuits: Circuits, coast: Set<number>, world?: World) {
  let short: FillKind | undefined;
  let dry: Uint8Array | undefined;
  for (const site of state.plan) {
    const kind = site.terrain;
    if (mudEra(world) && kind !== "field") continue;
    if (site.from) {
      if (!world || !(dry ??= access(world))[index(site)]) continue;
    } else if (!coast.has(index(site))) continue;
    if (world && (!unchanged(world, site) || !canPlan(world, site, kind))) continue;
    if (funded(state, circuits, kind, world)) return { next: site };
    short ??= kind;
  }
  return { short };
}

function markPlan(state: Expansion, world: World): void {
  world.planned = new Set(state.plan.map(index));
}

// Fill is held by the single delivery instead of removed from the bin.
// Even if the grinder reaches capacity in transit, cancellation never needs
// to refund into a full bin, and no other order can spend the same fill.
function release(state: Expansion, world: World): void {
  const worker = world.walkers.find(w => w.id === state.job?.worker);
  if (worker?.hauling) {
    delete worker.hauling;
    delete worker.aboard;
    if (!worker.site) worker.path = [];
  }
  pending.delete(state);
  idle.delete(state);
  delete state.job;
  delete state.blocked;
}

export function pauseExpansion(state: Expansion, world: World): void {
  release(state, world);
  pausePaving(world);
  state.enabled = false;
  markPlan(state, world);
}

export function restoreExpansion(state: Expansion, world: World): void {
  pruneCompleted(state, world);
  markPlan(state, world);
  pending.delete(state);
  const job = state.job;
  if (!job) return;
  const worker = world.walkers.find(w => w.id === job.worker);
  const source = serviceSite(world, job.mud ? "shed" : "pit");
  const leg = routeTo(world, job.pos, job.loaded ? job.site : source);
  if (!worker || !eligible(world, worker) || !leg || !state.plan.includes(job.site) ||
      !available(world, job.site, job.site.terrain, worker.id)) {
    delete state.job;
    return;
  }
  if (!job.loaded) job.pickup = leg.end;
  worker.x = job.pos.x;
  worker.y = job.pos.y;
  assign(worker, leg.path);
}

// Validate the specific site instead of scanning the entire coastline every
// animation frame. An isolated patch of land cannot seed the next island.
function connected(world: World, site: Site): boolean {
  const enter = (x: number, y: number) => machineCanEnter(world, x, y);
  return neighbors(site.x, site.y).some(p => enter(p.x, p.y)) &&
    !!searchPath(serviceSite(world, "garage"), enter, (x, y) => beside({ x, y }, site));
}

// Unfunded plans wake as soon as a bin crosses its price. With stock but
// no reachable site, retry at most twice per simulated second unless new
// terrain opens a route. Idle time never becomes travel credit.
interface Idle {
  plan: Site[];
  world: World;
  bins: number;
  land: number;
  trees: number;
  piles: number;
  retry: number;
  route: boolean;
}
const idle = new WeakMap<Expansion, Idle>();

function dispatch(state: Expansion, circuits: Circuits, world: World, dt: number): boolean {
  delete state.blocked;
  if (!availableHauler(world)) {
    state.blocked = "worker";
    return false;
  }
  const mud = mudEra(world);
  const bins = Number(funded(state, circuits, "field", world)) +
    2 * Number(funded(state, circuits, "grass", world)) + 4 * Number(funded(state, circuits, "mud", world)) + 8 * Number(mud);
  const land = world.land.size, trees = world.trees.size, piles = world.piles.length;
  const wait = idle.get(state);
  if (wait && wait.world === world && wait.plan === state.plan && wait.bins === bins &&
      wait.land === land && wait.trees === trees && wait.piles === piles && (wait.retry -= dt) > 0) {
    if (wait.route) state.blocked = "route";
    return false;
  }
  idle.delete(state);
  pruneCompleted(state, world);
  if (!state.plan.length) return false;
  let mask: Uint8Array | undefined;
  const source = serviceSite(world, mud ? "shed" : "pit");
  const defer = (route: boolean): false => {
    if (route) state.blocked = "route";
    const retry = !mask ? Infinity : route ? 0.5 : 1;
    idle.set(state, { world, plan: state.plan, bins, land, trees, piles, retry, route });
    return false;
  };
  let carrier: ReturnType<typeof findCarrier> = null;
  let site: Site | undefined;
  for (const p of state.plan) {
    if (!funded(state, circuits, p.terrain, world)) continue;
    mask ??= access(world);
    if (!mask[index(p)]) continue;
    carrier ??= findCarrier(world, source);
    if (!carrier) return defer(true);
    if (available(world, p, p.terrain, carrier.worker.id)) {
      site = p;
      break;
    }
  }
  if (!site || !carrier) return defer(false);
  if (!routeTo(world, carrier.pickup.end, site)) return defer(true);
  const { worker, pickup } = carrier;
  assign(worker, pickup.path);
  state.job = {
    worker: worker.id, pos: { x: worker.x, y: worker.y }, pickup: pickup.end,
    site, count: FILL_COST[site.terrain], loaded: false, ...(mud ? { mud: true } : {}),
  };
  return true;
}

function pruneCompleted(state: Expansion, world: World): void {
  const remaining = state.plan.filter(p => unchanged(world, p));
  if (remaining.length !== state.plan.length) {
    state.plan = remaining;
    markPlan(state, world);
  }
  if (!remaining.length && !world.paving.plan.length) pauseExpansion(state, world);
}

export function stepExpansion(state: Expansion, circuits: Circuits, world: World, dt: number): number {
  if (!state.plan.length) {
    if (state.job || state.blocked) release(state, world);
    if (!world.paving.plan.length) state.enabled = false;
    return 0;
  }
  if (!state.enabled || (!state.job?.mud && !mudEra(world) && circuits.ground < EXPANSION_GOAL)) {
    if (state.job || state.blocked) release(state, world);
    return 0;
  }
  if (dt <= 0 || !Number.isFinite(dt)) return 0;
  if (pending.has(state)) restoreExpansion(state, world);

  let added = 0;
  // Each pass either moves the carrier, finishes one leg, or stops. Never
  // bank idle time while the crew waits for materials, a route or a hire.
  while (dt > 0 && state.enabled && state.plan.length) {
    if (!state.job) {
      if ((!mudEra(world) && circuits.ground < EXPANSION_GOAL) ||
          !dispatch(state, circuits, world, dt)) break;
    }
    const job = state.job!;
    const { site, count } = job;
    const worker = world.walkers.find(w => w.id === job.worker);
    if (!worker?.hauling || !eligible(world, worker) || !state.plan.includes(site) ||
        !unchanged(world, site) || !available(world, site, site.terrain, job.worker) ||
        (!job.mud && mudEra(world)) || !funded(state, circuits, site.terrain, world, !!job.mud)) {
      release(state, world);
      pruneCompleted(state, world);
      break;
    }
    const target = job.loaded ? site : serviceSite(world, job.mud ? "shed" : "pit");
    if (!beside(worker.path.at(-1) ?? worker, target) ||
        worker.path.some(p => !walkerCanEnter(world, p.x, p.y))) {
      const detour = routeTo(world, worker, target);
      if (!detour) {
        release(state, world);
        state.blocked = "route";
        break;
      }
      if (!job.loaded) job.pickup = detour.end;
      worker.path = detour.path;
    }
    dt = walk(world, worker, dt);
    job.pos.x = worker.x;
    job.pos.y = worker.y;
    if (worker.path.length) break;

    if (!job.loaded) {
      const outbound = routeTo(world, worker, site);
      if (!outbound) {
        release(state, world);
        state.blocked = "route";
        break;
      }
      job.loaded = true;
      worker.path = outbound.path;
      continue;
    }

    release(state, world);
    if (!connected(world, site)) break;
    if (job.mud && world.meadow) world.meadow.mud -= count;
    else circuits.fill[site.terrain] -= count;
    const { x, y, terrain } = site;
    setLand(world, { x, y, terrain: fillTerrain(terrain), height: heightAt(world, x, y) === 1 ? 1 : 0 });
    if (job.mud) plotAt(world, x, y)!.soil = 1;
    state.plan.splice(state.plan.indexOf(site), 1);
    world.planned.delete(index(site));
    state.built++;
    added++;
    if (!state.plan.length && !world.paving.plan.length) state.enabled = false;
  }
  return added;
}
