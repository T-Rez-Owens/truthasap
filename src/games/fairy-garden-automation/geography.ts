import type { Pos, World } from "./world";

// One continuous surface. The original 48×48 plot remains intact, even
// when every corner of an older garden was already reclaimed.
export const ISLES: readonly Pos[] = [
  { x: 62, y: 8 }, { x: -48, y: 0 }, { x: -35, y: 62 }, { x: 8, y: -46 }, { x: 42, y: 62 },
];
export const ORIGINS: readonly Pos[] = [
  { x: 11, y: 8 }, { x: 3, y: 2 }, { x: 3, y: 10 }, { x: 8, y: 3 }, { x: 9, y: 9 },
];
// Walkable boarding points beside each landmark, separate from the
// building tile itself. Never join coasts for adjacency, belts or tilling.
export const STATIONS: readonly Pos[] = [
  { x: 10, y: 8 }, { x: 5, y: 5 }, { x: 4, y: 10 }, { x: 8, y: 3 }, { x: 9, y: 8 },
];

// Town services have the same relative positions on every shore.
// Shift the pool south one tile so both the beacon and first crop are clear.
export function townPoint(island: number, home: Pos): Pos {
  const p = ISLES[island];
  if (!p) return home;
  return { x: p.x + home.x - 8, y: p.y + home.y - 8 + Number(home.x === 9 && home.y === 9) };
}

export function regionIndex(x: number, y: number): number {
  if (x >= -16 && y >= -16 && x <= 31 && y <= 31) return -1;
  for (let i = 0; i < ISLES.length; i++) {
    const p = ISLES[i]!;
    if (x >= p.x - 24 && x < p.x + 24 && y >= p.y - 24 && y < p.y + 24) return i;
  }
  return -2;
}

export function isDarkOcean(x: number, y: number): boolean {
  return regionIndex(x, y) === -2;
}

export function buildableZone(world: Pick<World, "opened">, x: number, y: number): boolean {
  const i = regionIndex(x, y);
  return i === -1 || (i >= 0 && !!(world.opened & (1 << i)));
}

export function growthReserve(x: number, y: number): boolean {
  return (x >= 1 && x <= 2 && y === 10) || (x >= 0 && x <= 5 && y >= -3 && y < 0) || (x >= -3 && x <= 0 && y >= 10 && y <= 14);
}

export function landing(x: number, y: number): number {
  return ISLES.findIndex(p => p.x === x && p.y === y);
}

export function station(x: number, y: number): number {
  return STATIONS.findIndex(p => p.x === x && p.y === y);
}

export function crossing(from: Pos, to: Pos): number {
  const x = Math.round(from.x), y = Math.round(from.y);
  if (Math.abs(to.x - x) + Math.abs(to.y - y) <= 1) return -1;
  const port = station(x, y);
  if (port >= 0 && landing(to.x, to.y) === port) return port;
  const isle = landing(x, y);
  return isle >= 0 && station(to.x, to.y) === isle ? isle : -1;
}

// Freight waits at a real stop until the crossing completes. A diverted
// worker starts a new trip, never a partial walk across deep water.
export interface Passenger { aboard?: { route: number; to: Pos; left: number } }
export function transit(p: Pos & Passenger, to: Pos, dt: number): number | null {
  const route = crossing(p, to);
  if (route < 0) {
    delete p.aboard;
    return null;
  }
  if (p.aboard?.route !== route || p.aboard.to !== to) {
    p.aboard = { route, to, left: [3, 2, 2, 4, 1][route]! };
  }
  p.aboard.left -= dt;
  if (p.aboard.left > 0) return 0;
  const remaining = -p.aboard.left;
  delete p.aboard;
  p.x = to.x;
  p.y = to.y;
  return remaining;
}
