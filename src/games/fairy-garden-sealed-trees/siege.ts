import type { SaveData } from "./save";
import type { World } from "./world";
import { TOP_GEM } from "./palette";

export const MAX_HEAT = 10;

// v2 worlds before the Heat ladder only recorded the first clear.
export function readHeat(value: unknown, won: boolean): number {
  const rank = typeof value === "number" && Number.isSafeInteger(value) ? value : 0;
  return Math.max(won ? 1 : 0, Math.min(MAX_HEAT, rank));
}

// A first delivery opens a tougher invasion. Players can also climb the
// whole ladder by defending the garden alone, or replay a lower Heat.
export function openHeat(save: SaveData): number {
  const ports = save.atlas.routes.filter(route => route.trips > 0).length;
  return Math.min(MAX_HEAT, 1 + Math.max(ports, save.siegeHeat));
}

export function siegeKit(world: World) {
  const colors = new Set<number>();
  for (const plot of world.plots.values()) {
    if (plot.soil && plot.soil > 0 && plot.soil <= TOP_GEM) colors.add(plot.soil);
  }
  return {
    colors: colors.size,
    sunroot: world.upgrades.sunroot,
    startingDew: world.upgrades.seeders ? 11 : 9,
    rainDelay: world.upgrades.soil ? 8 : 10,
  };
}
export type SiegeKit = ReturnType<typeof siegeKit>;

export function siegePrize(heat: number) {
  return { wood: 2 * heat, plans: 1 + Math.floor(heat / 2) };
}

export function claimSiege(save: SaveData, world: World, battle: { phase: string; heat: number; claimed: boolean }) {
  if (battle.phase !== "won" || battle.claimed || !Number.isInteger(battle.heat) ||
      battle.heat < 1 || battle.heat > openHeat(save)) return false;
  battle.claimed = true;
  const prize = siegePrize(battle.heat);
  world.wood += prize.wood;
  world.plans += prize.plans;
  save.siegeHeat = Math.max(save.siegeHeat, battle.heat);
  save.defenseWon = true;
  return true;
}
