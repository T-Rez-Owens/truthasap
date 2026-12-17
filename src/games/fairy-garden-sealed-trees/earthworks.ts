// Piglets pick up mud at the shed and walk it to the mine or a new pit
// tile. Field deliveries use the shared farm planner instead.
import { onBelt } from "./belts";
import { assign, beside, eligible, findCarrier, routeTo, walk } from "./delivery";
import { growthReserve, regionIndex } from "./geography";
import {
  BUILDINGS, serviceSite, structureAt, baseTile, inMap, indexOfTile, neighbors, occupied, protectedTile, setLand,
  terrainAt, walkerCanEnter, type Pos, type World, type WorldEvent,
} from "./world";

type Project = "pit" | "mountain";

interface Load {
  to: Pos;
  target: Project;
  cost: number;
  worker: number;
  loaded: boolean;
  pos: Pos;
}

export interface MudFlight {
  from: Pos;
  to: Pos;
  target: Project | "field"; // v2.6 could have field orders in the air.
  cost: number;
  t: number;
  walker?: number;
}

export interface Earthworks {
  mud: number;
  depth: number;
  pit: Pos[];
  haul?: Load;
  flights: MudFlight[];
}

const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
const copy = (p: Pos) => ({ x: p.x, y: p.y });
const home = (p: Pos) => !!p && inMap(p.x, p.y) && regionIndex(p.x, p.y) === -1;
const validId = (id: unknown) => typeof id === "number" && Number.isSafeInteger(id) && id > 0;

export function pitSize(m: Earthworks | null): number {
  return m ? 1 + m.pit.length : 0;
}

export function metalBoost(m: Earthworks | null): number {
  return m ? 1 + (m.depth - 1) * 0.1 : 1;
}

// Keep the outside of the mountain low as it grows away from the summit.
export function summitLift(m: Earthworks | null, x: number, y: number): number {
  return m ? Math.max(0, Math.min(3, Math.floor((m.depth + 1) / 3)) - Math.floor(Math.hypot(x, y) / 2)) : 0;
}

export function mudCost(m: Earthworks, target: Project | "field"): number {
  return target === "mountain" ? m.depth + 2 : target === "pit" ? pitSize(m) + 1 : 2;
}

export function atPit(world: World, x: number, y: number): boolean {
  if (terrainAt(world, x, y) !== "mud" || structureAt(world, x, y)) return false;
  return !world.meadow || baseTile(x, y).terrain === "mud" || world.meadow.pit.some(p => p.x === x && p.y === y);
}

function validProject(m: Earthworks, target: string, to: Pos, cost: number, world?: World) {
  return home(to) && (target === "pit" || (target === "mountain" && same(to, world ? serviceSite(world, "mine") : BUILDINGS.mine))) &&
    cost === mudCost(m, target);
}

export function readEarthworks(m: Earthworks, saved: Partial<Earthworks>, world?: World): void {
  if (Array.isArray(saved.pit)) {
    const seen = new Set<number>();
    for (const p of saved.pit) {
      if (!home(p) || protectedTile(p.x, p.y, world)) continue;
      const id = indexOfTile(p.x, p.y);
      if (seen.has(id) || !neighbors(p.x, p.y).some(q =>
        seen.has(indexOfTile(q.x, q.y)) || baseTile(q.x, q.y).terrain === "mud")) continue;
      seen.add(id);
      m.pit.push(copy(p));
    }
  }
  const job = saved.haul;
  if (job?.pos && validId(job.worker) && typeof job.loaded === "boolean" &&
      validProject(m, job.target, job.to, job.cost, world) &&
      (Number.isInteger(job.pos.x) || Number.isInteger(job.pos.y)) &&
      inMap(Math.round(job.pos.x), Math.round(job.pos.y))) {
    m.haul = {
      worker: job.worker, target: job.target, cost: job.cost, loaded: job.loaded,
      pos: copy(job.pos), to: copy(job.to),
    };
  }
  if (!Array.isArray(saved.flights)) return;
  const seen = new Set<number>();
  for (const f of saved.flights) {
    if (!f?.from || !home(f.to) || !Number.isFinite(f.t) || f.t < 0 || f.t >= 1 ||
      !inMap(Math.round(f.from.x), Math.round(f.from.y))) continue;
    const id = indexOfTile(f.to.x, f.to.y);
    if (seen.has(id)) continue;
    seen.add(id);
    // Refund the reserved mud from old cross-map throws, once per target.
    // A reload can never complete distant groundwork without a worker.
    if (!Array.isArray(saved.pit) && (f.target === "field" && f.cost === 2 ||
        f.target === "mountain" && same(f.to, BUILDINGS.mine) && validId(f.cost) && f.cost >= 3 && f.cost <= m.depth + 2)) {
      m.mud += f.cost;
    } else if (!m.haul && !m.flights.length && validId(f.walker) && beside(f.from, f.to) &&
      validProject(m, f.target, f.to, f.cost, world)) {
      m.flights.push({ walker: f.walker, target: f.target, cost: f.cost, t: f.t, from: copy(f.from), to: copy(f.to) });
    }
  }
}

