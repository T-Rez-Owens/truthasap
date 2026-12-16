import type { FillKind } from "./circuits";
import { paintExpansion, type Expansion } from "./expansion";
import { canPlanRoad, paintPaving } from "./paving";
import { COLS, ROWS, inMap, indexOfTile, terrainAt, tileAtIndex, type Pos, type World } from "./world";

export type Brush = FillKind | "road" | null;
const key = (p: Pos) => indexOfTile(p.x, p.y);

// One surface per cell. A road over water also needs a grass foundation,
// delivered and paid for separately before a dwarf can lay its pavement.
export function planArea(state: Expansion, world: World, points: Pos[], brush: Brush): void {
  if (world.meadow && !world.meadow.blue && brush && brush !== "field") return;
  const color = world.traffic.color;
  if (brush === "road") {
    const route = points.filter(p => canPlanRoad(world, p, color));
    if (!route.length) return;
    paintExpansion(state, world, route, null);
    const water = route.filter(p => terrainAt(world, p.x, p.y) === "water");
    if (water.length) paintExpansion(state, world, water, "grass");
    paintPaving(world, route.filter(p => terrainAt(world, p.x, p.y) !== "water" || world.planned.has(key(p))), color);
    return;
  }
  const area = points.filter(p => inMap(p.x, p.y));
  paintPaving(world, area, null);
  paintExpansion(state, world, area, brush);
}

// Preserve deliberate designs when filling all remaining space, even if
// there is no money or workforce yet.
export function planIsland(state: Expansion, world: World, kind: FillKind): void {
  if (world.meadow && !world.meadow.blue && kind !== "field") return;
  const taken = new Set([...state.plan, ...world.paving.plan].map(key));
  const cells: Pos[] = [];
  for (let i = 0; i < COLS * ROWS; i++) if (!taken.has(i)) cells.push(tileAtIndex(i));
  paintExpansion(state, world, cells, kind);
}
