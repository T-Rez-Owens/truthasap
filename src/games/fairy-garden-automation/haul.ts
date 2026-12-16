import { availableArm, inReach, loadBelt } from "./belts";
import { TRAY_MAX } from "./economy";
import { machinePath } from "./roads";
import { BUILDINGS, MACHINE_KINDS, inMap, machineCanEnter, travel, type Machine, type Pos, type World, type WorldEvent } from "./world";

export interface GemPile extends Pos { gems: number[] }
export const TRUCK_CAPACITY = 12;

export function readStack(raw: unknown, max: number): number[] {
  return Array.isArray(raw) ? raw.filter(n => n === 0 || n === 1).slice(0, max) : [];
}

export function readPiles(world: World, raw: unknown): GemPile[] {
  const piles: GemPile[] = [];
  // A final crop can take the field buffer just past the stop threshold.
  // Retain the whole harvest (at most six gems with Twin gems).
  let room = TRAY_MAX + 5;
  if (Array.isArray(raw)) for (const item of raw) {
    if (!room) break;
    if (!item || !inMap(item.x, item.y) || !machineCanEnter(world, item.x, item.y)) continue;
    const gems = readStack(item.gems, room);
    if (gems.length) piles.push({ x: item.x, y: item.y, gems });
    room -= gems.length;
  }
  return piles;
}

export function looseGems(world: World): number {
  return world.piles.reduce((sum, pile) => sum + pile.gems.length, 0);
}

// Hand harvests go to the tray. Machine harvests wait for collection.
export function stackHarvest(world: World, event: WorldEvent): boolean {
  if (event.kind !== "harvest" || !event.machine || !event.gems?.length ||
      looseGems(world) >= TRAY_MAX) return false;
  const { x, y } = event;
  let pile = world.piles.find(p => p.x === x && p.y === y);
  if (!pile) {
    pile = { x, y, gems: [] };
    world.piles.push(pile);
  }
  pile.gems.push(...event.gems);
  return true;
}

// Moving a gem always removes it from its source first. Manual collection
// also rescues stranded cargo if a driver is reassigned mid-trip.
export function carryByHand(world: World, room: number, tile?: Pos): number[] {
  room = Math.max(0, Math.floor(room));
  const gems: number[] = [];
  for (const m of world.machines) {
    if (!tile && m.kind === "truck") gems.push(...m.gems.splice(0, room - gems.length));
  }
  for (const pile of world.piles) {
    if (!tile || (tile.x === pile.x && tile.y === pile.y)) gems.push(...pile.gems.splice(0, room - gems.length));
  }
  world.piles = world.piles.filter(p => p.gems.length);
  return gems;
}

// Manual Space and the Auto driver use the same transfer rules.
export function transferGems(world: World, truck: Machine, room: number, events: WorldEvent[]): boolean {
  if (truck.kind !== "truck" || truck.path.length || MACHINE_KINDS.some(k => truck.cargo[k])) return false;
  const x = Math.round(truck.x), y = Math.round(truck.y);
  const pit = BUILDINGS.pit;
  if (truck.gems.length) {
    if (Math.abs(x - pit.x) + Math.abs(y - pit.y) === 1) {
      const gems = truck.gems.splice(0, Math.max(0, room));
      if (gems.length) events.push({ kind: "harvest", ...pit, gems });
      return true;
    }
    const arm = world.belts.find(b => b.kind === "gem" && availableArm(b) && inReach(b, truck));
    if (arm) {
      // Split a large truckload over multiple inserter cycles.
      loadBelt(arm, truck, { gems: truck.gems.splice(0, 6) }, events);
      return true;
    }
  }
  const pickup = world.piles.find(p => p.x === x && p.y === y);
  if (pickup && truck.gems.length < TRUCK_CAPACITY) {
    truck.gems.push(...pickup.gems.splice(0, TRUCK_CAPACITY - truck.gems.length));
    if (!pickup.gems.length) world.piles.splice(world.piles.indexOf(pickup), 1);
    events.push({ kind: "pile", x, y });
    return true;
  }
  return false;
}

export function truckStep(world: World, truck: Machine, dt: number, room: number, events: WorldEvent[]): boolean {
  if (!truck.auto || truck.driver <= 0 || truck.job || MACHINE_KINDS.some(k => truck.cargo[k])) return false;
  if (!truck.gems.length && !world.piles.length) return false;
  // Let the next blueprint load go first only after a gem delivery.
  if (!truck.gems.length && !truck.path.length && MACHINE_KINDS.some(k => world.shed[k]) &&
      Math.abs(Math.round(truck.x) - BUILDINGS.pit.x) + Math.abs(Math.round(truck.y) - BUILDINGS.pit.y) === 1) return false;
  if (truck.path.length) {
    travel(world, truck, 2 * (1 + 0.1 * (truck.driver - 1)), dt);
    return true;
  }
  if (transferGems(world, truck, room, events)) return true;
  const x = Math.round(truck.x), y = Math.round(truck.y);
  const pit = BUILDINGS.pit;
  // Fill the bed from adjacent fields before returning across the valley.
  // Limit detours so a far-away pile cannot delay the current delivery.
  const nearby = truck.gems.length < TRUCK_CAPACITY
    ? world.piles.filter(p => !truck.gems.length || Math.abs(p.x - x) + Math.abs(p.y - y) <= 3)
    : [];
  let next = nearby.length ? machinePath(world, truck, (tx, ty) => nearby.some(p => p.x === tx && p.y === ty)) : null;
  if (truck.gems.length && (!next || next.path.length > 4)) {
    const arms = world.belts.filter(b => b.kind === "gem" && availableArm(b));
    next = machinePath(world, truck, (tx, ty) =>
      Math.abs(tx - pit.x) + Math.abs(ty - pit.y) === 1 || arms.some(b => inReach(b, { x: tx, y: ty })));
  }
  if (!next) return false;
  truck.path = next.path;
  truck.idle = 0;
  return true;
}
