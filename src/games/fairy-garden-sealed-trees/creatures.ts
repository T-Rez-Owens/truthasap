// The garden's residents. Kinds are also the stable keys for saves and songs.

import type { BalloonSpot } from "./palette";

export type EarShape = "long" | "round" | "pointy" | "floppy" | "none";

export type Feature =
  | "snout"
  | "beak"
  | "spikes"
  | "horn"
  | "shell"
  | "antlers"
  | "frogEyes"
  | "whiskers"
  | "mane"
  | "wings"
  | "ringTail"
  | "spots";

export interface CreatureKind {
  id: string;
  name: string;
  body: string;
  accent: string;
  ears: EarShape;
  features: readonly Feature[];
  home: BalloonSpot;
  // The best gem color needed before this friend can move in.
  unlockGem: number;
  // Pewter dwarfs are cast metal figures, not resin. Their hat tells them apart.
  dwarf?: DwarfHat;
  // Wardrobe accessories.
  santaHat?: boolean;
  candyCane?: boolean;
  starCrown?: boolean;
  bloomWand?: boolean;
}

export type DwarfHat = "pointed" | "helmet" | "lamp" | "goggles" | "crystal";

export const PEWTER = "#a7adb6";

// Old Dwarf Metal Mountain friends from earlier saves, and the dwarf each one becomes.
export const OLD_MOUNTAIN_KINDS: Record<string, string> = {
  bearcub: "tinker",
  goatling: "smelter",
  owlet: "lantern",
  redpanda: "gearbeard",
  snowfox: "crystal",
};

export const CREATURE_KINDS: readonly CreatureKind[] = [
  // Emerald Valley
  { id: "bunny", name: "Bunny", body: "#ffc4dc", accent: "#ff8fb8", ears: "long", features: [], home: "emerald", unlockGem: 0 },
  { id: "froggy", name: "Froggy", body: "#9be89a", accent: "#4fbf6a", ears: "none", features: ["frogEyes"], home: "emerald", unlockGem: 0 },
  { id: "hedgehog", name: "Hedgehog", body: "#e8c7a4", accent: "#9b6b45", ears: "round", features: ["spikes", "snout"], home: "emerald", unlockGem: 1 },
  { id: "fawn", name: "Fawn", body: "#f0c08e", accent: "#c98c55", ears: "pointy", features: ["spots", "antlers"], home: "emerald", unlockGem: 2 },
  { id: "unicorn", name: "Unicorn Foal", body: "#f4f0ff", accent: "#c7a8ff", ears: "pointy", features: ["horn", "mane"], home: "emerald", unlockGem: 4 },
  { id: "dragonling", name: "Dragonling", body: "#a8f0dc", accent: "#5ccbb0", ears: "none", features: ["wings", "horn", "spikes"], home: "emerald", unlockGem: 5 },
  // Muddy Meadows
  { id: "piglet", name: "Piglet", body: "#ffb7c2", accent: "#f2879a", ears: "floppy", features: ["snout"], home: "muddy", unlockGem: 0 },
  { id: "duckling", name: "Duckling", body: "#fff09a", accent: "#ffb43d", ears: "none", features: ["beak", "wings"], home: "muddy", unlockGem: 0 },
  { id: "hippo", name: "Hippo", body: "#baacee", accent: "#9476be", ears: "round", features: ["snout", "spots"], home: "muddy", unlockGem: 1 },
  { id: "turtle", name: "Mud Turtle", body: "#b7e3a0", accent: "#6aa65a", ears: "none", features: ["shell"], home: "muddy", unlockGem: 2 },
  { id: "otter", name: "River Otter", body: "#d2a77e", accent: "#8f6440", ears: "round", features: ["whiskers"], home: "muddy", unlockGem: 3 },
  // Dwarf Metal Mountain: pewter dwarfs. The accent is a dab of paint on the hat.
  { id: "tinker", name: "Tinker Dwarf", body: PEWTER, accent: "#ff8f6b", ears: "none", features: [], home: "mountain", unlockGem: 0, dwarf: "pointed" },
  { id: "smelter", name: "Smelter Dwarf", body: PEWTER, accent: "#ffb347", ears: "none", features: [], home: "mountain", unlockGem: 1, dwarf: "helmet" },
  { id: "lantern", name: "Lantern Dwarf", body: PEWTER, accent: "#ffe066", ears: "none", features: [], home: "mountain", unlockGem: 2, dwarf: "lamp" },
  { id: "gearbeard", name: "Gearbeard", body: PEWTER, accent: "#7cc8ff", ears: "none", features: [], home: "mountain", unlockGem: 3, dwarf: "goggles" },
  { id: "crystal", name: "Crystal Dwarf", body: PEWTER, accent: "#c7a8ff", ears: "none", features: [], home: "mountain", unlockGem: 4, dwarf: "crystal" },
  // Sealed Forest friends have individual stories and only move in once.
  { id: "leafy", name: "Leafy", body: "#b5ea75", accent: "#279577", ears: "pointy", features: [], home: "emerald", unlockGem: 0 },
  { id: "odney", name: "Odney", body: "#bef8f0", accent: "#2aaf9c", ears: "none", features: [], home: "muddy", unlockGem: 0 },
  { id: "danger", name: "Danger", body: "#a893ec", accent: "#534196", ears: "round", features: [], home: "emerald", unlockGem: 0 },
];

export const FOREST_FRIENDS = ["leafy", "odney", "danger"] as const;
export type ForestFriend = typeof FOREST_FRIENDS[number];
export function isForestFriend(id: string): id is ForestFriend {
  return FOREST_FRIENDS.some(friend => id === friend);
}

const kindsById = new Map(CREATURE_KINDS.map(kind => [kind.id, kind]));

export function findCreatureKind(id: string): CreatureKind {
  return kindsById.get(id) ?? kindsById.get("bunny")!;
}

// Only the species determines who can work in the pit. A saved town label
// or an unknown portrait must never confer a job.
export function mudFriend(kind: string | undefined): boolean {
  return kind !== undefined && kindsById.get(kind)?.home === "muddy";
}

function eligible(kind: CreatureKind, home: BalloonSpot, bestGem: number): boolean {
  const tier = Number.isFinite(bestGem) ? Math.max(0, Math.floor(bestGem)) : 0;
  return !isForestFriend(kind.id) && kind.home === home && kind.unlockGem <= tier;
}

// Check even a direct recruit request against the current stall before payment.
export function recruitKind(home: BalloonSpot, id: string, bestGem: number): CreatureKind | undefined {
  const kind = kindsById.get(id);
  return kind && eligible(kind, home, bestGem) ? kind : undefined;
}

// Choose which friend the shop offers for a town. Friends you have not
// found yet are three times as likely, so the friend book fills up.
export function pickCreatureKind(
  home: BalloonSpot,
  bestGem: number,
  found: readonly string[],
  random: () => number = Math.random,
  previous?: string,
): CreatureKind {
  const stock = CREATURE_KINDS.filter((kind) => eligible(kind, home, bestGem));
  // Keep a one-friend town stocked. Otherwise every rerolled portrait changes.
  const pool = stock.length > 1 ? stock.filter((kind) => kind.id !== previous) : stock;
  if (pool.length === 0) throw new RangeError(`No recruits for the ${home} stall`);
  const weights = pool.map((kind) => (found.includes(kind.id) ? 1 : 3));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = random() * total;
  for (let index = 0; index < pool.length; index += 1) {
    roll -= weights[index] ?? 0;
    if (roll < 0) {
      return pool[index]!;
    }
  }
  return pool[pool.length - 1]!;
}

