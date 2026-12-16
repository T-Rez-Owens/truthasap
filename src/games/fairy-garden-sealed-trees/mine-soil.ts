import type { DigState } from "./dig";
import type { Meadow } from "./meadow";

// Only unplaced dirt leaves the mine. Clearing the inventory makes
// manual transfer, finishing, a retry and exit safe in any order.
export function sendDirt(dig: Pick<DigState, "dirt">, pit: Meadow | null): number {
  if (!pit || !Number.isSafeInteger(dig.dirt) || dig.dirt <= 0) return 0;
  const load = dig.dirt;
  pit.dirt += load;
  dig.dirt = 0;
  return load;
}
