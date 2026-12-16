import { connectGardens, stepProjects } from "./passages";
import { stepAtlas, type Atlas } from "./atlas";
import { routeBatch } from "./circuits";
import { starsForMerges, TRAY_MAX } from "./economy";
import type { SaveData } from "./save";
import type { World } from "./world";
import { stepPaving, pausePaving } from "./paving";
import { EXPANSION_GOAL, stepExpansion } from "./expansion";
import { soilUnlocked } from "./soil";

// Overflow from Star drives has a separate merge path. Carry the last one
// or two of each color into the next shipment. No discarding remainders or
// allocating objects, physics bodies or audio events for each merge.
export function condense(atlas: Atlas, color: number, amount: number) {
  let merges = 0;
  let best = -1;
  atlas.condensed += amount;
  for (let i = color; i < atlas.remainder.length && amount; i++) {
    if (i > color) best = i;
    const count = amount + atlas.remainder[i]!;
    atlas.remainder[i] = count % 3;
    amount = Math.floor(count / 3);
    merges += amount;
  }
  return { merges, stars: amount, best };
}

export function ship(save: SaveData, world: World, pit: { wishStars: number }, dt: number, reserved = 0) {
  const tray = save.gemsToPlace;
  let room = Math.max(0, TRAY_MAX - reserved - tray.reduce((n, c) => n + c, 0));
  let delivered = 0;
  const arrivals = stepAtlas(save.atlas, world, save, dt, (color, count, boosted) => {
    const split = (!world.meadow || world.meadow.blue) && soilUnlocked(save, color) ? routeBatch(save.circuits, tray, color, room, count, boosted)
      : { tray: Math.min(room, count), blocked: Math.max(0, count - room) };
    const fit = Math.min(room, split.tray);
    tray[color]! += fit;
    room -= fit;
    const overflow = split.tray - fit;
    if (overflow) {
      const result = condense(save.atlas, color, overflow);
      pit.wishStars += result.stars + starsForMerges(save.gemMerges, save.gemMerges + result.merges);
      save.gemMerges += result.merges;
      if (result.best > save.bestGem) {
        pit.wishStars += result.best - Math.max(save.bestGem, color);
        save.bestGem = result.best;
      }
    }
    delivered += count - split.blocked;
    return count - split.blocked;
  });
  stepProjects(save.atlas, world, dt);
  connectGardens(save.atlas, world);
  const ready = !world.meadow || world.meadow.blue;
  const built = stepExpansion(save.expansion, save.circuits, world, dt);
  const running = ready && save.expansion.enabled && save.circuits.ground >= EXPANSION_GOAL;
  const paved = running && world.paving.plan.length ? stepPaving(world, save, dt) : 0;
  if (!running && world.paving.job) pausePaving(world);
  if (!world.paving.plan.length && !save.expansion.plan.length) save.expansion.enabled = false;
  return { arrivals, delivered, built, paved };
}
