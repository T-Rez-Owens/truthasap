// The garden's busy work, so nobody has to collect gems by hand.
// Emerald Valley friends grow gems. Muddy Meadows friends cart water to the
// valley, which makes gems grow twice as fast. Dwarf Metal Mountain friends
// cart gem casting kits to the valley, and each kit casts a gem one color
// higher. Dwarfs pave the two roads with metal bits so the carts go faster.
// New gems wait in the gem tray until the gem chute drops them in the pool.

import { TOP_GEM } from "./palette";

export type Route = "meadows" | "mountain";
export const ROUTES: readonly Route[] = ["meadows", "mountain"];

export interface Economy {
  water: number;
  kits: number;
  roads: Record<Route, number>;
  // How far each cart is on its trip, 0 to 1.
  trips: Record<Route, number>;
  // How far the next gem in the valley has grown, 0 to 1.
  growth: number;
}

// Sum of friend levels living in each town.
export interface Crew {
  emerald: number;
  muddy: number;
  mountain: number;
}

// Town ability strength from wish stars (1 to 2.5), and special abilities.
export interface Boosts {
  emerald: number;
  muddy: number;
  mountain: number;
  twinGems: boolean;
  roadCrew: boolean;
}

export const NO_BOOSTS: Boosts = { emerald: 1, muddy: 1, mountain: 1, twinGems: false, roadCrew: false };

export const STOCK_MAX = 30;
export const TRAY_MAX = 40;
export const MAX_ROAD = 4;
export const ROAD_NAMES: readonly string[] = ["Dirt path", "Gravel road", "Cobblestones", "Stone road", "Golden bricks"];
const ROAD_COSTS: readonly number[] = [4, 8, 14, 22];
const TRIP_SECONDS = 40;
// Seconds of growing for one gem, for each friend level in the valley.
const GROW_SECONDS = 20;
// Seconds of watering from one bucket.
const WATER_SECONDS = 10;
export const MERGES_PER_STAR = 10;
// Most gems grown while the game is closed are capped at two hours' worth.
export const AWAY_SECONDS_MAX = 2 * 60 * 60;

export function newEconomy(): Economy {
  return { water: 0, kits: 0, roads: { meadows: 0, mountain: 0 }, trips: { meadows: 0, mountain: 0 }, growth: 0 };
}

export function clampRoad(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(MAX_ROAD, Math.floor(level)));
}

// Metal bits for the next road level, or null when the road is golden already.
export function nextRoadCost(level: number): number | null {
  const current = clampRoad(level);
  if (current >= MAX_ROAD) return null;
  return ROAD_COSTS[current] ?? null;
}

export function tripSeconds(roadLevel: number, roadCrew = false): number {
  return (TRIP_SECONDS / (1 + 0.5 * clampRoad(roadLevel))) * (roadCrew ? 0.7 : 1);
}

// What one cart brings: water buckets from the meadows, kits from the mountain.
export function cartLoad(route: Route, crew: Crew, boosts: Boosts): number {
  if (route === "meadows") return crew.muddy > 0 ? Math.ceil(2 * crew.muddy * boosts.muddy) : 0;
  return crew.mountain > 0 ? Math.ceil(crew.mountain * boosts.mountain) : 0;
}

// Gems the valley grows each minute right now.
export function gemsPerMinute(crew: Crew, boosts: Boosts, watered: boolean): number {
  return ((crew.emerald * boosts.emerald * 60) / GROW_SECONDS) * (watered ? 2 : 1);
}

export interface Delivery {
  route: Route;
  amount: number;
}

export interface EconomyStep {
  // Gem colors grown this step, ready for the gem tray.
  grown: number[];
  delivered: Delivery[];
}

// Move the garden on by dt seconds. trayRoom is how many gems still fit in
// the tray; when it is full, the next gem waits fully grown.
export function stepEconomy(
  eco: Economy,
  crew: Crew,
  boosts: Boosts,
  dt: number,
  trayRoom: number,
  random: () => number = Math.random,
): EconomyStep {
  const result: EconomyStep = { grown: [], delivered: [] };
  for (const route of ROUTES) {
    const load = cartLoad(route, crew, boosts);
    if (load <= 0) {
      eco.trips[route] = 0;
      continue;
    }
    eco.trips[route] += dt / tripSeconds(eco.roads[route], boosts.roadCrew);
    while (eco.trips[route] >= 1) {
      eco.trips[route] -= 1;
      if (route === "meadows") eco.water = Math.min(STOCK_MAX, eco.water + load);
      else eco.kits = Math.min(STOCK_MAX, eco.kits + load);
      result.delivered.push({ route, amount: load });
    }
  }

  const watered = eco.water > 0;
  if (watered) eco.water = Math.max(0, eco.water - dt / WATER_SECONDS);
  if (crew.emerald > 0) {
    eco.growth += (gemsPerMinute(crew, boosts, watered) / 60) * dt;
  }
  let room = Math.max(0, Math.floor(trayRoom));
  while (eco.growth >= 1 && room > 0) {
    eco.growth -= 1;
    let level = 0;
    if (eco.kits >= 1) {
      eco.kits -= 1;
      level += 1;
    }
    // Strong valley friends sometimes grow a shinier gem.
    if (random() < Math.min(0.4, 0.04 * Math.max(0, crew.emerald - 1))) level += 1;
    level = Math.min(TOP_GEM - 2, level);
    result.grown.push(level);
    room -= 1;
    if (boosts.twinGems && room > 0 && random() < 0.2) {
      result.grown.push(level);
      room -= 1;
    }
  }
  if (room <= 0) eco.growth = Math.min(eco.growth, 1);
  return result;
}

