// Isometric tile math: turning tile spots into screen spots and back.
// Tile (0, 0) is the top corner of the map. x runs down to the right and
// y runs down to the left, like the boards in classic grid tactics games.

export const TILE_W = 48;
export const TILE_H = 24;
// How far up one step of height lifts a tile, in pixels.
export const LIFT = 12;

export interface IsoView {
  // Screen spot of the top corner of tile (0, 0)'s top face, centered.
  ox: number;
  oy: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

// The center of a tile's top face. Works for in-between spots too, so
// things can slide smoothly from one tile to the next.
export function tileToScreen(view: IsoView, x: number, y: number, height = 0): ScreenPoint {
  return {
    x: view.ox + (x - y) * (TILE_W / 2),
    y: view.oy + (x + y) * (TILE_H / 2) + TILE_H / 2 - height * LIFT,
  };
}

// Whether a screen spot is inside the diamond top face of a tile.
export function insideTile(view: IsoView, x: number, y: number, height: number, sx: number, sy: number): boolean {
  const center = tileToScreen(view, x, y, height);
  const dx = Math.abs(sx - center.x) / (TILE_W / 2);
  const dy = Math.abs(sy - center.y) / (TILE_H / 2);
  return dx + dy <= 1;
}

// The tile under a screen spot. Tiles nearer the front are checked first,
// so a raised tile hides the ones behind it. Returns null off the map.
export function pickTile(
  view: IsoView,
  sx: number,
  sy: number,
  cols: number,
  rows: number,
  heightAt: (x: number, y: number) => number,
): { x: number; y: number } | null {
  for (let depth = cols + rows - 2; depth >= 0; depth -= 1) {
    for (let x = Math.min(cols - 1, depth); x >= 0; x -= 1) {
      const y = depth - x;
      if (y < 0 || y >= rows) continue;
      if (insideTile(view, x, y, heightAt(x, y), sx, sy)) return { x, y };
    }
  }
  return null;
}

export type Facing = "ne" | "se" | "sw" | "nw";

// Arrow keys move along the grid lines: up goes up and to the right on screen.
export const STEP: Record<Facing, { dx: number; dy: number }> = {
  ne: { dx: 0, dy: -1 },
  se: { dx: 1, dy: 0 },
  sw: { dx: 0, dy: 1 },
  nw: { dx: -1, dy: 0 },
};

export function facingFor(dx: number, dy: number): Facing {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "se" : "nw";
  return dy >= 0 ? "sw" : "ne";
}
