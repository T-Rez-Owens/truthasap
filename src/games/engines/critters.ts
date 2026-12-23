/**
 * The animals that live by the roads, as the race sees them (no drawing here).
 * Resting animals sit on the road, crossing animals wander back and forth
 * across it, and each biome has one big leaper that jumps up and lands with a
 * thump, squashing any car under it. The animals never get hurt: cars bump
 * off them, and a car that lands on one bounces off its back.
 */
import type { ThemeId } from "./track";

export type AnimalKind =
  | "turtle"
  | "deer"
  | "beaver"
  | "frog"
  | "seaturtle"
  | "crab"
  | "sealion"
  | "hedgehog"
  | "sheep"
  | "bunny"
  | "snail"
  | "toad"
  | "alligator"
  | "bullfrog"
  | "tortoise"
  | "tapir"
  | "gorilla"
  | "armadillo"
  | "kangaroo"
  | "salamander"
  | "dragonling"
  | "dragon"
  | "seal"
  | "penguin"
  | "polarbear";

export interface Biome {
  rest: AnimalKind[];
  cross: AnimalKind[];
  leap: AnimalKind;
}

export const BIOME_ANIMALS: Record<ThemeId, Biome> = {
  creek: { rest: ["turtle", "beaver"], cross: ["deer"], leap: "frog" },
  beach: { rest: ["seaturtle"], cross: ["crab"], leap: "sealion" },
  flowers: { rest: ["hedgehog"], cross: ["sheep"], leap: "bunny" },
  garden: { rest: ["snail"], cross: ["hedgehog"], leap: "toad" },
  swamp: { rest: ["alligator"], cross: ["turtle"], leap: "bullfrog" },
  jungle: { rest: ["tortoise"], cross: ["tapir"], leap: "gorilla" },
  desert: { rest: ["tortoise"], cross: ["armadillo"], leap: "kangaroo" },
  volcano: { rest: ["salamander"], cross: ["dragonling"], leap: "dragon" },
  ice: { rest: ["seal"], cross: ["penguin"], leap: "polarbear" },
};

/** Size for bumping: radius, height, and half-length for long animals. */
export const ANIMAL_SIZE: Record<AnimalKind, { r: number; h: number; half: number }> = {
  turtle: { r: 1.1, h: 1.1, half: 0 },
  deer: { r: 1.0, h: 2.6, half: 0.9 },
  beaver: { r: 1.0, h: 1.2, half: 0 },
  frog: { r: 2.6, h: 3, half: 0 },
  seaturtle: { r: 1.3, h: 1, half: 0 },
  crab: { r: 1.2, h: 1, half: 0 },
  sealion: { r: 2.6, h: 3, half: 0 },
  hedgehog: { r: 0.9, h: 1, half: 0 },
  sheep: { r: 1.1, h: 1.8, half: 0.5 },
  bunny: { r: 2.6, h: 3, half: 0 },
  snail: { r: 1.0, h: 1.5, half: 0 },
  toad: { r: 2.6, h: 3, half: 0 },
  alligator: { r: 0.8, h: 0.9, half: 2.2 },
  bullfrog: { r: 2.6, h: 3, half: 0 },
  tortoise: { r: 1.4, h: 1.6, half: 0 },
  tapir: { r: 1.1, h: 1.9, half: 0.7 },
  gorilla: { r: 2.6, h: 3.4, half: 0 },
  armadillo: { r: 0.9, h: 1, half: 0.3 },
  kangaroo: { r: 2.6, h: 3.4, half: 0 },
  salamander: { r: 0.8, h: 0.9, half: 0.9 },
  dragonling: { r: 1.4, h: 1.6, half: 0 },
  dragon: { r: 2.6, h: 3, half: 0 },
  seal: { r: 1.0, h: 1, half: 0.8 },
  penguin: { r: 0.8, h: 1.7, half: 0 },
  polarbear: { r: 2.8, h: 3.4, half: 0 },
};

