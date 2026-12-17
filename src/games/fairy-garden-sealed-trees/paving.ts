import { growthReserve } from "./geography";
import { onBelt } from "./belts";
import { ROAD_COST, quote } from "./construction";
import { assign, beside, routeTo, walk } from "./delivery";
import { buildRoad, canUpgradeRoad } from "./roads";
import {
  serviceSite, COLS, ROWS, NEIGHBOR_IDS, inMap, indexOfTile, isGemLevel, isMudPit, occupied, plotAt, protectedTile,
  searchPath, terrainAt, walkerCanEnter, type Pos, type Walker, type World,
} from "./world";

interface Site extends Pos { color: number }
export interface Paving {
  plan: Site[];
  built: number;
  job?: { worker: number; loaded: boolean; site: Site; pos: Pos };
  blocked?: "worker" | "route" | "water" | "material" | "occupied";
}

const index = (p: Pos) => indexOfTile(p.x, p.y);
const valid = (p: Pos, color: number, world?: World) =>
  inMap(p.x, p.y) && !protectedTile(p.x, p.y, world) && (color === -1 || isGemLevel(color));

// Paths belong to live walkers. A snapshot carries the exact position and
// current leg only, and can be cloned before the world is activated.
const assigned = new WeakMap<Paving, Walker>();
const retry = new WeakMap<Paving, { remaining: number; land: number }>();

export function readPaving(raw?: unknown, world?: World): Paving {
  const data = (raw && typeof raw === "object" ? raw : {}) as Partial<Paving>;
  const sites = new Map<number, Site>();
  if (Array.isArray(data.plan)) {
    for (const p of data.plan.slice(0, COLS * ROWS)) {
      if (p && valid(p, p.color, world)) sites.set(index(p), { x: p.x, y: p.y, color: p.color });
    }
  }
  const built = data.built ?? 0;
  const state: Paving = { plan: [...sites.values()], built: Number.isSafeInteger(built) && built > 0 ? built : 0 };
  const job = data.job;
  if (!job?.site || !valid(job.site, job.site.color, world) || !job.pos) return state;
  const site = sites.get(index(job.site));
  const { x, y } = job.pos;
  if (site && site.color === job.site.color && Number.isSafeInteger(job.worker) && job.worker > 0 &&
      typeof job.loaded === "boolean" && Number.isFinite(x) && Number.isFinite(y) &&
      (Number.isInteger(x) || Number.isInteger(y)) && inMap(Math.round(x), Math.round(y))) {
    state.job = { site, worker: job.worker, loaded: job.loaded, pos: { x, y } };
  }
  return state;
}

// Keep wet foundations and temporarily occupied tiles in the queue. A new
// crop or an equal or better road supersedes the old blueprint permanently.
function needed(world: World, { x, y, color }: Site): boolean {
  if ((world.meadow && growthReserve(x, y)) || protectedTile(x, y, world) || isMudPit(world, x, y) || plotAt(world, x, y)) return false;
  if (world.paths.has(indexOfTile(x, y))) return canUpgradeRoad(world, x, y, color);
  const terrain = terrainAt(world, x, y);
  return terrain === "dirt" || terrain === "mud" || terrain === "water";
}

function open(world: World, { x, y }: Pos, departing?: Walker): boolean {
  return !occupied(world, x, y, departing) && !onBelt(world, x, y) &&
    !world.meadow?.flights.some(f => f.to.x === x && f.to.y === y);
}

export function canPlanRoad(world: World, p: Pos, color: number): boolean {
  return valid(p, color, world) && needed(world, { x: p.x, y: p.y, color }) && open(world, p);
}

export function pausePaving(world: World): void {
  const state = world.paving;
  const worker = assigned.get(state);
  if (worker) {
    delete worker.hauling;
    delete worker.aboard;
    if (!worker.site) worker.path = [];
  }
  assigned.delete(state);
  retry.delete(state);
  delete state.job;
  delete state.blocked;
}

export function paintPaving(world: World, points: Pos[], color: number | null): void {
  pausePaving(world);
  const sites = new Map(world.paving.plan.map(p => [index(p), p]));
  for (const p of points) {
    if (!inMap(p.x, p.y)) continue;
    if (color === null) sites.delete(index(p));
    else if (canPlanRoad(world, p, color)) sites.set(index(p), { x: p.x, y: p.y, color });
  }
  world.paving.plan = [...sites.values()];
}

function eligible(world: World, w: Walker) {
  return w.home === "mountain" && !w.site && world.rockCarrier !== w.id;
}

function prune(world: World) {
  world.paving.plan = world.paving.plan.filter(p => needed(world, p));
}

