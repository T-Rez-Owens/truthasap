import type { SaveData } from "./save";
import { isGemLevel, plotAt, type Pos, type World } from "./world";

// A gem supplies both usable fill and a dose of pigment. Ground totals
// count the supply once. Soil painting spends only the pigment.
export function soilUnlocked(save: SaveData, level: number): boolean {
  return isGemLevel(level) && (level < 2 || (save.atlas.routes[level - 2]?.trips ?? 0) > 0);
}

export function soilCount(save: SaveData, level: number): number {
  return soilUnlocked(save, level)
    ? Math.max(0, save.circuits.rules[level]!.ground - save.soilSpent[level]!) : 0;
}

export function spreadSoil(save: SaveData, world: World, tiles: readonly Pos[], level: number): number {
  const supply = soilCount(save, level);
  let spent = 0;
  for (const p of tiles) {
    if (spent === supply) break;
    const plot = plotAt(world, p.x, p.y);
    if (plot && plot.soil !== level) {
      plot.soil = level;
      spent++;
    }
  }
  if (spent) save.soilSpent[level]! += spent;
  return spent;
}
