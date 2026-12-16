// Gems as money: what each gem color is worth, paying in the shop with
// change back, and wish stars from gem merges. New gems wait in the gem
// tray until the gem chute drops them in the gem pit.

import { TOP_GEM } from "./palette";

export const TRAY_MAX = 40;
export const MERGES_PER_STAR = 10;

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
