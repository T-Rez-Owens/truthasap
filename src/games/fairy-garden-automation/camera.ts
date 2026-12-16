import type { ScreenPoint } from "./iso";

// Map space is fixed, including the height of terraces. Only the map layer
// moves. Pointer picking uses the exact inverse, leaving HUD and mine alone.
const CENTER = { x: 390, y: 300 };
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;

export class GardenCamera {
  zoom = 1;
  dx = 0;
  dy = 0;
  labels = true;

  toScreen(p: ScreenPoint): ScreenPoint {
    return { x: p.x * this.zoom + this.dx, y: p.y * this.zoom + this.dy };
  }

  toMap(p: ScreenPoint): ScreenPoint {
    return { x: (p.x - this.dx) / this.zoom, y: (p.y - this.dy) / this.zoom };
  }

  pan(dx: number, dy: number): void {
    // Keep the camera center within the map's projected bounds.
    const z = this.zoom;
    this.dx = Math.max(CENTER.x - 1140 * z, Math.min(CENTER.x + 360 * z, this.dx + dx));
    this.dy = Math.max(CENTER.y - 850 * z, Math.min(CENTER.y + 225 * z, this.dy + dy));
  }

  setZoom(scale: number, anchor = CENTER): void {
    const before = this.toMap(anchor);
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));
    const after = this.toScreen(before);
    this.pan(anchor.x - after.x, anchor.y - after.y);
  }

  centerOn(p: ScreenPoint, scale = this.zoom): void {
    this.zoom = scale;
    const screen = this.toScreen(p);
    this.pan(CENTER.x - screen.x, CENTER.y - screen.y);
  }

  reveal(p: ScreenPoint): void {
    const screen = this.toScreen(p);
    const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));
    this.pan(clamp(screen.x, 78, 710) - screen.x, clamp(screen.y, 155, 465) - screen.y);
  }
}
