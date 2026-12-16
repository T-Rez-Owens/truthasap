// Friend levels and what friends from each town are good at.
// Emerald Valley friends grow gems, Muddy Meadows friends carry water and
// splash, and Dwarf Metal Mountain friends carry gem casting kits and send
// dwarf helpers to pump. Wish stars make each town's ability stronger.

import type { BalloonSpot } from "./palette";

export const MAX_FRIEND_LEVEL = 5;
export const STAMINA_MAX = 10;
export const SPLASH_COST = 3;
// Seconds for one point of stamina to come back.
export const STAMINA_SECONDS = 15;

// Friends that can live in each town.
export const TOWN_ROOM = 8;

export const ABILITY_NAMES: Record<BalloonSpot, string> = {
  emerald: "Gem grower",
  muddy: "Water carrier",
  mountain: "Kit carrier",
};

export const ABILITY_TEXT: Record<BalloonSpot, string> = {
  emerald: "grow gems, faster each level",
  muddy: "carry water to Emerald Valley and splash in the pool, more each level",
  mountain: "carry gem casting kits to Emerald Valley and pump with you in the mine, more each level",
};

// Town ability ranks bought with wish stars. Rank 1 is free.
export const MAX_RANK = 4;
const RANK_COSTS: readonly number[] = [0, 0, 1, 2, 3];
export const SPECIAL_COST = 3;

export const SPECIALS: Record<BalloonSpot, { name: string; text: string }> = {
  emerald: { name: "Twin gems", text: "1 in 5 gems grows as a pair" },
  muddy: { name: "Splash party", text: "splashes cost 2 stamina, and every Meadows friend splashes on their own" },
  mountain: { name: "Road crew", text: "carts go 30% faster on both roads" },
};

export function clampRank(rank: number): number {
  if (!Number.isFinite(rank)) return 1;
  return Math.max(1, Math.min(MAX_RANK, Math.floor(rank)));
}

// Wish stars for the next rank, or null at the top rank.
export function nextRankCost(rank: number): number | null {
  const current = clampRank(rank);
  if (current >= MAX_RANK) return null;
  return RANK_COSTS[current + 1] ?? null;
}

// How much stronger a town's ability is at a rank: 1, 1.5, 2, then 2.5 times.
export function rankBoost(rank: number): number {
  return 1 + 0.5 * (clampRank(rank) - 1);
}

export interface LeveledFriend {
  home: BalloonSpot;
  level: number;
}

export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.max(1, Math.min(MAX_FRIEND_LEVEL, Math.floor(level)));
}

// Balloons tied to a town let you recruit stronger friends there in the shop:
// level 2 after 3 balloons, level 3 after 6. Levels 4 and 5 come from
// leveling up or merging.
export function recruitLevelCap(balloonsTied: number): number {
  return 1 + Math.min(2, Math.floor(Math.max(0, balloonsTied) / 3));
}

// Two friends of the same kind and level can merge into one friend a level higher.
export function canMergeFriends(
  a: { id: number; kind: string; level: number },
  b: { id: number; kind: string; level: number },
): boolean {
  return a.id !== b.id && a.kind === b.kind && a.level === b.level && a.level < MAX_FRIEND_LEVEL;
}

export function levelsFrom(friends: readonly LeveledFriend[], home: BalloonSpot): number {
  return friends.filter((friend) => friend.home === home).reduce((sum, friend) => sum + clampLevel(friend.level), 0);
}

// How hard a splash is. Everyone joins in a little; Muddy Meadows friends splash the most.
export function splashPower(friends: readonly LeveledFriend[], boost = 1): number {
  const muddy = levelsFrom(friends, "muddy");
  const others = friends.reduce((sum, friend) => sum + clampLevel(friend.level), 0) - muddy;
  return Math.min(4, 1 + 0.5 * muddy * boost + 0.1 * others);
}

// How much one press of Pump inflates a Grumpling, with dwarf helpers from the mountain.
export function pumpPower(friends: readonly LeveledFriend[], boost = 1): number {
  return Math.min(3, 1 + 0.25 * levelsFrom(friends, "mountain") * boost);
}

// Stamina comes back over time, up to the most you can hold.
export function regainStamina(stamina: number, seconds: number): number {
  const gained = Math.max(0, seconds) / STAMINA_SECONDS;
  return Math.min(STAMINA_MAX, Math.max(0, stamina) + gained);
}
