import type { World } from "./world";

// Old saves can have real gems in transit. Keep those intact and reserve
// a distinct cargo code for bundles of grass. It is never a gem tier.
export const GRASS = -1;
export const MAX_CROP = 18;

export function unload(world: World, stack: number[], slots: number) {
  let food = 0;
  const gems: number[] = [];
  let keep = 0;
  for (const item of stack) {
    if (item === GRASS) food++;
    else if (gems.length < slots) gems.push(item);
    else stack[keep++] = item;
  }
  stack.length = keep;
  world.picnic.food += food;
  return { gems, food };
}
