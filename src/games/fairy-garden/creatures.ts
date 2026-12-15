// The cute resin animal friends you can find while exploring.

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
  // The best gem color (index on the gem ladder) needed before this friend shows up.
  unlockGem: number;
}

export const CREATURE_KINDS: readonly CreatureKind[] = [
  // Emerald Valley
  { id: "bunny", name: "Bunny", body: "#ffc4dc", accent: "#ff8fb8", ears: "long", features: [], home: "emerald", unlockGem: 0 },
  { id: "froggy", name: "Froggy", body: "#9be89a", accent: "#4fbf6a", ears: "none", features: ["frogEyes"], home: "emerald", unlockGem: 0 },
  { id: "fawn", name: "Fawn", body: "#f0c08e", accent: "#c98c55", ears: "pointy", features: ["spots", "antlers"], home: "emerald", unlockGem: 2 },
  { id: "unicorn", name: "Unicorn Foal", body: "#f4f0ff", accent: "#c7a8ff", ears: "pointy", features: ["horn", "mane"], home: "emerald", unlockGem: 4 },
  { id: "dragonling", name: "Dragonling", body: "#a8f0dc", accent: "#5ccbb0", ears: "none", features: ["wings", "horn", "spikes"], home: "emerald", unlockGem: 5 },
  // Muddy Meadows
  { id: "piglet", name: "Piglet", body: "#ffb7c2", accent: "#f2879a", ears: "floppy", features: ["snout"], home: "muddy", unlockGem: 0 },
  { id: "duckling", name: "Duckling", body: "#fff09a", accent: "#ffb43d", ears: "none", features: ["beak", "wings"], home: "muddy", unlockGem: 0 },
  { id: "hedgehog", name: "Hedgehog", body: "#e8c7a4", accent: "#9b6b45", ears: "round", features: ["spikes", "snout"], home: "muddy", unlockGem: 1 },
  { id: "turtle", name: "Turtle", body: "#b7e3a0", accent: "#6aa65a", ears: "none", features: ["shell"], home: "muddy", unlockGem: 2 },
  { id: "otter", name: "Otter", body: "#d2a77e", accent: "#8f6440", ears: "round", features: ["whiskers"], home: "muddy", unlockGem: 3 },
  // Dwarf Metal Mountain
  { id: "bearcub", name: "Bear Cub", body: "#d9a679", accent: "#a87148", ears: "round", features: ["snout"], home: "mountain", unlockGem: 0 },
  { id: "goatling", name: "Goatling", body: "#f2eee8", accent: "#bdb3a6", ears: "floppy", features: ["horn"], home: "mountain", unlockGem: 1 },
  { id: "owlet", name: "Owlet", body: "#cdb4f5", accent: "#9a7ad6", ears: "pointy", features: ["beak", "wings"], home: "mountain", unlockGem: 2 },
  { id: "redpanda", name: "Red Panda", body: "#ffa070", accent: "#c8643a", ears: "round", features: ["ringTail", "whiskers"], home: "mountain", unlockGem: 3 },
  { id: "snowfox", name: "Snow Fox", body: "#e9f4ff", accent: "#9fc4ea", ears: "pointy", features: ["whiskers"], home: "mountain", unlockGem: 4 },
];

const FALLBACK_KIND: CreatureKind = {
  id: "bunny",
  name: "Bunny",
  body: "#ffc4dc",
  accent: "#ff8fb8",
  ears: "long",
  features: [],
  home: "emerald",
  unlockGem: 0,
};

export function findCreatureKind(id: string): CreatureKind {
  return CREATURE_KINDS.find((kind) => kind.id === id) ?? FALLBACK_KIND;
}

// Choose which friend appears in a place. Friends you have not found yet
// are three times as likely, so the friend book fills up.
export function pickCreatureKind(
  home: BalloonSpot,
  bestGem: number,
  found: readonly string[],
  random: () => number = Math.random,
): CreatureKind {
  const pool = CREATURE_KINDS.filter((kind) => kind.home === home && kind.unlockGem <= bestGem);
  if (pool.length === 0) {
    return FALLBACK_KIND;
  }
  const weights = pool.map((kind) => (found.includes(kind.id) ? 1 : 3));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = random() * total;
  for (let index = 0; index < pool.length; index += 1) {
    roll -= weights[index] ?? 0;
    if (roll < 0) {
      return pool[index] ?? FALLBACK_KIND;
    }
  }
  return pool[pool.length - 1] ?? FALLBACK_KIND;
}

// The gem color a friend makes. Rarer friends sometimes make a better gem.
export function gemFromCreature(kind: CreatureKind, random: () => number = Math.random): number {
  if (kind.unlockGem >= 3 && random() < 0.3) {
    return 2;
  }
  if (kind.unlockGem >= 1 && random() < 0.3) {
    return 1;
  }
  return 0;
}
