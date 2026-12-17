import { onBelt } from "./belts";
import { findCreatureKind } from "./creatures";
import { ORIGINS, buildableZone, growthReserve, station } from "./geography";
import {
  COLS, ROWS, TOWN_SQUARES, inMap, indexOfTile, occupied, protectedTile, searchPath,
  terrainAt, walkerCanEnter, type Pos, type Walker, type World,
} from "./world";

export const HIRE_FOOD = 2;
export const SEATS_PER_BLANKET = 6;
export const SEATS_PER_FIELD = 1;
export const MEAL_INTERVAL = 45;
export const WALK_SECONDS = 3;
export const EAT_SECONDS = 9;

export interface Picnic {
  blankets: Pos[];
  food: number;
  meals: number;
  next: number;
}

const starter = { x: 7, y: 2 };

export function newPicnic(): Picnic {
  return { blankets: [{ ...starter }], food: 12, meals: 0, next: 6 };
}

// The map planner checks each tile. Keep the location index out of the save.
const positions = new WeakMap<Pos[], Set<number>>();
export function blanketAt(world: World, x: number, y: number): boolean {
  const blankets = world.picnic?.blankets;
  if (!blankets || !inMap(x, y)) return false;
  let index = positions.get(blankets);
  if (!index || index.size !== blankets.length) {
    index = new Set(blankets.map(p => indexOfTile(p.x, p.y)));
    positions.set(blankets, index);
  }
  return index.has(indexOfTile(x, y));
}

// Use the permanent ground rules during restoration. A passing walker or an
// already restored copy of this blanket must not invalidate a saved picnic.
function clearGround(world: World, x: number, y: number, surface: "grass" | "dirt" = "dirt"): boolean {
  if (!inMap(x, y) || !buildableZone(world, x, y) || protectedTile(x, y, world, true) ||
      station(x, y) >= 0 || growthReserve(x, y) || terrainAt(world, x, y) !== surface) return false;
  const key = indexOfTile(x, y);
  const here = (p: Pos) => p.x === x && p.y === y;
  return !Object.values(TOWN_SQUARES).some(here) && !ORIGINS.some(here) &&
    !world.sculpt.has(key) && !world.paths.has(key) && !onBelt(world, x, y);
}

export function parsePicnic(raw: unknown, world: World): Picnic {
  const state = newPicnic();
  const saved = raw && typeof raw === "object" ? raw as Partial<Picnic> : {};
  if (typeof saved.food === "number" && Number.isSafeInteger(saved.food)) state.food = Math.max(0, saved.food);
  if (typeof saved.meals === "number" && Number.isSafeInteger(saved.meals)) state.meals = Math.max(0, saved.meals);
  if (typeof saved.next === "number" && saved.next > 0 && saved.next <= MEAL_INTERVAL) state.next = saved.next;
  const seen = new Set<number>();
  state.blankets = [];
  if (Array.isArray(saved.blankets)) {
    for (const p of saved.blankets.slice(0, COLS * ROWS)) {
      if (!p || !clearGround(world, p.x, p.y)) continue;
      const key = indexOfTile(p.x, p.y);
      if (seen.has(key)) continue;
      seen.add(key);
      state.blankets.push({ x: p.x, y: p.y });
    }
  }
  // Older gardens may already have built over the starter spot. Find a
  // nearby clearing without evicting a crop, belt or road.
  if (!state.blankets.length) {
    const clearing = searchPath(starter, () => true,
      (x, y) => clearGround(world, x, y) && !reserved(world, x, y));
    if (clearing) state.blankets.push(clearing.end);
  }
  return state;
}

function reserved(world: World, x: number, y: number) {
  return world.planned.has(indexOfTile(x, y)) || world.paving.plan.some(q => q.x === x && q.y === y);
}

// Only suggest clipping a tile if the cleared dirt will be usable immediately.
export function canClearPicnic(world: World, x: number, y: number): boolean {
  return clearGround(world, x, y, "grass") && !reserved(world, x, y) && !occupied(world, x, y);
}

function blanketProblem(world: World, x: number, y: number): string | null {
  if (blanketAt(world, x, y)) return "A picnic blanket is already here.";
  if (terrainAt(world, x, y) === "grass") return "Clip the grass first, then lay the blanket on the dirt.";
  if (!clearGround(world, x, y)) return "Choose open dirt away from roads, belts and buildings.";
  if (reserved(world, x, y)) return "Erase the blueprint here first.";
  if (occupied(world, x, y)) return "Wait for this spot to clear.";
  return null;
}

export function canPlaceBlanket(world: World, x: number, y: number): boolean {
  return !blanketProblem(world, x, y);
}

export function placeBlanket(world: World, { x, y }: Pos): string | null {
  const issue = blanketProblem(world, x, y);
  if (issue) return issue;
  world.picnic.blankets.push({ x, y });
  return null;
}

