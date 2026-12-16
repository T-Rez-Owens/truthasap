import { findCreatureKind } from "./creatures";
import { gemRadius, type Pit, type PitGem } from "./gem-pit";
import { craftBalloons, PARTS_PER_BALLOON } from "./monsters";
import { gemColor } from "./palette";
import type { SaveData } from "./save";
import type { World } from "./world";

export const MEET_RADIUS = 85;
const MIN_GEMS = 4;

export interface PoolBiome {
  level: number;
  x: number;
  y: number;
  name: string;
  creature: string;
  reward: string;
  count: number;
  top: number;
  bottom: number;
}

const habitats = [
  { name: "Clover Cove", creature: "bunny", amount: 4, resource: "food" },
  { name: "Clay Hollow", creature: "piglet", amount: 2, resource: "dirt" },
  { name: "Sunwood Grove", creature: "fawn", amount: 3, resource: "wood" },
  { name: "Jade Cavern", creature: "turtle", amount: 3, resource: "metal" },
  { name: "Bubble Brook", creature: "otter", amount: PARTS_PER_BALLOON, resource: "helium" },
  { name: "Violet Forge", creature: "gearbeard", amount: 3, resource: "plans" },
  { name: "Starfall Spring", creature: "unicorn", amount: 1, resource: "wish star" },
] as const;

const contact = (g: PitGem) => g.y + g.r;

// A row can contain other colors between its gems. Requiring a chain of
// touching neighbors here would make every habitat merge out of existence.
function band(pit: Pit, level: number) {
  const habitat = habitats[level];
  if (!habitat) return;
  const row = pit.gems.filter(g => g.level === level &&
    g.y >= 0 && g.y <= pit.height && g.x >= 0 && g.x <= pit.width &&
    Math.abs(g.vy) < 60 && Math.abs(g.vx) < 85);
  if (row.length < MIN_GEMS) return;
  row.sort((a, b) => a.x - b.x);
  const diameter = 2 * gemRadius(level);
  // Slide a one-gem-deep window up from the bottom. A fixed grid would
  // split shallow slopes at arbitrary pixel boundaries. Deeper ties win.
  const depths = [...new Set(row.map(contact))].sort((a, b) => b - a);
  let best: PitGem[] = [];
  for (const bottom of depths) {
    let run: PitGem[] = [];
    for (const g of row) {
      const gap = bottom - contact(g);
      if (gap < 0 || gap > diameter) continue;
      const last = run.at(-1);
      if (last && g.x - last.x > diameter + 40) run = [];
      run.push(g);
      if (run.length >= MIN_GEMS && run.length > best.length && g.x - run[0]!.x >= diameter) best = run;
    }
    if (best.length === row.length) break;
  }
  if (best.length < MIN_GEMS) return;

  // The middle pair stay near the creature even when the row is lopsided.
  const a = best[Math.floor((best.length - 1) / 2)]!;
  const b = best[Math.floor(best.length / 2)]!;
  const { name, creature, amount, resource } = habitat;
  const biome: PoolBiome = {
    name, creature, level, count: best.length, reward: `+${amount} ${resource}`,
    x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
    top: Math.max(0, Math.min(...best.map(g => g.y - g.r))),
    bottom: Math.min(pit.height, Math.max(...best.map(contact))),
  };
  return { biome, members: best, habitat };
}

export function poolBiomes(pit: Pit): PoolBiome[] {
  const layers: PoolBiome[] = [];
  for (let level = 0; level < habitats.length; level++) {
    const match = band(pit, level);
    if (match) layers.push(match.biome);
  }
  return layers.sort((a, b) => a.y - b.y);
}

export function meetCreature(
  pit: Pit, save: SaveData, world: World, level: number, x: number, y: number,
): string | null {
  if (!Number.isInteger(level) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const match = band(pit, level);
  if (!match) return null;
  const { biome, members, habitat } = match;
  if (Math.hypot(x - biome.x, y - biome.y) > MEET_RADIUS) return null;
  const distance = (g: PitGem) => (g.x - biome.x) ** 2 + (g.y - biome.y) ** 2;
  members.sort((a, b) => distance(a) - distance(b));
  const [a, b] = members;
  const { amount, resource } = habitat;
  let extra = "";
  switch (resource) {
    case "food": world.picnic.food += amount; break;
    case "dirt":
      if (!world.meadow) return null;
      world.meadow.dirt += amount;
      break;
    case "wood": world.wood += amount; break;
    case "metal": save.metal += amount; break;
    case "helium": {
      const craft = craftBalloons(save.balloonParts + amount, save.emptyBalloons);
      save.balloonParts = craft.parts;
      save.emptyBalloons = craft.empty;
      if (craft.made) extra = " · Balloon ready!";
      break;
    }
    case "plans": world.plans += amount; break;
    case "wish star": pit.wishStars += amount; break;
  }
  pit.gems = pit.gems.filter(g => g !== a && g !== b);
  return `${findCreatureKind(biome.creature).name} took 2 ${gemColor(level).name} gems · ${biome.reward}${extra}`;
}
