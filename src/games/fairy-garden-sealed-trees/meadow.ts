// The mineral cycle starts underground. One dirt from a mining trip becomes
// one usable mud when a friend rolls in the pit or a digger works its surface.
import { mudFriend } from "./creatures";
import { GEM_LADDER } from "./palette";
import { atPit, pitSize, readEarthworks, type Earthworks } from "./earthworks";
import {
  inMap, indexOfTile, machineCanEnter, neighbors, searchPath, terrainAt, travel, walkerCanEnter,
  type MachineKind, type Pos, type Walker, type World, type WorldEvent,
} from "./world";
import { buildableZone, growthReserve } from "./geography";

export {
  atPit, growthError, launchMud, metalBoost, mudCost, pitSize, restoreMudHaul, stepSplashes, summitLift,
  type MudFlight,
} from "./earthworks";

// Low enough that a player who clips grass by hand gets Blue soil in the
// first few minutes, and high enough that idle friends alone fall short.
export const PEACH_GOAL = 50;

export interface Meadow extends Earthworks {
  blue: boolean;
  dirt: number;
  basket: number[];
  peachReady: boolean;
  clock: number;
  peaches: [number, number][]; // [simulation time, harvested count]
}

export function freshMeadow(): Meadow {
  return {
    flights: [], pit: [], blue: false, depth: 1, dirt: 0, mud: 0,
    basket: GEM_LADDER.map(() => 0), peachReady: false, clock: 0, peaches: [],
  };
}

function count(n: unknown): number {
  return typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : 0;
}

export function readMeadow(raw: unknown, world?: World): Meadow | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const saved = raw as Partial<Meadow>;
  const m = freshMeadow();
  m.blue = saved.blue === true;
  m.depth = count(saved.depth) || 1;
  m.dirt = count(saved.dirt);
  m.mud = count(saved.mud);
  readEarthworks(m, saved, world);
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
  tiller: 1, logger: 1, spreader: 1, harvester: 2, dozer: 3, digger: 4, truck: 5, unicorn: 7,
};

export function machineDepth(kind: MachineKind): number {
  return DEPTHS[kind];
}

export function shore(world: World, at: Pos): boolean {
  const { x, y } = at;
  return inMap(x, y) && buildableZone(world, x, y) && !growthReserve(x, y) && terrainAt(world, x, y) === "water"
    && !world.planned.has(indexOfTile(x, y))
    && neighbors(x, y).some(p => machineCanEnter(world, p.x, p.y));
}

export function collectMud(world: World, source: Pos, events: WorldEvent[], walker?: number): boolean {
  const m = world.meadow;
  if (!m?.dirt || !atPit(world, source.x, source.y)) return false;
  m.dirt--;
  m.mud++;
  events.push({ kind: "mud", walker, x: source.x, y: source.y });
  return true;
}

export function tapMud(world: World, id: number, events: WorldEvent[]): boolean {
  const walker = world.walkers.find(w => w.id === id && w.home === "muddy" && mudFriend(w.kind)
    && !w.site && !w.hauling && !w.path.length);
  return !!walker && collectMud(world, walker, events, walker.id);
}

// Extra space speeds up rolling but never multiplies the dirt in a load.
export const rollBoost = (m: Meadow) => 1 + 0.25 * (pitSize(m) - 1);

export function rollMud(world: World, walker: Walker, dt: number, boost: number, events: WorldEvent[]): void {
  const m = world.meadow;
  if (!m || walker.hauling || walker.home !== "muddy" || !mudFriend(walker.kind)) return;
  if (walker.path.length || !atPit(world, walker.x, walker.y)) {
    walker.digging = false;
    if (!walker.path.length) {
      const back = searchPath(walker, (x, y) => walkerCanEnter(world, x, y), (x, y) => atPit(world, x, y));
      if (back) walker.path = back.path.length ? back.path : [back.end];
    }
    travel(world, walker, 2, dt);
    return;
  }
  // Leave one scoop for the next meal. Pause mining to give all dirt to the pit.
  const reserve = Number(world.provision.enabled && world.picnic.food > 0 && world.walkers.some(w => w.home === "mountain"));
  walker.digging = m.dirt > reserve;
  if (!walker.digging) {
    walker.roll = 0;
    return;
  }
  const seconds = walker.kind === "piglet" ? 1.5 : 2.5;
  const speed = boost * rollBoost(m) * (1 + Math.min(12, walker.level - 1) * 0.25);
  walker.roll = (walker.roll ?? 0) + dt * speed / seconds;
  while (m.dirt > reserve && walker.roll >= 1 - 1e-9) {
    walker.roll -= 1;
    collectMud(world, walker, events, walker.id);
  }
  if (m.dirt <= reserve) {
    walker.digging = false;
    walker.roll = 0;
  }
}