function edge(world: World, target: Project, p: Pos): boolean {
  const { x, y } = p;
  if (target === "pit") return atPit(world, x, y);
  const ground = terrainAt(world, x, y);
  return ground === "rock" || ground === "peak";
}

function open(world: World, target: Project, p: Pos): boolean {
  const { x, y } = p;
  if (!home(p) || terrainAt(world, x, y) !== "water" || protectedTile(x, y, world)) return false;
  const id = indexOfTile(x, y);
  return !world.planned.has(id) && !world.paths.has(id) && !world.sculpt.has(id) &&
    !world.paving.plan.some(road => same(road, p)) && !occupied(world, x, y) && !onBelt(world, x, y) &&
    neighbors(x, y).some(q => edge(world, target, q));
}

// Only inspect the original towns and their additions. Prefer the dedicated
// water strips north of the peak and west of the mud pit, then nearby sea.
function fringe(world: World, target: Project): Pos | null {
  let best: Pos | null = null;
  let score = Infinity;
  const consider = (p: Pos) => {
    if (!edge(world, target, p)) return;
    for (const q of neighbors(p.x, p.y)) {
      const { x, y } = q;
      if (growthReserve(x, y) && (target === "pit") !== (y > 7)) continue;
      const rank = (growthReserve(x, y) ? 0 : 10000) + (target === "pit"
        ? (x - 2) ** 2 + (y - 11) ** 2 : (x - 2) ** 2 + (y - 1) ** 2);
      if (rank < score && open(world, target, q)) {
        best = q;
        score = rank;
      }
    }
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 7; x++) consider({ x, y });
  if (target === "pit") world.meadow?.pit.forEach(consider);
  else for (const tile of world.land.values()) if (tile.terrain === "rock") consider(tile);
  return best;
}

export function canRaiseMountain(world: World): boolean {
  const m = world.meadow;
  return !!m && !m.haul && !m.flights.length && !!fringe(world, "mountain");
}

// Hand-operated excavators can also raise the mountain with a real bucket.
export function raiseMountain(world: World): boolean {
  if (!world.meadow) return false;
  const tile = fringe(world, "mountain");
  if (!tile) return false;
  setLand(world, { ...tile, terrain: "rock", height: 1 });
  world.meadow.depth++;
  return true;
}

function prepare(world: World, target: Project, reserved: number) {
  const m = world.meadow;
  if (!m) return "No mud pit here.";
  if (m.haul || m.flights.length) return "A mud delivery is already under way.";
  const cost = mudCost(m, target);
  if (m.mud >= cost && m.mud - reserved < cost) return "Wait for more mud. A field delivery has the rest.";
  if (m.mud < cost) return m.dirt ? "Wait for the Piglet to roll more mud." : "Dig dirt in the mine to refill the pit.";
  const carrier = findCarrier(world, serviceSite(world, "shed"));
  if (!carrier) return "Free a Muddy friend to carry mud from the shed.";
  const tile = fringe(world, target);
  if (!tile) return target === "mountain" ? "Leave unplanned water beside Metal Mountain." : "Leave unplanned water beside Mud Valley.";
  const to = target === "mountain" ? serviceSite(world, "mine") : tile;
  if (!routeTo(world, carrier.pickup.end, to)) return "Open a path from the shed for this delivery.";
  return { ...carrier, cost, to: copy(to) };
}

