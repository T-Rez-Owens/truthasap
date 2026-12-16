// Animal-first gardens keep the original town coordinates. Old islands carry
// a null meadow so their dig sites and printing progression stay unchanged.
import { GEM_LADDER } from "./palette";
import {
  BUILDINGS, COLS, DESIGNS, ROWS, inMap, indexOfTile, machineCanEnter, neighbors,
  plotAt, searchPath, setLand, terrainAt, tileAtIndex, travel, walkerCanEnter,
  type MachineKind, type Pos, type Walker, type World, type WorldEvent,
} from "./world";

export const PEACH_GOAL = 100;
const SIDES = ["north", "east", "south", "west"] as const;
type Side = typeof SIDES[number];
type Destination = "field" | "mountain";

const FLIGHT_SECONDS = 0.9;

export interface MudFlight {
  from: Pos;
  to: Pos;
  target: Destination;
  cost: number;
  t: number;
  walker?: number;
}

export interface Meadow {
  flights: MudFlight[];
  blue: boolean;
  depth: number;
  mud: number;
  target: Destination | "stock";
  direction: "all" | Side;
  next: number;
  basket: number[];
  peachReady: boolean;
  clock: number;
  peaches: [number, number][]; // [simulation time, harvested count]
}

export function freshMeadow(): Meadow {
  return {
    flights: [], blue: false, depth: 1, mud: 0, target: "field", direction: "all", next: 0,
    basket: GEM_LADDER.map(() => 0), peachReady: false, clock: 0, peaches: [],
  };
}

function count(n: unknown): number {
  return typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : 0;
}

export function readMeadow(raw: unknown): Meadow | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const saved = raw as Partial<Meadow>;
  const m = freshMeadow();
  m.blue = saved.blue === true;
  m.depth = count(saved.depth) || 1;
  m.mud = count(saved.mud);
  if (Array.isArray(saved.flights)) {
    const seen = new Set<number>();
    for (const f of saved.flights) {
      if (!f?.from || !f.to || !inMap(f.to.x, f.to.y) ||
        !Number.isFinite(f.from.x) || !Number.isFinite(f.from.y) ||
        !inMap(Math.round(f.from.x), Math.round(f.from.y)) ||
        !Number.isFinite(f.t) || f.t < 0 || f.t >= 1) continue;
      if (f.target === "mountain") {
        // A direct excavator dump may have raised the mountain mid-flight.
        if (f.to.x !== BUILDINGS.mine.x || f.to.y !== BUILDINGS.mine.y ||
          count(f.cost) < 3 || f.cost > mudCost(m, "mountain")) continue;
      } else if (f.target !== "field" || f.cost !== mudCost(m, "field")) continue;
      const index = indexOfTile(f.to.x, f.to.y);
      if (seen.has(index)) continue;
      seen.add(index);
      m.flights.push({
        from: { x: f.from.x, y: f.from.y }, to: { x: f.to.x, y: f.to.y },
        t: f.t, cost: f.cost, target: f.target, walker: count(f.walker) || undefined,
      });
    }
  }
  if (saved.target === "stock" || saved.target === "mountain") m.target = saved.target;
  m.direction = SIDES.find(side => side === saved.direction) ?? "all";
  m.next = count(saved.next) % SIDES.length;
  m.basket = m.basket.map((_, i) => count(saved.basket?.[i]));
  m.peachReady = saved.peachReady === true;
  if (typeof saved.clock === "number" && Number.isFinite(saved.clock) && saved.clock > 0) m.clock = saved.clock;
  if (Array.isArray(saved.peaches)) {
    for (const pair of saved.peaches) {
      if (!Array.isArray(pair)) continue;
      const [time, amount] = pair;
      if (typeof time === "number" && time >= 0 && time <= m.clock && time > m.clock - 60 && count(amount)) {
        m.peaches.push([time, amount]);
      }
    }
    m.peaches.sort((a, b) => a[0] - b[0]);
    if (peachRate(m) >= PEACH_GOAL) m.peachReady = true;
  }
  return m;
}

export function peachRate(m: Meadow): number {
  return m.peaches.reduce((sum, [, n]) => sum + n, 0);
}

export function advanceMinute(m: Meadow, dt: number): void {
  m.clock += dt;
  while (m.peaches.length && m.peaches[0]![0] <= m.clock - 60 + 1e-9) m.peaches.shift();
}

export function recordPeaches(m: Meadow, amount: number): void {
  if (!amount) return;
  // All farms harvesting on the same simulation step share one sample.
  const last = m.peaches.at(-1);
  if (last && last[0] === m.clock) last[1] += amount;
  else m.peaches.push([m.clock, amount]);
  if (!m.peachReady && peachRate(m) >= PEACH_GOAL) m.peachReady = true;
}

const DEPTHS: Record<MachineKind, number> = {
  tiller: 1, logger: 1, spreader: 2, harvester: 3, dozer: 4, digger: 5, truck: 6, unicorn: 9,
};

export function machineDepth(kind: MachineKind): number {
  return DEPTHS[kind];
}

export function mineCleared(world: World, depth: number): void {
  if (!world.meadow || !count(depth) || depth > world.meadow.depth) return;
  for (const design of DESIGNS) {
    if (machineDepth(design.kind) === depth) world.pieces[design.kind] = design.pieces;
  }
}

export function mudCost(m: Meadow, target: Destination): number {
  return target === "field" ? 2 : m.depth + 2;
}

export function shore(world: World, at: Pos): boolean {
  return inMap(at.x, at.y) && terrainAt(world, at.x, at.y) === "water"
    && !world.planned.has(indexOfTile(at.x, at.y))
    && !world.meadow?.flights.some(f => f.to.x === at.x && f.to.y === at.y)
    && neighbors(at.x, at.y).some(p => machineCanEnter(world, p.x, p.y));
}

