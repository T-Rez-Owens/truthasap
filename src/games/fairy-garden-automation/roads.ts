import {
  COLS, ROWS, ROUTES, ROUTE_TILES, NAV_IDS, inMap, isGemLevel, isMudPit, machineAt, plotAt, protectedTile,
  indexOfTile, neighbors, searchPath, spotAt, terrainAt, tileAtIndex, type Pos, type World,
} from "./world";
import { canDrive, entryPath, inLane, invalidateLanes, laneRequired } from "./road-traffic";

// Paving is a removable surface. Reclaimed soil keeps its original type and height.
export const TRACK_SPEED = 3.5;

export function roadAt(world: World, x: number, y: number): boolean {
  return inMap(x, y) && (world.paths.has(indexOfTile(x, y)) || terrainAt(world, x, y) === "road");
}

export function canBuildRoad(world: World, x: number, y: number): boolean {
  const terrain = terrainAt(world, x, y);
  return (terrain === "grass" || terrain === "dirt" || terrain === "mud") && !protectedTile(x, y, world) && !isMudPit(world, x, y) &&
    !world.paths.has(indexOfTile(x, y)) && !spotAt(world, x, y) && !machineAt(world, x, y) &&
    !world.walkers.some((walker) => Math.round(walker.x) === x && Math.round(walker.y) === y);
}

export function canUpgradeRoad(world: World, x: number, y: number, color: number): boolean {
  if (!inMap(x, y) || !isGemLevel(color)) return false;
  const id = indexOfTile(x, y);
  return world.paths.has(id) && !world.tracks.has(id) && color > (world.traffic.colors.get(id) ?? -1);
}

export function buildRoad(world: World, x: number, y: number, color = -1): string | null {
  if (color !== -1 && !isGemLevel(color)) return "Choose a valid gem color.";
  if (roadAt(world, x, y)) {
    if (!canUpgradeRoad(world, x, y, color)) return "There’s already a road here.";
  } else if (!canBuildRoad(world, x, y)) {
    return "Choose open grass or mud away from crops, dig spots and buildings.";
  }
  const id = indexOfTile(x, y);
  world.paths.add(id);
  if (color !== -1) world.traffic.colors.set(id, color);
  invalidateLanes(world);
  return null;
}

export function removeRoad(world: World, x: number, y: number): string | null {
  if (!inMap(x, y) || !world.paths.delete(indexOfTile(x, y))) return "Choose a road tile you placed.";
  world.tracks.delete(indexOfTile(x, y));
  world.traffic.colors.delete(indexOfTile(x, y));
  invalidateLanes(world);
  return null;
}

// Include the first tile, even for a one-tile road. The builder can cross
// either permanent road without replacing or charging for its tiles.
export function roadPath(world: World, from: Pos, to: Pos): Pos[] | null {
  const usable = (x: number, y: number) => roadAt(world, x, y) || canBuildRoad(world, x, y);
  if (!usable(from.x, from.y) || !usable(to.x, to.y)) return null;
  const found = searchPath(from, usable, (x, y) => x === to.x && y === to.y);
  return found ? [{ x: from.x, y: from.y }, ...found.path] : null;
}

export function tileSpeed(world: World, x: number, y: number): number {
  const tx = Math.round(x);
  const ty = Math.round(y);
  if (!inMap(tx, ty)) return 1;
  if (world.tracks.has(indexOfTile(tx, ty))) return TRACK_SPEED;
  if (world.paths.has(indexOfTile(tx, ty))) return 1.5 + 0.25 * Math.max(world.roads.meadows, world.roads.valley);
  if (terrainAt(world, tx, ty) !== "road") return 1;
  let level = 0;
  for (const route of ROUTES) {
    if (ROUTE_TILES[route].some((pos) => pos.x === tx && pos.y === ty)) level = Math.max(level, world.roads[route]);
  }
  return 1.5 + 0.25 * level;
}

export function vehicleSpeed(world: World, x: number, y: number): number {
  const speed = tileSpeed(world, x, y);
  if (speed !== 1 || !world.traffic.colors.size) return speed;
  return inLane(world, Math.round(x), Math.round(y)) ? 1.25 : 1;
}

type Test = (x: number, y: number) => boolean;
type Route = { path: Pos[]; end: Pos };

export function machinePath(world: World, from: Pos, goal: Test, plant = false, manual = false): Route | null {
  // A spreader may enter its own planting site, never another tilled plot
  // that happens to lie along a shorter route.
  const enter = (x: number, y: number) => canDrive(world, x, y, manual,
    plant && plotAt(world, x, y)?.stage === "tilled" && goal(x, y));
  const strict = laneRequired(world, manual);
  // The planting stop itself can be a stranded spreader's first lane
  // tile. The normal re-entry search deliberately avoids all tilled soil.
  if (strict && plant && !manual && !inLane(world, Math.round(from.x), Math.round(from.y))) {
    const stop = neighbors(Math.round(from.x), Math.round(from.y))
      .find(p => canDrive(world, p.x, p.y, false, true) && goal(p.x, p.y));
    if (stop) return { path: [stop], end: stop };
  }
  const approach = strict ? entryPath(world, from, manual) : [];
  if (!approach) return null;
  const start = approach.at(-1) ?? from;
  const route = !world.paths.size || (!manual && world.traffic.mode === "free")
    ? searchPath(start, enter, goal) : fastestPath(world, start, enter, goal);
  if (route && approach.length) route.path = approach.concat(route.path);
  return route;
}

// Prefer the fastest route even if it is longer. Each step covers half of
// each neighboring tile. The shore hint and walking routes still count steps.
function fastestPath(world: World, from: Pos, enter: Test, goal: Test): Route | null {
  const x = Math.round(from.x);
  const y = Math.round(from.y);
  if (!inMap(x, y)) return null;
  const start = indexOfTile(x, y);
  const times = new Float64Array(COLS * ROWS).fill(Infinity);
  const previous = new Int16Array(COLS * ROWS);
  // Cache half-step costs for this search only. Check occupancy, terrain
  // and road levels afresh on the next job, including after terraforming.
  const half = new Float64Array(COLS * ROWS);
  half[start] = 0.5 / vehicleSpeed(world, x, y);
  const frontier = new Uint16Array(COLS * ROWS);
  frontier[0] = start;
  let size = 1;
  times[start] = 0;
  // Dijkstra's algorithm. Each reachable tile enters the frontier once.
  while (size) {
    let nearest = 0;
    for (let i = 1; i < size; i++) {
      if (times[frontier[i]!]! < times[frontier[nearest]!]!) nearest = i;
    }
    const index = frontier[nearest]!;
    // Preserve tie order, which determines who claims nearby jobs.
    frontier.copyWithin(nearest, nearest + 1, size--);
    const end = tileAtIndex(index);
    if (goal(end.x, end.y)) {
      const path: Pos[] = [];
      for (let i = index; i !== start; i = previous[i]!) path.push(tileAtIndex(i));
      return { path: path.reverse(), end };
    }
    const departure = times[index]! + half[index]!;
    for (const next of NAV_IDS[index]!) {
      if (times[next]! <= departure) continue;
      if (!half[next]) {
        const { x: tx, y: ty } = tileAtIndex(next);
        half[next] = enter(tx, ty) ? 0.5 / vehicleSpeed(world, tx, ty) : Infinity;
      }
      const cost = departure + half[next]!;
      if (cost >= times[next]!) continue;
      if (times[next] === Infinity) frontier[size++] = next;
      times[next] = cost;
      previous[next] = index;
    }
  }
  return null;
}
