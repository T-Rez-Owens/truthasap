import type { World } from "./world";

export const UPGRADE_KEYS = ["width", "soil", "seeders", "workshop", "beds", "belts", "sunroot"] as const;
export type UpgradeKey = typeof UPGRADE_KEYS[number];
export type Upgrades = Record<UpgradeKey, number>;

type Cost = { metal: number; plans: number; wood: number };
export type UpgradeWallet = { metal: number; siegeHeat?: number };
interface Upgrade {
  name: string;
  description: string;
  costs: Cost[];
  effect: (level: number) => string;
}

export const BASE_FARM_LIMIT = 3;
export const BASE_BELT_SPEED = 3;
export const BASE_TRUCK_CAPACITY = 12;
const width = (level: number) => 1 + 2 * level;
const capacity = (level: number) => BASE_TRUCK_CAPACITY * (1 + level);
const speed = (level: number) => BASE_BELT_SPEED * (1 + level);
const extraSeats = (level: number) => 3 * level;
export const tillWidth = (world: World) => width(world.upgrades.width);
export const truckCapacity = (world: World) => capacity(world.upgrades.beds);
export const beltSpeed = (world: World) => speed(world.upgrades.belts);
export const workshopSeats = (world: World) => extraSeats(world.upgrades.workshop);
export const SUNROOT_HEATS = [1, 3, 5] as const;
const growthBonus = (rank: number) => 25 * rank;
const fireBonus = (rank: number) => 10 * rank;
export const sunrootGrowthRate = (rank: number) => 1 + growthBonus(rank) / 100;
export const sunrootFireRate = (rank: number) => 1 + fireBonus(rank) / 100;

const designs: Record<UpgradeKey, Upgrade> = {
  width: {
    name: "Wide tillers",
    description: "Each Tumble Tiller works a continuous row of wild plots in one pass.",
    costs: [{ metal: 6, plans: 1, wood: 3 }, { metal: 12, plans: 3, wood: 6 }],
    effect: level => `${width(level)} ${level ? "plots" : "plot"}`,
  },
  soil: {
    name: "Permanent soil",
    description: "Keep every harvested plot tilled. Till new and wild plots once.",
    costs: [{ metal: 20, plans: 8, wood: 12 }],
    effect: level => level ? "Stays tilled" : "Returns to wild",
  },
  seeders: {
    name: "Belt seeders",
    description: "Wired gem inserters plant tilled plots and feed crops within reach.",
    costs: [{ metal: 12, plans: 5, wood: 9 }],
    effect: level => level ? "Plant, feed & harvest" : "Harvest only",
  },
  workshop: {
    name: "Workshop expansion",
    description: "Print more of each farm machine and Dumpling Truck. Make room for more Emerald drivers.",
    costs: [{ metal: 16, plans: 5, wood: 6 }, { metal: 28, plans: 10, wood: 12 }],
    effect: level => `${BASE_FARM_LIMIT + level} per kind · ${1 + level} truck${level ? "s" : ""} · +${extraSeats(level)} driver slots`,
  },
  beds: {
    name: "Bigger truck beds",
    description: "Carry more gems per Dumpling Truck on manual and Auto trips.",
    costs: [{ metal: 8, plans: 2, wood: 6 }, { metal: 16, plans: 4, wood: 9 }],
    effect: level => `${capacity(level)} gems`,
  },
  belts: {
    name: "Faster belts",
    description: "Speed up both gem and freight belts and their inserters.",
    costs: [{ metal: 10, plans: 3, wood: 3 }, { metal: 20, plans: 6, wood: 6 }],
    effect: level => `${speed(level)} tiles/s`,
  },
  sunroot: {
    name: "Sunroot",
    description: "Grow grass faster and speed up siege flowers. Clear Heat 1, 3 and 5 in Area games → Scorch Bug Siege to unlock the three ranks.",
    costs: [{ metal: 3, plans: 1, wood: 2 }, { metal: 8, plans: 2, wood: 6 }, { metal: 15, plans: 3, wood: 10 }],
    effect: level => level ? `+${growthBonus(level)}% growth · +${fireBonus(level)}% fire rate` : "Standard",
  },
};

// Missing levels on earlier saves start at zero. Ignore unknown or invalid upgrades.
export function readUpgrades(raw?: unknown): Upgrades {
  const result: Upgrades = { width: 0, soil: 0, seeders: 0, workshop: 0, beds: 0, belts: 0, sunroot: 0 };
  if (raw && typeof raw === "object") {
    for (const key of UPGRADE_KEYS) {
      const level = (raw as Record<string, unknown>)[key];
      if (typeof level === "number" && Number.isSafeInteger(level) && level > 0) {
        result[key] = Math.min(level, designs[key].costs.length);
      }
    }
  }
  return result;
}

function requiredHeat(world: World, key: UpgradeKey) {
  return key === "sunroot" ? SUNROOT_HEATS[world.upgrades.sunroot] : undefined;
}

export function upgradeOffer(world: World, key: UpgradeKey) {
  const level = world.upgrades[key];
  const { name, description, costs, effect } = designs[key];
  const cost = costs[level];
  return {
    name, description, level, max: costs.length, effect: effect(level),
    requiredHeat: requiredHeat(world, key),
    next: cost ? effect(level + 1) : null, cost: cost ? { ...cost } : null,
  };
}

function affordable(world: World, wallet: UpgradeWallet, key: UpgradeKey) {
  if (world.meadow && !world.meadow.blue && key !== "sunroot") return null;
  const heat = requiredHeat(world, key);
  if (heat && (wallet.siegeHeat ?? 0) < heat) return null;
  const cost = designs[key].costs[world.upgrades[key]];
  return cost && wallet.metal >= cost.metal && world.plans >= cost.plans && world.wood >= cost.wood ? cost : null;
}

export function canUpgrade(world: World, wallet: UpgradeWallet, key: UpgradeKey): boolean {
  return affordable(world, wallet, key) !== null;
}

export function buyUpgrade(world: World, wallet: UpgradeWallet, key: UpgradeKey): boolean {
  const cost = affordable(world, wallet, key);
  if (!cost) return false;
  wallet.metal -= cost.metal;
  world.plans -= cost.plans;
  world.wood -= cost.wood;
  world.upgrades[key]++;
  return true;
}
