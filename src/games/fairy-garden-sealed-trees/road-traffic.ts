import {
  COLS, ROWS, ROUTES, ROUTE_TILES, inMap, indexOfTile, isGemLevel, machineCanEnter,
  plotAt, searchPath, terrainAt, tileAtIndex, type Pos, type World,
} from "./world";

export interface Traffic {
  mode: "free" | "prefer" | "strict";
  protect: boolean;
  manual: boolean;
  color: number;
  colors: Map<number, number>;
}

export function freshTraffic(): Traffic {
  return { mode: "prefer", protect: true, manual: false, color: -1, colors: new Map() };
}

export function roadReach(color: number): number {
  return isGemLevel(color) ? color + 1 : 0;
}

type Entry = { path: Pos[] | null; boundary: Pos[] };
interface Coverage {
  paths: Set<number>;
  colors: Map<number, number>;
  paved: number;
  painted: number;
  mask: Uint8Array;
  entries: Map<number, Entry>;
}

const lanes = new WeakMap<World, Coverage>();

export function invalidateLanes(world: World): void {
  lanes.delete(world);
}

// Reach is geometric, independent of current terrain or crops. Drive checks
// below still enforce land, obstacles and protection on every single step.
function coverage(world: World): Coverage {
  const cached = lanes.get(world);
  const { paths, traffic: { colors } } = world;
  if (cached && cached.paths === paths && cached.paved === paths.size &&
      cached.colors === colors && cached.painted === colors.size) return cached;
  const mask = new Uint8Array(COLS * ROWS);
  for (const route of ROUTES) {
    for (const { x, y } of ROUTE_TILES[route]) {
      if (terrainAt(world, x, y) === "road") mask[indexOfTile(x, y)] = 1;
    }
  }
  for (const id of paths) {
    const { x, y } = tileAtIndex(id);
    const reach = roadReach(colors.get(id) ?? -1);
    for (let dy = -reach; dy <= reach; dy++) {
      const width = reach - Math.abs(dy);
      for (let dx = -width; dx <= width; dx++) {
        if (inMap(x + dx, y + dy)) mask[indexOfTile(x + dx, y + dy)] = 1;
      }
    }
  }
  const result = { mask, paths, colors, paved: paths.size, painted: colors.size, entries: new Map<number, Entry>() };
  lanes.set(world, result);
  return result;
}

export function inLane(world: World, x: number, y: number): boolean {
  return inMap(x, y) && !!coverage(world).mask[indexOfTile(x, y)];
}

export function laneRequired(world: World, manual: boolean): boolean {
  return manual ? world.traffic.manual : world.traffic.mode === "strict";
}

function open(world: World, x: number, y: number, manual: boolean, plant: boolean): boolean {
  return machineCanEnter(world, x, y) &&
    (manual || plant || !world.traffic.protect || plotAt(world, x, y)?.stage !== "tilled");
}

export function canDrive(world: World, x: number, y: number, manual: boolean, plant = false): boolean {
  return open(world, x, y, manual, plant) && (!laneRequired(world, manual) || inLane(world, x, y));
}

// Switching on strict mode or removing a road can strand a vehicle. Give
// it a path back to the nearest legal lane, never a shortcut between lanes.
export function entryPath(world: World, from: Pos, manual = false): Pos[] | null {
  const x = Math.round(from.x), y = Math.round(from.y);
  if (!inMap(x, y)) return null;
  if (inLane(world, x, y)) return [];
  const { mask, entries } = coverage(world);
  const key = indexOfTile(x, y) + (!manual && world.traffic.protect ? COLS * ROWS : 0);
  const previous = entries.get(key);
  const valid = (p: Pos) => open(world, p.x, p.y, manual, false);
  if (previous?.path?.every(valid)) return previous.path.slice();
  // A failed search stays failed until a boundary tile opens or a road
  // changes. A stranded truck need not search its island on every frame.
  if (previous?.path === null && !previous.boundary.some(valid)) return null;
  const boundary: Pos[] = [];
  const found = searchPath({ x, y }, (tx, ty) => {
    if (open(world, tx, ty, manual, false)) return true;
    boundary.push({ x: tx, y: ty });
    return false;
  }, (tx, ty) => !!mask[indexOfTile(tx, ty)]);
  entries.set(key, { path: found?.path ?? null, boundary: found ? [] : boundary });
  return found?.path.slice() ?? null;
}

export function canStep(world: World, from: Pos, to: Pos, manual: boolean, plant = false): boolean {
  const x = Math.round(from.x), y = Math.round(from.y);
  const distance = Math.abs(x - to.x) + Math.abs(y - to.y);
  if (!inMap(x, y) || distance > 1 || !open(world, to.x, to.y, manual, plant)) return false;
  if (!laneRequired(world, manual) || inLane(world, to.x, to.y)) return true;
  if (inLane(world, x, y)) return false;
  if (!distance) return true; // Finish a step already rounded to this cell.
  const next = entryPath(world, from, manual)?.[0];
  return next?.x === to.x && next.y === to.y;
}