export function restorePaving(world: World): void {
  const state = world.paving;
  const job = state.job;
  pausePaving(world);
  prune(world);
  if (!job) return;
  const worker = world.walkers.find(w => w.id === job.worker);
  const site = state.plan.find(p => index(p) === index(job.site) && p.color === job.site.color);
  if (!worker || worker.hauling || !eligible(world, worker) || !site || terrainAt(world, site.x, site.y) === "water") return;
  const leg = routeTo(world, job.pos, job.loaded ? site : serviceSite(world, "workshop"));
  if (!leg || (job.loaded && !routeTo(world, job.pos, serviceSite(world, "workshop")))) return;
  worker.x = job.pos.x;
  worker.y = job.pos.y;
  assign(worker, leg.path);
  assigned.set(state, worker);
  state.job = { ...job, site };
}

// One reachability search per pickup component, even if a large rectangle
// includes hundreds of isolated tiles. Keep blueprint order among reachable sites.
function dispatch(world: World): Walker | undefined {
  const state = world.paving;
  prune(world);
  if (!state.plan.length) {
    delete state.blocked;
    return;
  }
  const dry = (p: Site) => terrainAt(world, p.x, p.y) !== "water";
  if (!state.plan.some(dry)) {
    state.blocked = "water";
    return;
  }
  state.blocked = "worker";
  const unreachable = new Set<number>();
  for (const worker of world.walkers) {
    if (worker.hauling || !eligible(world, worker)) continue;
    state.blocked = "route";
    // The worker will have left their current tile before the delivery.
    const first = state.plan.find(p => dry(p) && open(world, p, worker));
    if (!first) {
      state.blocked = "occupied";
      continue;
    }
    const pickup = routeTo(world, worker, serviceSite(world, "workshop"));
    if (!pickup || unreachable.has(index(pickup.end))) continue;
    const enter = (x: number, y: number) => walkerCanEnter(world, x, y);
    const reached = new Set<number>();
    const found = searchPath(pickup.end, enter, (x, y) => {
      reached.add(indexOfTile(x, y));
      return beside({ x, y }, first);
    });
    const site = found ? first : state.plan.find(p => dry(p) &&
      NEIGHBOR_IDS[index(p)]!.some(id => reached.has(id)) && open(world, p, worker));
    if (!site) {
      unreachable.add(index(pickup.end));
      continue;
    }
    assign(worker, pickup.path);
    assigned.set(state, worker);
    state.job = { worker: worker.id, site, loaded: false, pos: { x: worker.x, y: worker.y } };
    delete state.blocked;
    return worker;
  }
}

export function stepPaving(world: World, wallet: { metal: number }, dt: number): number {
  if (!(dt > 0) || !Number.isFinite(dt)) return 0;
  const state = world.paving;
  if (state.job && !assigned.has(state)) restorePaving(world);
  let built = 0;
  while (dt > 0 && state.plan.length) {
    // The same dwarf may need to return to mining before this can run.
    const cost = quote(world, ROAD_COST);
    if (!(wallet.metal >= cost.metal)) {
      if (state.blocked !== "material") {
        pausePaving(world);
        prune(world);
        if (state.plan.length) state.blocked = "material";
      }
      break;
    }
    let worker = assigned.get(state);
    if (!worker) {
      if (state.blocked === "worker" && !world.walkers.some(w => !w.hauling && eligible(world, w))) break;
      // Avoid searching the whole map each frame while a route is blocked.
      const wait = retry.get(state);
      if (wait && wait.land === world.land.size && (wait.remaining -= dt) > 0) break;
      retry.delete(state);
      worker = dispatch(world);
      if (!worker) {
        if (state.blocked && state.blocked !== "worker") retry.set(state, { remaining: .4, land: world.land.size });
        break;
      }
    }
    const job = state.job!;
    const { site } = job;
    if (!worker.hauling || !world.walkers.includes(worker) || !eligible(world, worker) ||
        !state.plan.includes(site) || !needed(world, site) || terrainAt(world, site.x, site.y) === "water") {
      pausePaving(world);
      prune(world);
      break;
    }
    const target = job.loaded ? site : serviceSite(world, "workshop");
    if (!beside(worker.path.at(-1) ?? worker, target) || worker.path.some(p => !walkerCanEnter(world, p.x, p.y))) {
      const detour = routeTo(world, worker, target);
      if (!detour) {
        pausePaving(world);
        state.blocked = "route";
        break;
      }
      worker.path = detour.path;
    }
    dt = walk(world, worker, dt);
    job.pos.x = worker.x;
    job.pos.y = worker.y;
    if (worker.path.length) break;
    if (!job.loaded) {
      const outbound = routeTo(world, worker, site);
      if (!outbound) {
        pausePaving(world);
        state.blocked = "route";
        break;
      }
      job.loaded = true;
      worker.path = outbound.path;
      continue;
    }
    pausePaving(world);
    if (!open(world, site) || buildRoad(world, site.x, site.y, site.color) !== null) {
      state.blocked = "occupied";
      break;
    }
    world.plans -= cost.plans;
    wallet.metal -= cost.metal;
    state.plan.splice(state.plan.indexOf(site), 1);
    state.built++;
    built++;
  }
  return built;
}
