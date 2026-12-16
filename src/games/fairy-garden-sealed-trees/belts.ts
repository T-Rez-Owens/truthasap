import { GRASS, MAX_CROP, unload } from "./cargo";
import {
  BALLOON_POSTS, BUILDINGS, COLS, LOG_LOAD, MACHINE_KINDS, ROWS,
  deliverPieces, emptyKinds, findDesign, inMap, isGemLevel, machineCanEnter, searchPath,
  type MachineKind, type Pos, type World, type WorldEvent,
} from "./world";
import { BASE_BELT_SPEED } from "./upgrades";

export const BELT_REACH = 2;
export const BELT_INTERVAL = 1.25;
export const BELT_SPEED = BASE_BELT_SPEED; // tiles per second before upgrades

export type BeltKind = "gem" | "freight";
export interface BeltLoad {
  from: Pos;
  t: number; // 0 at the arm, 1 at the destination
  gems?: number[];
  wood?: number;
  pieces?: Partial<Record<MachineKind, number>>;
}
export interface Belt extends Pos {
  kind: BeltKind;
  path: Pos[]; // Including the inserter and destination building
  loads: BeltLoad[];
  cooldown: number;
  draining: boolean;
  build?: number;
}

export function beltReady(belt: Belt): boolean {
  return !belt.draining && (belt.build ?? 1) >= 1;
}

export function availableArm(belt: Belt): boolean {
  return beltReady(belt) && belt.cooldown <= 0 && belt.loads[0]?.t !== 1;
}

export function inReach(belt: Pos, tile: Pos): boolean {
  return Math.abs(belt.x - Math.round(tile.x)) + Math.abs(belt.y - Math.round(tile.y)) <= BELT_REACH;
}

export function onBelt(world: World, x: number, y: number): boolean {
  return world.belts.some(line => line.path.some(p => p.x === x && p.y === y));
}

function validSite(world: World, x: number, y: number): boolean {
  return machineCanEnter(world, x, y) && !Object.values(BALLOON_POSTS).some(p => p.x === x && p.y === y);
}

function destination(kind: BeltKind): Pos {
  return kind === "gem" ? BUILDINGS.pit : BUILDINGS.workshop;
}

// Belts may share a corridor and cross roads. They never displace a plot,
// occupy a driver slot, or monopolize a machine's route.
export function beltPath(world: World, kind: BeltKind, x: number, y: number): Pos[] | null {
  if (!validSite(world, x, y) || world.belts.some(line => line.x === x && line.y === y)) return null;
  const target = destination(kind);
  const route = searchPath({ x, y }, (tx, ty) => machineCanEnter(world, tx, ty),
    (tx, ty) => Math.abs(tx - target.x) + Math.abs(ty - target.y) === 1);
  return route ? [{ x, y }, ...route.path, { ...target }] : null;
}

export function placeBelt(world: World, kind: BeltKind, x: number, y: number): string | null {
  const path = beltPath(world, kind, x, y);
  if (!path) return "Pick an open tile with a clear route to the " + (kind === "gem" ? "gem pit." : "workshop.");
  world.belts.push({ x, y, kind, path, build: 0, loads: [], cooldown: 0, draining: false });
  return null;
}

export function removeBelt(world: World, x: number, y: number): string | null {
  const line = world.belts.find(b => b.x === x && b.y === y);
  if (!line) return "Click the inserter at the start of the belt.";
  if ((line.build ?? 1) < 1) return "Wait for the dwarves to finish wiring this belt.";
  if (line.draining) return "This belt will disappear when the last load arrives.";
  if (line.loads.length) line.draining = true;
  else world.belts.splice(world.belts.indexOf(line), 1);
  return null;
}

export function loadBelt(belt: Belt, tile: Pos, cargo: Pick<BeltLoad, "wood" | "pieces" | "gems">, events: WorldEvent[]): void {
  const from = { x: Math.round(tile.x), y: Math.round(tile.y) };
  belt.loads.push({ t: 0, from, ...cargo });
  belt.cooldown = BELT_INTERVAL;
  events.push({ kind: "pickup", ...from });
}

function hasPieces(cargo: Record<MachineKind, number>): boolean {
  return MACHINE_KINDS.some(kind => cargo[kind] > 0);
}

