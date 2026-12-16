// Friend levels and what friends from each town are good at.
// Emerald Valley drives farm and utility machines, Muddy Meadows digs
// and delivers mud, and Dwarf Metal Mountain mines metal,
// runs the 3D printer and helps you pump in the mine. Wish stars make each
// town's ability stronger.

import type { BalloonSpot } from "./palette";
import type { World } from "./world";
import { workshopSeats } from "./upgrades";

// Sparkle pays for the first five levels. Merging keeps working after that.
export const MAX_PAID_LEVEL = 5;

// Use the existing mine record so past clears count on older saves too.
export const BASE_ROOM = 8;
export const WIN_ROOM = 2;
type Progress = { deepest: number; defenseWon: boolean; clawWon: boolean };

export function townRoom(progress: Progress): number {
  const wins = Number(progress.deepest >= 1) + Number(progress.defenseWon) + Number(progress.clawWon);
  return BASE_ROOM + WIN_ROOM * wins;
}

export function townCapacity(progress: Progress, world: World, home: BalloonSpot): number {
  return townRoom(progress) + (home === "emerald" ? workshopSeats(world) : 0);
}

export const ABILITY_NAMES: Record<BalloonSpot, string> = {
  emerald: "Farm and utility drivers",
  muddy: "Excavator drivers",
  mountain: "Printer crew",
};

export const ABILITY_TEXT: Record<BalloonSpot, string> = {
  emerald: "drive farm machines, dozers and trucks on Auto, faster each level",
  muddy: "roll mine dirt into mud, carry it to building sites and drive excavators on Auto",
  mountain: "mine metal, run the 3D printer, build and wire belts and help pump in the mine",
};

// Town ability ranks bought with wish stars. Rank 1 is free.
export const MAX_RANK = 4;
const RANK_COSTS: readonly number[] = [0, 0, 1, 2, 3];
export const SPECIAL_COST = 3;

export const SPECIALS: Record<BalloonSpot, { name: string; text: string }> = {
  emerald: { name: "Double harvest", text: "1 in 5 harvests gives twice the grass" },
  muddy: { name: "Lucky digs", text: "Roll mud 25% faster and find extra supplies on 1 in 4 digs" },
  mountain: { name: "Speedy printer", text: "printing takes 30% less time" },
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
  return Math.max(1, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(level)));
}

// Balloons tied to a town let you recruit stronger friends there in the shop:
// level 2 after 3 balloons, level 3 after 6. Levels 4 and 5 come from
// leveling up or merging.
export function recruitLevelCap(balloonsTied: number): number {
  return 1 + Math.min(2, Math.floor(Math.max(0, balloonsTied) / 3));
}

// A full town always contains a duplicate kind, even if all levels differ.
export function canMergeFriends(
  a: { id: number; kind: string; level: number },
  b: { id: number; kind: string; level: number },
): boolean {
  return a.id !== b.id && a.kind === b.kind && Math.max(a.level, b.level) < Number.MAX_SAFE_INTEGER;
}

export function mergedLevel(a: number, b: number): number {
  return Math.max(a, b) + 1;
}

export function levelsFrom(friends: readonly LeveledFriend[], home: BalloonSpot): number {
  return friends.filter((friend) => friend.home === home).reduce((sum, friend) => sum + clampLevel(friend.level), 0);
}

// Each town seats its strongest drivers first.
export function driverLevels(friends: readonly LeveledFriend[], home: "emerald" | "muddy" = "emerald"): number[] {
  return friends
    .filter((friend) => friend.home === home)
    .map((friend) => clampLevel(friend.level))
    .sort((a, b) => b - a);
}

// How much one press of Pump inflates a critter, with pewter dwarf helpers.
export function pumpPower(friends: readonly LeveledFriend[], boost = 1): number {
  return Math.min(3, 1 + 0.25 * levelsFrom(friends, "mountain") * boost);
}