export function picnicCapacity(world: World): number {
  // Harvesting resets a plot to wild but the field still feeds the town.
  return Math.min(SEATS_PER_BLANKET * world.picnic.blankets.length, SEATS_PER_FIELD * world.plots.size);
}

interface Guest {
  id: number;
  kind: string;
  spy?: boolean;
}
interface Visitor extends Guest {
  path: Pos[];
}
interface Party {
  mat: Pos;
  visitors: Visitor[];
}

// A social walk is an animation for the resident's real ID. Never overwrite
// the worker's route, cooldown or job. When duty calls, release the portrait
// immediately. Only the pantry, schedule and rotation survive a reload.
const parties = new WeakMap<Picnic, Party>();

export function picnicParty(world: World): Party | undefined {
  return parties.get(world.picnic);
}

export function picnicGuests(world: World): readonly Guest[] {
  return picnicParty(world)?.visitors ?? [];
}

export function picnicGuest(world: World, id: number): boolean {
  return picnicParty(world)?.visitors.some(guest => guest.id === id) ?? false;
}

function available(world: World, guest: Guest): Walker | undefined {
  const w = world.walkers.find(w => w.id === guest.id);
  if (!w || w.kind !== guest.kind || w.id === world.rockCarrier || w.aboard || w.site ||
      w.project !== undefined || w.spot !== null || w.hauling || w.digging) return;
  if (w.path.length && (w.home === "emerald" || w.home === "muddy")) return;
  return w;
}

function itinerary(world: World, from: Pos, to: Pos): Pos[] | undefined {
  const x = Math.round(to.x), y = Math.round(to.y);
  const result = searchPath(from, (x, y) => walkerCanEnter(world, x, y), (a, b) => a === x && b === y);
  return result ? [{ x: from.x, y: from.y }, ...result.path] : undefined;
}

function invite(world: World, guests: readonly Guest[]): Party | undefined {
  const { blankets, meals } = world.picnic;
  let mat = blankets[meals % blankets.length];
  if (!mat) return;
  const visitors: Visitor[] = [];
  for (let i = 0; i < guests.length && visitors.length < 2; i++) {
    const guest = guests[(meals + i) % guests.length]!;
    if (visitors.some(v => v.id === guest.id) || findCreatureKind(guest.kind).id !== guest.kind) continue;
    const walker = available(world, guest);
    if (!walker) continue;
    let path = itinerary(world, walker, mat);
    // A cut-off blanket must not stop meals at other tables.
    if (!path && !visitors.length && blankets.length > 1) {
      const near = searchPath(walker, (x, y) => walkerCanEnter(world, x, y), (x, y) => blanketAt(world, x, y));
      if (near) {
        mat = blankets.find(p => p.x === near.end.x && p.y === near.end.y)!;
        path = [{ x: walker.x, y: walker.y }, ...near.path];
      }
    }
    if (path) visitors.push({ ...guest, path });
  }
  if (visitors.length) return { mat, visitors };
}

export function stepPicnic(world: World, guests: readonly Guest[], dt: number): void {
  if (!(dt > 0) || !Number.isFinite(dt)) return;
  const p = world.picnic;
  let group = parties.get(p);
  if (group) {
    group.visitors = group.visitors.filter(v => guests.some(g => g.id === v.id && g.kind === v.kind) && available(world, v));
    if (!group.visitors.length || !blanketAt(world, group.mat.x, group.mat.y)) group = undefined;
  }
  const before = p.next;
  let served = false;
  let left = Math.min(dt, 7200);
  // The first meal is early so a new gardener can see the residents eating.
  // A busy or empty table cannot charge food or earn a turn in the rotation.
  while (left + 1e-9 >= p.next) {
    if (p.next > WALK_SECONDS) group = undefined;
    left = Math.max(0, left - p.next);
    group = p.food > 0 ? group ?? invite(world, guests) : undefined;
    if (group) {
      p.food--;
      p.meals++;
      served = true;
    }
    p.next = MEAL_INTERVAL;
    if (left + 1e-9 >= p.next) group = undefined;
  }
  p.next -= left;
  const since = MEAL_INTERVAL - p.next;
  if (since >= EAT_SECONDS + WALK_SECONDS) {
    if (p.next > WALK_SECONDS || !p.food) group = undefined;
    else if (before > WALK_SECONDS || served) group = invite(world, guests);
  } else if (group && since >= EAT_SECONDS && (before > MEAL_INTERVAL - EAT_SECONDS || served)) {
    for (const guest of group.visitors) {
      const walker = available(world, guest);
      guest.path = (walker && itinerary(world, group.mat, walker)) ?? [...guest.path].reverse();
    }
  }
  if (group) parties.set(p, group);
  else parties.delete(p);
}
