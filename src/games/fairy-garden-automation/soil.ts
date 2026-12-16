import type { SaveData } from "./save";
import { PORTS } from "./atlas";
import { isGemLevel, plotAt, type Pos, type World } from "./world";

export const BLUE_STARTER = 3;

export function soilSource(save: SaveData, level: number) {
  return PORTS[save.atlas.routes.findIndex(r => r.specialty === level)]!;
}

// A gem supplies both usable fill and a dose of pigment. Ground totals
// count the supply once. Soil painting spends only the pigment.
export function soilUnlocked(save: SaveData, level: number): boolean {
  // Rockets from older worlds still unlock Lilac and Rainbow without a
  // second initial visit to Violet Bay or Prism Peak.
  return isGemLevel(level) && (level < 2 || save.atlas.routes.some(r => r.specialty === level && r.trips > 0));
}

export function soilCount(save: SaveData, level: number): number {
  if (!soilUnlocked(save, level)) return 0;
  // Pine's one-time starter pack is independent of the cargo hold. This
  // survives a blocked tray without pretending that any gems were ground.
  const starter = level === 4 && save.atlas.routes[0]!.specialty === level ? BLUE_STARTER : 0;
  return Math.max(0, starter + save.circuits.rules[level]!.ground - save.soilSpent[level]!);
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