// Take ownership, without copying the load or crediting it at both ends.
// A manually driven vehicle keeps its steering and unrelated work orders.
export function collectFreight(world: World, events: WorldEvent[]): void {
  for (const belt of world.belts) {
    if (belt.kind !== "freight" || !availableArm(belt)) continue;
    const machine = world.machines.find(m => inReach(belt, m) && (m.logs > 0 || hasPieces(m.cargo)));
    if (machine) {
      if (machine.logs > 0) {
        loadBelt(belt, machine, { wood: machine.logs }, events);
        machine.logs = 0;
      } else {
        loadBelt(belt, machine, { pieces: machine.cargo }, events);
        machine.cargo = emptyKinds();
      }
      if (machine.job?.kind === "deliver" || machine.job?.kind === "unload") {
        machine.path = [];
        machine.job = null;
        machine.x = Math.round(machine.x);
        machine.y = Math.round(machine.y);
      }
    } else if (inReach(belt, BUILDINGS.shed) && hasPieces(world.shed)) {
      loadBelt(belt, BUILDINGS.shed, { pieces: world.shed }, events);
      world.shed = emptyKinds();
    }
  }
}

// Deliver in order. If the tray has one space left, deliver one gem and
// keep the rest aboard. The remaining queue stops behind the blocked load.
export function advanceBelts(world: World, dt: number, room: number, events: WorldEvent[]): number {
  // Both the arm's work clock and cargo travel use the same drive.
  const elapsed = dt * (1 + world.upgrades.belts);
  for (let i = world.belts.length - 1; i >= 0; i--) {
    const belt = world.belts[i]!;
    if ((belt.build ?? 1) < 1) continue;
    belt.cooldown = Math.max(0, belt.cooldown - elapsed);
    const length = belt.path.length - 1;
    let limit = 1;
    for (const load of belt.loads) {
      load.t = Math.min(limit, load.t + elapsed * BELT_SPEED / length);
      if (load.t >= 1 && load.gems) {
        const cargo = unload(world, load.gems, room);
        if (cargo.food || cargo.gems.length) events.push({ kind: "harvest", ...BUILDINGS.pit, ...cargo });
        room -= cargo.gems.length;
        if (load.gems.length) limit = 1 - 1 / length;
      } else if (load.t >= 1 && load.wood) {
        world.wood += load.wood;
        events.push({ kind: "deliver", ...BUILDINGS.workshop, wood: load.wood });
      } else if (load.t >= 1 && load.pieces) {
        deliverPieces(world, load.pieces, events);
      } else if (limit < 1) limit = Math.max(0, limit - 1 / length);
    }
    while (belt.loads[0]?.t === 1 && !belt.loads[0].gems?.length) belt.loads.shift();
    if (belt.draining && !belt.loads.length) world.belts.splice(i, 1);
  }
  return room;
}

export function copyBelts(belts: Belt[]): Belt[] {
  return structuredClone(belts);
}

function isRecord(raw: unknown): raw is Record<string, unknown> {
  return !!raw && typeof raw === "object";
}
function position(raw: unknown): Pos | null {
  return isRecord(raw) && typeof raw.x === "number" && typeof raw.y === "number" && inMap(raw.x, raw.y)
    ? { x: raw.x, y: raw.y } : null;
}

function progress(value: unknown, max = 1): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
}

function parseLoad(raw: unknown, belt: Belt): BeltLoad | null {
  if (!isRecord(raw)) return null;
  const from = position(raw.from);
  if (!from || !inReach(belt, from)) return null;
  const t = progress(raw.t);
  if (belt.kind === "gem") {
    if (!Array.isArray(raw.gems)) return null;
    const gems = raw.gems.filter(n => n === GRASS || isGemLevel(n)).slice(0, MAX_CROP);
    return gems.length ? { t, from, gems } : null;
  }
  const wood = Math.floor(progress(raw.wood, LOG_LOAD));
  if (wood) return { t, from, wood };
  if (!isRecord(raw.pieces)) return null;
  const pieces = emptyKinds();
  for (const kind of MACHINE_KINDS) {
    pieces[kind] = Math.floor(progress(raw.pieces[kind], findDesign(kind).pieces));
  }
  return hasPieces(pieces) ? { t, from, pieces } : null;
}

// Rebuild paths from validated endpoints, ignoring arbitrary saved geometry.
export function parseBelts(world: World, raw: unknown): Belt[] {
  if (!Array.isArray(raw)) return [];
  const island = { ...world, belts: [] as Belt[] };
  for (const item of raw.slice(0, COLS * ROWS)) {
    if (!isRecord(item) || (item.kind !== "gem" && item.kind !== "freight")) continue;
    const tile = position(item);
    if (!tile || placeBelt(island, item.kind, tile.x, tile.y)) continue;
    const belt = island.belts.at(-1)!;
    if (item.build !== undefined) belt.build = progress(item.build);
    if (!beltReady(belt)) continue;
    belt.cooldown = progress(item.cooldown, BELT_INTERVAL);
    if (Array.isArray(item.loads)) {
      for (const rawLoad of item.loads.slice(0, COLS * ROWS)) {
        const load = parseLoad(rawLoad, belt);
        if (load) belt.loads.push(load);
      }
    }
    belt.draining = item.draining === true && belt.loads.length > 0;
  }
  return island.belts;
}
