import { generateTrack } from "./gen";

/**
 * Pebble Creek Falls, the first track: a figure eight of roads on stone
 * pillars over a creek valley. It packs in everything the game is about, so a
 * first race shows it all: a big ramp that jumps over the road you reach
 * later (miss it and you explode), more ramp jumps worth boosting off, wide
 * corners whose inside is an open cut, waterfalls to drive through, stompers
 * to dodge (or lure rivals under) and a hairpin whose high road passes beside
 * the low one, so you can drop off for a risky shortcut. Rails line the
 * rest of the road, so new drivers don't fall off by accident.
 */
export const pebbleCreek = generateTrack({
  id: "pebble-creek",
  name: "Pebble Creek Falls",
  theme: "creek",
  seed: 9,
  shape: "eight",
  size: 150,
  wobble: 0.45,
  hills: 6,
  width: 14,
  crossover: "later",
  wideCorners: true,
  jumps: [0.2, 0.7],
  lobe: 0.3,
  waterfalls: [0.12, 0.62],
  stompers: [0.38, 0.95],
  rocks: [{ at: 0.8, u: 2.5 }],
  safe: true,
});
