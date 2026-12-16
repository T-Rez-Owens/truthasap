// Shared names and colors for the Fairy Garden Sealed Trees game.

export interface GemColor {
  name: string;
  fill: string;
  light: string;
}

// The sparkle gem color ladder. Three touching gems of one color merge
// into one gem of the next color up. Three Rainbow gems make a wish star.
export const GEM_LADDER: readonly GemColor[] = [
  { name: "Pink", fill: "#ff8cc6", light: "#ffd9ee" },
  { name: "Peach", fill: "#ffab6b", light: "#ffe0c7" },
  { name: "Lemon", fill: "#ffd84a", light: "#fff4c2" },
  { name: "Emerald", fill: "#20cd83", light: "#cdf7e1" },
  { name: "Blue", fill: "#5cb8ff", light: "#cfeaff" },
  { name: "Lilac", fill: "#a985ff", light: "#e6dcff" },
  { name: "Rainbow", fill: "#ff7eb6", light: "#ffffff" },
];

export const TOP_GEM = GEM_LADDER.length - 1;

export const RAINBOW_STOPS: readonly string[] = [
  "#ff7a9c",
  "#ffb057",
  "#ffe25a",
  "#6fdc8c",
  "#5cb8ff",
  "#a985ff",
];

export function gemColor(level: number): GemColor {
  const clamped = Math.max(0, Math.min(TOP_GEM, Math.floor(level)));
  return GEM_LADDER[clamped] ?? { name: "Pink", fill: "#ff8cc6", light: "#ffd9ee" };
}

export type RegionId = "garden" | "emerald" | "muddy" | "mountain";
export type BalloonSpot = "mountain" | "emerald" | "muddy";

export const BALLOON_SPOTS: readonly BalloonSpot[] = ["mountain", "emerald", "muddy"];

export const REGION_NAMES: Record<RegionId, string> = {
  garden: "Fairy Garden",
  emerald: "Emerald Valley",
  muddy: "Mud Valley",
  mountain: "Dwarf Metal Mountain",
};

export const MONSTER_COLORS: readonly string[] = [
  "#ff8fab",
  "#7fcfff",
  "#a8ee7f",
  "#ffcf5c",
  "#c3a2ff",
  "#ff9f6e",
];

// Lighten (amount > 0) or darken (amount < 0) a #rrggbb color.
export function shade(hex: string, amount: number): string {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  if (Number.isNaN(value)) {
    return hex;
  }
  const channel = (shift: number): number => {
    const base = (value >> shift) & 0xff;
    const target = amount >= 0 ? 255 : 0;
    return Math.round(base + (target - base) * Math.min(1, Math.abs(amount)));
  };
  const r = channel(16);
  const g = channel(8);
  const b = channel(0);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
