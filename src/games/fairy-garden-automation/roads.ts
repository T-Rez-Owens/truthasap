import {
  COLS, ROWS, ROUTES, ROUTE_TILES, inMap, machineAt, machineCanEnter, neighbors, protectedTile,
  searchPath, spotAt, terrainAt, type Pos, type World,
} from "./world";

// Paving is a removable surface. Reclaimed soil keeps its original type and height.
export function roadAt(world: World, x: number, y: number): boolean {
  return inMap(x, y) && (world.paths.has(y * COLS + x) || terrainAt(world, x, y) === "road");
}

export function canBuildRoad(world: World, x: number, y: number): boolean {
  const terrain = terrainAt(world, x, y);
  return (terrain === "grass" || terrain === "mud") && !protectedTile(x, y) &&
    !world.paths.has(y * COLS + x) && !spotAt(world, x, y) && !machineAt(world, x, y) &&
    !world.walkers.some((walker) => Math.round(walker.x) === x && Math.round(walker.y) === y);
}

export function buildRoad(world: World, x: number, y: number): string | null {
  if (roadAt(world, x, y)) return "There’s already a road here.";
  if (!canBuildRoad(world, x, y)) return "Choose open grass or mud away from crops, dig spots and buildings.";
  world.paths.add(y * COLS + x);
  return null;
}

export function removeRoad(world: World, x: number, y: number): string | null {
  if (!inMap(x, y) || !world.paths.delete(y * COLS + x)) return "Choose a road tile you placed.";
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
  if (world.paths.has(ty * COLS + tx)) return 1.5 + 0.25 * Math.max(world.roads.meadows, world.roads.valley);
  if (terrainAt(world, tx, ty) !== "road") return 1;
  let level = 0;
  for (const route of ROUTES) {
    if (ROUTE_TILES[route].some((pos) => pos.x === tx && pos.y === ty)) level = Math.max(level, world.roads[route]);
  }
  return 1.5 + 0.25 * level;
}

// Once the player has laid a road, take the fastest route to a valid job,
// even if that means traveling more squares. A step covers half of each
// neighboring tile. Other searches (including the shore hint) count steps.
export function machinePath(world: World, from: Pos, goal: (x: number, y: number) => boolean): { path: Pos[]; end: Pos } | null {
  const enter = (x: number, y: number) => machineCanEnter(world, x, y);
  if (!world.paths.size) return searchPath(from, enter, goal);
  const x = Math.round(from.x);
  const y = Math.round(from.y);
  if (!inMap(x, y)) return null;
  const start = y * COLS + x;
  const times = new Float64Array(COLS * ROWS).fill(Infinity);
  const previous = new Int16Array(COLS * ROWS);
  const frontier = [start];
  times[start] = 0;
  // Dijkstra's algorithm. Each reachable tile enters the frontier once.
  while (frontier.length) {
    let nearest = 0;
    for (let i = 1; i < frontier.length; i++) {
      if (times[frontier[i]!]! < times[frontier[nearest]!]!) nearest = i;
    }
    const index = frontier.splice(nearest, 1)[0]!;
    const end = { x: index % COLS, y: Math.floor(index / COLS) };
    if (goal(end.x, end.y)) {
      const path: Pos[] = [];
      for (let i = index; i !== start; i = previous[i]!) path.push({ x: i % COLS, y: Math.floor(i / COLS) });
      return { path: path.reverse(), end };
    }
    const departure = times[index]! + 0.5 / tileSpeed(world, end.x, end.y);
    for (const tile of neighbors(end.x, end.y)) {
      const next = tile.y * COLS + tile.x;
      if (times[next]! <= departure || !enter(tile.x, tile.y)) continue;
      const cost = departure + 0.5 / tileSpeed(world, tile.x, tile.y);
      if (cost >= times[next]!) continue;
      if (times[next] === Infinity) frontier.push(next);
      times[next] = cost;
      previous[next] = index;
    }
  }
  return null;
}
