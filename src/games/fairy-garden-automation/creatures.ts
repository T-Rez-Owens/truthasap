// The friends you can recruit in the shop: cute resin animals in Emerald
// Valley and Muddy Meadows, and little pewter dwarfs on Dwarf Metal Mountain.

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
  // The best gem color (index on the gem ladder) needed before the shop offers this friend.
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
  { id: "fawn", name: "Fawn", body: "#f0c08e", accent: "#c98c55", ears: "pointy", features: ["spots", "antlers"], home: "emerald", unlockGem: 2 },
  { id: "unicorn", name: "Unicorn Foal", body: "#f4f0ff", accent: "#c7a8ff", ears: "pointy", features: ["horn", "mane"], home: "emerald", unlockGem: 4 },
  { id: "dragonling", name: "Dragonling", body: "#a8f0dc", accent: "#5ccbb0", ears: "none", features: ["wings", "horn", "spikes"], home: "emerald", unlockGem: 5 },
  // Muddy Meadows
  { id: "piglet", name: "Piglet", body: "#ffb7c2", accent: "#f2879a", ears: "floppy", features: ["snout"], home: "muddy", unlockGem: 0 },
  { id: "duckling", name: "Duckling", body: "#fff09a", accent: "#ffb43d", ears: "none", features: ["beak", "wings"], home: "muddy", unlockGem: 0 },
  { id: "hedgehog", name: "Hedgehog", body: "#e8c7a4", accent: "#9b6b45", ears: "round", features: ["spikes", "snout"], home: "muddy", unlockGem: 1 },
  { id: "turtle", name: "Turtle", body: "#b7e3a0", accent: "#6aa65a", ears: "none", features: ["shell"], home: "muddy", unlockGem: 2 },
  { id: "otter", name: "Otter", body: "#d2a77e", accent: "#8f6440", ears: "round", features: ["whiskers"], home: "muddy", unlockGem: 3 },
  // Dwarf Metal Mountain: pewter dwarfs. The accent is a dab of paint on the hat.
  { id: "tinker", name: "Tinker Dwarf", body: PEWTER, accent: "#ff8f6b", ears: "none", features: [], home: "mountain", unlockGem: 0, dwarf: "pointed" },
  { id: "smelter", name: "Smelter Dwarf", body: PEWTER, accent: "#ffb347", ears: "none", features: [], home: "mountain", unlockGem: 1, dwarf: "helmet" },
  { id: "lantern", name: "Lantern Dwarf", body: PEWTER, accent: "#ffe066", ears: "none", features: [], home: "mountain", unlockGem: 2, dwarf: "lamp" },
  { id: "gearbeard", name: "Gearbeard", body: PEWTER, accent: "#7cc8ff", ears: "none", features: [], home: "mountain", unlockGem: 3, dwarf: "goggles" },
  { id: "crystal", name: "Crystal Dwarf", body: PEWTER, accent: "#c7a8ff", ears: "none", features: [], home: "mountain", unlockGem: 4, dwarf: "crystal" },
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

// Choose which friend the shop offers for a town. Friends you have not
// found yet are three times as likely, so the friend book fills up.
export function pickCreatureKind(
  home: BalloonSpot,
  bestGem: number,
  found: readonly string[],
  random: () => number = Math.random,
  previous?: string,
): CreatureKind {
  const eligible = CREATURE_KINDS.filter((kind) => kind.home === home && kind.unlockGem <= bestGem);
  // Keep a one-friend town stocked. Otherwise every rerolled portrait changes.
  const pool = eligible.length > 1 ? eligible.filter((kind) => kind.id !== previous) : eligible;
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

