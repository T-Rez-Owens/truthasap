/**
 * The cups: a Starter Cup and one cup per biome, three tracks each, easiest
 * first. Winning a biome cup unlocks the car that calls it home; that car
 * races there as a computer rival, and its home track is built around its
 * power.
 */
import type { CarId } from "./cars";
import type { TrackDef } from "./track";
import { type TrackRecipe, generateTrack } from "./tracks/gen";
import { pebbleCreek } from "./tracks/pebble-creek";

export interface Cup {
  id: string;
  name: string;
  /** The car you unlock by winning; it always races here as a rival. */
  unlocks: CarId | null;
  /** The cup you must win first (null for the Starter Cup). */
  after: string | null;
  tracks: TrackDef[];
}

const R = (r: TrackRecipe) => generateTrack(r);

export const CUPS: Cup[] = [
  {
    id: "starter",
    name: "Starter Cup",
    unlocks: null,
    after: null,
    tracks: [
      pebbleCreek,
      R({
        id: "sunny-shell-beach", name: "Sunny Shell Beach", theme: "beach", seed: 11, shape: "ring", size: 156, wobble: 0.12, hills: 3,
        width: 14, wideCorners: true, jumps: [0.45], waterfalls: [], safe: true,
      }),
      R({
        id: "buttercup-meadow", name: "Buttercup Meadow", theme: "flowers", seed: 23, shape: "ring", size: 162, wobble: 0.2, hills: 5,
        width: 13, wideCorners: true, jumps: [0.3, 0.72], lobe: 0.55, stompers: [0.15], safe: true,
      }),
    ],
  },
  {
    id: "garden",
    name: "Garden Paths Cup",
    unlocks: "slug",
    after: "starter",
    tracks: [
      R({
        id: "cabbage-patch-run", name: "Cabbage Patch Run", theme: "garden", seed: 31, shape: "ring", size: 149, wobble: 0.24, hills: 3,
        width: 10, wideCorners: true, jumps: [0.5], narrow: [{ from: 0.2, to: 0.35, width: 8 }], powerSpots: [0.2, 0.6],
      }),
      R({
        id: "gnome-gate-garden", name: "Gnome Gate Garden", theme: "garden", seed: 37, shape: "ring", size: 156, wobble: 0.28, hills: 4,
        width: 10, wideCorners: true, lobe: 0.4, narrow: [{ from: 0.65, to: 0.85, width: 8 }], stompers: [0.25], powerSpots: [0.66, 0.1],
      }),
      R({
        id: "hedge-maze-lane", name: "Hedge Maze Lane", theme: "garden", seed: 41, shape: "ring", size: 162, wobble: 0.32, hills: 3,
        width: 9, wideCorners: true, narrow: [{ from: 0.1, to: 0.45, width: 7.5 }, { from: 0.6, to: 0.9, width: 7.5 }],
        surfaces: [{ from: 0.14, to: 0.24, surface: "mud" }, { from: 0.64, to: 0.74, surface: "mud" }, { from: 0.86, to: 0.92, surface: "mud" }],
        spur: { kind: "narrow", at: 0.47, span: 0.11 }, powerSpots: [0.12, 0.3, 0.62, 0.8],
      }),
    ],
  },
  {
    id: "swamp",
    name: "Swamp River Cup",
    unlocks: "hippo",
    after: "garden",
    tracks: [
      R({
        id: "lily-pad-bayou", name: "Lily Pad Bayou", theme: "swamp", seed: 53, shape: "ring", size: 156, wobble: 0.16, hills: 2,
        width: 12, wideCorners: true, jumps: [0.6], surfaces: [{ from: 0.25, to: 0.33, surface: "water" }],
      }),
      R({
        id: "muddy-mangrove", name: "Muddy Mangrove", theme: "swamp", seed: 59, shape: "eight", size: 125, wobble: 0.2, hills: 2,
        width: 12, crossover: "later", wideCorners: true, surfaces: [{ from: 0.3, to: 0.38, surface: "water" }, { from: 0.75, to: 0.8, surface: "water" }],
      }),
      R({
        id: "bullfrog-bends", name: "Bullfrog Bends", theme: "swamp", seed: 61, shape: "ring", size: 169, wobble: 0.22, hills: 2,
        width: 11, wideCorners: true, surfaces: [{ from: 0.15, to: 0.27, surface: "water" }, { from: 0.55, to: 0.68, surface: "water" }, { from: 0.85, to: 0.92, surface: "water" }],
        spur: { kind: "water", at: 0.32, span: 0.12 }, lobe: 0.75,
      }),
    ],
  },
  {
    id: "jungle",
    name: "Jungle Waterfalls Cup",
    unlocks: "fairy",
    after: "swamp",
    tracks: [
      R({
        id: "vine-swing-falls", name: "Vine Swing Falls", theme: "jungle", seed: 71, shape: "ring", size: 156, wobble: 0.2, hills: 6,
        width: 12, wideCorners: true, jumps: [0.35, 0.7], waterfalls: [0.18, 0.52],
      }),
      R({
        id: "parrot-cliff", name: "Parrot Cliff", theme: "jungle", seed: 73, shape: "eight", size: 130, wobble: 0.18, hills: 5,
        width: 12, crossover: "later", wideCorners: true, jumps: [0.62], waterfalls: [0.3], lobe: 0.8,
      }),
      R({
        id: "mist-canopy", name: "Mist Canopy", theme: "jungle", seed: 79, shape: "ring", size: 175, wobble: 0.2, hills: 6,
        width: 11, wideCorners: true, jumps: [0.2, 0.62, 0.85], waterfalls: [0.08, 0.42], spur: { kind: "highjump", at: 0.24, span: 0.26 },
      }),
    ],
  },
  {
    id: "desert",
    name: "Desert Canyon Cup",
    unlocks: "monster",
    after: "jungle",
    tracks: [
      R({
        id: "cactus-flats", name: "Cactus Flats", theme: "desert", seed: 83, shape: "ring", size: 169, wobble: 0.15, hills: 4,
        width: 13, wideCorners: true, jumps: [0.4, 0.8],
        surfaces: [{ from: 0.55, to: 0.6, surface: "rough" }],
      }),
      R({
        id: "red-rock-canyon", name: "Red Rock Canyon", theme: "desert", seed: 89, shape: "eight", size: 135, wobble: 0.2, hills: 4,
        width: 12, crossover: "later", wideCorners: true, stompers: [0.6],
        surfaces: [{ from: 0.2, to: 0.26, surface: "rough" }, { from: 0.68, to: 0.72, surface: "rough" }],
      }),
      R({
        id: "dune-buster", name: "Dune Buster", theme: "desert", seed: 97, shape: "ring", size: 182, wobble: 0.24, hills: 5,
        width: 12, wideCorners: true, jumps: [0.75], lobe: 0.15,
        surfaces: [{ from: 0.24, to: 0.31, surface: "rough" }, { from: 0.4, to: 0.47, surface: "rough" }, { from: 0.86, to: 0.92, surface: "rough" }],
        spur: { kind: "rough", at: 0.5, span: 0.15 },
      }),
    ],
  },
  {
    id: "volcano",
    name: "Volcano Badlands Cup",
    unlocks: "trex",
    after: "desert",
    tracks: [
      R({
        id: "ashfall-chute", name: "Ashfall Chute", theme: "volcano", seed: 101, shape: "ring", size: 175, wobble: 0.1, hills: 5,
        width: 12, jumps: [0.5], narrow: [{ from: 0.25, to: 0.32, width: 8 }], stompers: [0.7, 0.85],
      }),
      R({
        id: "magma-bridges", name: "Magma Bridges", theme: "volcano", seed: 103, shape: "eight", size: 140, wobble: 0.12, hills: 6,
        width: 11, crossover: "earlier", wideCorners: true, narrow: [{ from: 0.15, to: 0.24, width: 8 }, { from: 0.6, to: 0.68, width: 8 }],
        stompers: [0.4],
      }),
      R({
        id: "crater-rim", name: "Crater Rim", theme: "volcano", seed: 107, shape: "eight", size: 150, wobble: 0.1, hills: 7,
        width: 11, crossover: "earlier", wideCorners: true, jumps: [0.4], narrow: [{ from: 0.6, to: 0.66, width: 8 }],
        surfaces: [{ from: 0.32, to: 0.4, surface: "ash" }, { from: 0.8, to: 0.86, surface: "ash" }],
        spur: { kind: "shortcut", at: 0.18, span: 0.1 }, lobe: 0.72,
      }),
    ],
  },
  {
    id: "ice",
    name: "Icy Dragon Peak Cup",
    unlocks: "dragon",
    after: "volcano",
    tracks: [
      R({
        id: "frostbite-pass", name: "Frostbite Pass", theme: "ice", seed: 109, shape: "ring", size: 169, wobble: 0.18, hills: 8,
        width: 13, wideCorners: true, jumps: [0.3, 0.65], surfaces: [{ from: 0.36, to: 0.45, surface: "ice" }],
        powerSpots: [0.32],
      }),
      R({
        id: "glacier-leap", name: "Glacier Leap", theme: "ice", seed: 113, shape: "eight", size: 140, wobble: 0.16, hills: 8,
        width: 12, crossover: "earlier", wideCorners: true, jumps: [0.55], surfaces: [{ from: 0.6, to: 0.7, surface: "ice" }],
        lobe: 0.28, powerSpots: [0.56],
      }),
      R({
        id: "dragons-summit", name: "Dragon's Summit", theme: "ice", seed: 127, shape: "ring", size: 188, wobble: 0.22, hills: 10,
        width: 12, wideCorners: true, jumps: [0.2, 0.5, 0.78], surfaces: [
          { from: 0.12, to: 0.18, surface: "ice" }, { from: 0.25, to: 0.34, surface: "ice" }, { from: 0.4, to: 0.47, surface: "ice" },
          { from: 0.55, to: 0.64, surface: "ice" }, { from: 0.7, to: 0.76, surface: "ice" }, { from: 0.83, to: 0.9, surface: "ice" },
        ],
        spur: { kind: "shortcut", at: 0.05, span: 0.1 }, powerSpots: [0.11, 0.24, 0.39, 0.54, 0.69, 0.82],
      }),
    ],
  },
];

export const ALL_TRACKS: TrackDef[] = CUPS.flatMap((c) => c.tracks);

export function findCup(id: string): Cup | undefined {
  return CUPS.find((c) => c.id === id);
}

/** Points for 1st to 6th in a cup race. */
export const CUP_POINTS = [10, 7, 5, 3, 2, 1];