export function growthError(world: World, target: Project, reserved = 0): string | null {
  const ready = prepare(world, target, reserved);
  return typeof ready === "string" ? ready : null;
}

const bound = new WeakSet<Load>();

export function launchMud(world: World, target: Project, reserved = 0): Pos | null {
  const m = world.meadow;
  const ready = prepare(world, target, reserved);
  if (!m || typeof ready === "string") return null;
  const { worker, pickup, to, cost } = ready;
  m.mud -= cost;
  m.haul = { to, worker: worker.id, loaded: false, pos: copy(worker), cost, target };
  assign(worker, pickup.path);
  bound.add(m.haul);
  return copy(to);
}

function release(world: World, refund: boolean): void {
  const m = world.meadow;
  if (!m?.haul) return;
  const worker = world.walkers.find(w => w.id === m.haul!.worker);
  if (worker?.hauling && bound.has(m.haul)) {
    delete worker.hauling;
    delete worker.aboard;
    worker.path = [];
  }
  if (refund) m.mud += m.haul.cost;
  delete m.haul;
}

// Walker arrays are recreated on load, so rebind this exact trip rather
// than charging again or allowing a different animal to finish its work.
export function restoreMudHaul(world: World): void {
  const job = world.meadow?.haul;
  if (!job || bound.has(job)) return;
  const worker = world.walkers.find(w => w.id === job.worker);
  const leg = routeTo(world, job.pos, job.loaded ? job.to : serviceSite(world, "shed"));
  if (!worker || worker.hauling || !eligible(world, worker) || !leg) return release(world, true);
  worker.x = job.pos.x;
  worker.y = job.pos.y;
  assign(worker, leg.path);
  bound.add(job);
}

const SPLASH_SECONDS = 0.55;
export function stepSplashes(world: World, dt: number, events: WorldEvent[]): void {
  const m = world.meadow;
  if (!m || !(dt > 0)) return;
  restoreMudHaul(world);
  const job = m.haul;
  if (job) {
    const worker = world.walkers.find(w => w.id === job.worker);
    if (!worker?.hauling || !eligible(world, worker) ||
      !validProject(m, job.target, job.to, job.cost, world)) return release(world, true);
    const goal = job.loaded ? job.to : serviceSite(world, "shed");
    if (!beside(worker.path.at(-1) ?? worker, goal) || worker.path.some(p => !walkerCanEnter(world, p.x, p.y))) {
      const leg = routeTo(world, worker, goal);
      if (!leg) return release(world, true);
      worker.path = leg.path;
    }
    dt = walk(world, worker, dt);
    if (!job.loaded && !worker.path.length) {
      const outbound = routeTo(world, worker, job.to);
      if (!outbound) return release(world, true);
      job.loaded = true;
      worker.path = outbound.path;
      dt = walk(world, worker, dt);
    }
    job.pos = copy(worker);
    if (worker.path.length) return;
    if (!beside(worker, job.to)) return release(world, true);
    m.flights.push({
      from: job.pos, to: job.to, walker: job.worker, target: job.target, cost: job.cost, t: 0,
    });
    release(world, false);
  }
  const f = m.flights[0];
  if (!f || (f.t += dt / SPLASH_SECONDS) < 1 - 1e-9) return;
  m.flights.shift();
  if (!beside(f.from, f.to) || !validProject(m, f.target, f.to, f.cost, world) ||
      !(f.target === "mountain" ? raiseMountain(world) : open(world, "pit", f.to))) {
    m.mud += f.cost;
    return;
  }
  if (f.target === "pit") {
    setLand(world, { ...f.to, terrain: "mud", height: 0 });
    m.pit.push(f.to);
  }
  events.push({ kind: "splash", walker: f.walker, ...f.to });
}
