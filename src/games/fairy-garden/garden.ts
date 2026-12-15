// Growing the garden with wish stars. Each size pushes the hedge out,
// makes room for more friends and adds something new to play around.

export interface GardenBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface GardenStage {
  // Wish stars it costs to grow to this size (the first size is free).
  cost: number;
  // How many friends can live in the garden at this size.
  room: number;
  bounds: GardenBounds;
  // What appears when the garden grows to this size.
  adds: string;
}

export const GARDEN_STAGES: readonly GardenStage[] = [
  { cost: 0, room: 6, bounds: { left: 100, right: 260, top: 190, bottom: 305 }, adds: "" },
  { cost: 1, room: 10, bounds: { left: 82, right: 278, top: 180, bottom: 305 }, adds: "a lily pond" },
  { cost: 1, room: 14, bounds: { left: 66, right: 294, top: 170, bottom: 305 }, adds: "a flower arch" },
  { cost: 2, room: 18, bounds: { left: 50, right: 310, top: 160, bottom: 305 }, adds: "a tree swing" },
  { cost: 2, room: 22, bounds: { left: 36, right: 324, top: 150, bottom: 305 }, adds: "a toadstool cottage" },
  { cost: 3, room: 28, bounds: { left: 22, right: 338, top: 140, bottom: 305 }, adds: "a rainbow fountain" },
];

export const MAX_GARDEN_SIZE = GARDEN_STAGES.length - 1;

const FIRST_STAGE = GARDEN_STAGES[0] as GardenStage;

export function clampGardenSize(size: number): number {
  if (!Number.isFinite(size)) return 0;
  return Math.max(0, Math.min(MAX_GARDEN_SIZE, Math.floor(size)));
}

export function gardenStage(size: number): GardenStage {
  return GARDEN_STAGES[clampGardenSize(size)] ?? FIRST_STAGE;
}

export function gardenRoom(size: number): number {
  return gardenStage(size).room;
}

// Wish stars needed for the next size, or null when the garden is as big as it gets.
export function nextGrowCost(size: number): number | null {
  if (clampGardenSize(size) >= MAX_GARDEN_SIZE) return null;
  return gardenStage(size + 1).cost;
}

export interface GrowResult {
  grew: boolean;
  size: number;
  wishStars: number;
}

// Spend wish stars to grow one size. Nothing changes if there are not
// enough stars or the garden is already full size.
export function growGarden(size: number, wishStars: number): GrowResult {
  const current = clampGardenSize(size);
  const cost = nextGrowCost(current);
  if (cost === null || wishStars < cost) {
    return { grew: false, size: current, wishStars };
  }
  return { grew: true, size: current + 1, wishStars: wishStars - cost };
}

// The hedge while it is growing from one size to the next (t goes 0 to 1).
export function lerpBounds(from: GardenBounds, to: GardenBounds, t: number): GardenBounds {
  const k = Math.max(0, Math.min(1, t));
  const ease = 1 - Math.pow(1 - k, 3);
  const mix = (a: number, b: number): number => a + (b - a) * ease;
  return {
    left: mix(from.left, to.left),
    right: mix(from.right, to.right),
    top: mix(from.top, to.top),
    bottom: mix(from.bottom, to.bottom),
  };
}