export interface AwayResult {
  grown: number[];
  water: number;
  kits: number;
  seconds: number;
}

// Catch up on the time the game was closed, one second at a time, up to two hours.
export function catchUp(
  eco: Economy,
  crew: Crew,
  boosts: Boosts,
  seconds: number,
  trayRoom: number,
  random: () => number = Math.random,
): AwayResult {
  const total = Math.max(0, Math.min(AWAY_SECONDS_MAX, Math.floor(seconds)));
  const away: AwayResult = { grown: [], water: 0, kits: 0, seconds: total };
  for (let second = 0; second < total; second += 1) {
    const step = stepEconomy(eco, crew, boosts, 1, trayRoom - away.grown.length, random);
    away.grown.push(...step.grown);
    for (const delivery of step.delivered) {
      if (delivery.route === "meadows") away.water += delivery.amount;
      else away.kits += delivery.amount;
    }
  }
  return away;
}

// ---------- spending gems ----------

// What a gem is worth in sparkle: Pink 1, Peach 3, Lemon 9, and so on,
// so three gems that merge are worth the same as the gem they make.
export function gemValue(level: number): number {
  return Math.pow(3, Math.max(0, Math.floor(level)));
}

export function sparkleOf(levels: readonly number[]): number {
  return levels.reduce((sum, level) => sum + gemValue(level), 0);
}

// Sparkle given back as the fewest gems: 5 sparkle is one Peach and two Pink.
export function changeGems(amount: number): number[] {
  const gems: number[] = [];
  let left = Math.max(0, Math.floor(amount));
  for (let level = TOP_GEM; level >= 0 && left > 0; level -= 1) {
    const value = gemValue(level);
    while (left >= value) {
      gems.push(level);
      left -= value;
    }
  }
  return gems;
}

export interface Payment {
  // Indexes of the gems to take, smallest gems first.
  take: number[];
  // Gems handed back as change.
  change: number[];
}

// Pay a price with gems, smallest first, and get change back.
// Returns null when the gems are not worth enough.
export function payWithGems(levels: readonly number[], price: number): Payment | null {
  if (price <= 0) return { take: [], change: [] };
  if (sparkleOf(levels) < price) return null;
  const order = levels.map((level, index) => ({ level, index })).sort((a, b) => a.level - b.level || a.index - b.index);
  const take: number[] = [];
  let paid = 0;
  for (const gem of order) {
    if (paid >= price) break;
    take.push(gem.index);
    paid += gemValue(gem.level);
  }
  return { take, change: changeGems(paid - price) };
}

// Sparkle to recruit a friend at a level. Each friend you have adds a little.
export function recruitPrice(level: number, friendsOwned: number): number {
  return Math.ceil(gemValue(level) * (1 + 0.2 * Math.max(0, friendsOwned)));
}

// Sparkle to level a friend up from this level to the next.
export function upgradePrice(level: number): number {
  return 2 * gemValue(level);
}

// ---------- wish stars and the chute ----------

// Wish stars earned by gem merges, when the merge count goes from before to after.
export function starsForMerges(before: number, after: number): number {
  return Math.max(0, Math.floor(after / MERGES_PER_STAR) - Math.floor(before / MERGES_PER_STAR));
}

export function mergesToNextStar(merges: number): number {
  return MERGES_PER_STAR - (Math.max(0, Math.floor(merges)) % MERGES_PER_STAR);
}

// Where the gem chute drops a gem: above a gem of the same color when there
// is one near the top, so it is likely to make a match.
export function chooseDropX(
  gems: readonly { level: number; x: number; y: number }[],
  level: number,
  width: number,
  random: () => number = Math.random,
): number {
  const same = gems.filter((gem) => gem.level === level).sort((a, b) => a.y - b.y);
  const target = same[Math.floor(random() * Math.min(2, same.length))];
  const x = target ? target.x + (random() - 0.5) * 16 : 30 + random() * (width - 60);
  return Math.max(16, Math.min(width - 16, x));
}
