import { LAST_ISLAND, PORTS } from "./atlas";
import { metalBoost } from "./meadow";
import { gemColor } from "./palette";
import type { World } from "./world";

const SECONDS_PER_LOAD = 10;
const LOADS_PER_BUBBLE = 3;

export interface Provision {
  enabled: boolean;
  progress: number; // Fraction of the current load, unpaid until delivery.
  cycles: number; // Keeps the vein and helium sequence intact across saves.
}

export function newProvision(): Provision {
  return { enabled: true, progress: 0, cycles: 0 };
}

export function parseProvision(raw: unknown): Provision {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return newProvision();
  const { enabled, progress, cycles } = raw as Partial<Provision>;
  return {
    enabled: enabled !== false,
    progress: typeof progress === "number" && progress >= 0 && progress < 1 ? progress : 0,
    cycles: typeof cycles === "number" && Number.isSafeInteger(cycles) && cycles >= 0 ? cycles : 0,
  };
}

// Each completed crossing adds its native seam, including a second Emerald
// seam at Copper Cay. Every unlocked color appears each rotation.
function veins(world: World): number[] {
  const colors = [0, 1, 3];
  for (let i = 0; i <= LAST_ISLAND; i++) {
    if (world.opened & (1 << i)) colors.push(PORTS[i]!.specialty);
  }
  return colors;
}

// Potential loads per minute. Supply the free dwarf levels after construction
// and town boosts, exactly as for the workshop.
export function minerRate(world: World, dwarfs: number): number {
  if (!world.meadow || !Number.isFinite(dwarfs) || dwarfs <= 0) return 0;
  return dwarfs * metalBoost(world.meadow) * (60 / SECONDS_PER_LOAD);
}

export function minerStatus(world: World, dwarfs: number, room = Infinity): string {
  const p = world.provision;
  if (!p.enabled) return "Mining paused. Dirt saved for the pigs.";
  const rate = minerRate(world, dwarfs);
  if (!world.meadow) return "This older garden has no mud pit for automatic mining.";
  if (!world.meadow.dirt) return "Dig in the mine to refill the pit with dirt.";
  if (!rate) return "Waiting for a free dwarf.";
  if (!world.picnic.food) return "Harvest grass to feed the dwarfs.";
  if (room < 1) return "Tray full. Launch a gem to keep mining.";
  const colors = veins(world);
  const next = gemColor(colors[p.cycles % colors.length]!).name;
  const bubble = (p.cycles + 1) % LOADS_PER_BUBBLE === 0 ? " + helium" : "";
  return `${Math.round(rate * 10) / 10} loads/min · ${Math.floor(p.progress * 100)}% to ${next}${bubble}`;
}

export function stepMiners(world: World, dt: number, dwarfs: number, room = Infinity) {
  const output = { gems: [] as number[], metal: 0, helium: 0 };
  const p = world.provision;
  if (!world.meadow || !p.enabled || !Number.isFinite(dt) || dt <= 0) return output;
  const capacity = Math.floor(Math.min(world.meadow.dirt, world.picnic.food, room));
  const rate = minerRate(world, dwarfs);
  if (!(capacity > 0) || !rate) return output;

  // Never bank time spent out of supplies or blocked by a full tray.
  const work = p.progress + dt * rate / 60;
  const loads = Math.min(capacity, Math.floor(work + 1e-9));
  p.progress = loads === capacity ? 0 : Math.max(0, work - loads);
  if (!loads) return output;

  world.meadow.dirt -= loads;
  world.picnic.food -= loads;
  const colors = veins(world);
  for (let i = 0; i < loads; i++) output.gems.push(colors[(p.cycles + i) % colors.length]!);
  output.metal = loads;
  output.helium = Math.floor(((p.cycles % LOADS_PER_BUBBLE) + loads) / LOADS_PER_BUBBLE);
  p.cycles += loads;
  return output;
}