// Prioritize the nearest gaps in each quarter. Build the sorted coordinates
// once and test actual shore access against the live island on every splash.
let sectors: Record<Side, Pos[]> | undefined;
function autoShore(world: World, m: Meadow): Pos | null {
  if (!sectors) {
    sectors = { north: [], east: [], south: [], west: [] };
    const radius = (p: Pos) => (p.x - 7.5) ** 2 + (p.y - 7.5) ** 2;
    const tiles = Array.from({ length: COLS * ROWS }, (_, i) => tileAtIndex(i));
    for (const p of tiles.sort((a, b) => radius(a) - radius(b))) {
      const x = p.x - 7.5, y = p.y - 7.5;
      const side = Math.abs(x) > Math.abs(y) ? (x < 0 ? "west" : "east") : (y < 0 ? "north" : "south");
      sectors[side].push(p);
    }
  }
  if (m.direction !== "all") return sectors[m.direction].find(p => shore(world, p)) ?? null;
  for (let i = 0; i < SIDES.length; i++) {
    const index = (m.next + i) % SIDES.length;
    const tile = sectors[SIDES[index]!].find(p => shore(world, p));
    if (tile) {
      m.next = (index + 1) % SIDES.length;
      return tile;
    }
  }
  return null;
}

// Reserve the cost and destination together. Flights keep both reservations
// even if the player changes the target or the delivering friend is recruited
// to a different job before the landing.
function reserveMud(world: World, m: Meadow, target: Destination, at?: Pos): Pos | null {
  const cost = mudCost(m, target);
  if (m.mud < cost) return null;
  let tile: Pos | null;
  if (target === "mountain") {
    if (m.flights.some(f => f.target === "mountain")) return null;
    tile = BUILDINGS.mine;
  } else {
    tile = at ? (shore(world, at) ? at : null) : autoShore(world, m);
    if (!tile) return null;
  }
  m.mud -= cost;
  return { x: tile.x, y: tile.y };
}

function deposit(world: World, m: Meadow, target: Destination, at: Pos): void {
  if (target === "mountain") {
    m.depth++;
    return;
  }
  const { x, y } = at;
  setLand(world, { x, y, height: 0, terrain: "field" });
  plotAt(world, x, y)!.soil = 1;
}

export function splash(world: World, target: Destination, at?: Pos): Pos | null {
  const m = world.meadow;
  if (!m) return null;
  const tile = reserveMud(world, m, target, at);
  if (tile) deposit(world, m, target, tile);
  return tile;
}

function sendMud(world: World, target: Destination, source: Pos, at?: Pos, walker?: number): Pos | null {
  const m = world.meadow;
  if (!m) return null;
  const to = reserveMud(world, m, target, at);
  if (!to) return null;
  m.flights.push({
    from: { x: source.x, y: source.y }, to, walker, target, cost: mudCost(m, target), t: 0,
  });
  return { ...to };
}

// A player's stored mud leaves the shed, even while the crew is stockpiling.
export function launchMud(world: World, target: Destination, at?: Pos): Pos | null {
  return sendMud(world, target, BUILDINGS.shed, at);
}

export function collectMud(world: World, source: Pos, events: WorldEvent[], walker?: number): void {
  const m = world.meadow;
  if (!m) return;
  m.mud++;
  events.push({ kind: "mud", walker, x: source.x, y: source.y });
  if (m.target !== "stock") sendMud(world, m.target, source, undefined, walker);
}

export function stepSplashes(world: World, dt: number, events: WorldEvent[]): void {
  const m = world.meadow;
  if (!m?.flights.length || dt <= 0) return;
  for (let i = m.flights.length - 1; i >= 0; i--) {
    const flight = m.flights[i]!;
    flight.t += dt / FLIGHT_SECONDS;
    if (flight.t < 1 - 1e-9) continue;
    m.flights.splice(i, 1);
    const { target, to, cost, walker } = flight;
    // Terraforming, excavators or new construction plans may beat us here.
    if (cost !== mudCost(m, target) || (target === "field" && !shore(world, to))) {
      m.mud += cost;
      continue;
    }
    deposit(world, m, target, to);
    events.push({ kind: "splash", walker, x: to.x, y: to.y });
  }
}

export function tapMud(world: World, id: number, events: WorldEvent[]): boolean {
  const walker = world.walkers.find(w => w.id === id && w.home === "muddy" && !w.site && !w.hauling);
  if (!world.meadow || !walker || terrainAt(world, Math.round(walker.x), Math.round(walker.y)) !== "mud") return false;
  collectMud(world, walker, events, walker.id);
  return true;
}

export function rollMud(world: World, walker: Walker, dt: number, boost: number, events: WorldEvent[]): void {
  if (walker.hauling) return;
  if (walker.path.length || terrainAt(world, Math.round(walker.x), Math.round(walker.y)) !== "mud") {
    walker.digging = false;
    if (!walker.path.length) {
      walker.path = searchPath(walker, (x, y) => walkerCanEnter(world, x, y), (x, y) => terrainAt(world, x, y) === "mud")?.path ?? [];
    }
    travel(world, walker, 2, dt);
    return;
  }
  walker.digging = true;
  const seconds = !walker.kind || walker.kind === "piglet" ? 1.5 : 2.5;
  const speed = boost * (1 + Math.min(12, walker.level - 1) * 0.25);
  walker.roll = (walker.roll ?? 0) + dt * speed / seconds;
  while (walker.roll >= 1 - 1e-9) {
    walker.roll -= 1;
    collectMud(world, walker, events, walker.id);
  }
}
