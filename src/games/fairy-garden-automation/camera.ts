import type { Facing, ScreenPoint } from "./iso";

// Orientation belongs to the camera. Saved tile positions, deliveries and
// the independent planning maps always use the same north-up coordinates.
const CENTER = { x: 390, y: 300 };
const QUARTER = Math.PI / 2;
const DIRECTIONS: Facing[] = ["ne", "se", "sw", "nw"];
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;
export const HOME_ZOOM = 1.45;

export class GardenCamera {
  zoom = 1;
  dx = 0;
  dy = 0;
  labels = true;
  private angle = 0;
  get bearing(): number { return this.angle; }
  private pending = 0;
  private cos = 1;
  private sin = 0;

  // Positions for the upright sprite pass, before zoom and pan.
  orient(p: ScreenPoint): ScreenPoint {
    const x = p.x - CENTER.x, y = p.y - CENTER.y;
    return {
      x: CENTER.x + x * this.cos - y * this.sin,
      y: CENTER.y + x * this.sin + y * this.cos,
    };
  }

  rotateSurface(ctx: CanvasRenderingContext2D): void {
    ctx.translate(CENTER.x, CENTER.y);
    ctx.rotate(this.angle);
    ctx.translate(-CENTER.x, -CENTER.y);
  }

  toScreen(p: ScreenPoint): ScreenPoint {
    const at = this.orient(p);
    return { x: at.x * this.zoom + this.dx, y: at.y * this.zoom + this.dy };
  }

  toMap(p: ScreenPoint): ScreenPoint {
    const x = (p.x - this.dx) / this.zoom - CENTER.x;
    const y = (p.y - this.dy) / this.zoom - CENTER.y;
    return {
      x: CENTER.x + x * this.cos + y * this.sin,
      y: CENTER.y - x * this.sin + y * this.cos,
    };
  }

  // Apply the nearest quarter-turn to the four arrow controls. These
  // mappings are inverses even halfway between two compass headings.
  screenFacing(facing: Facing): Facing {
    return DIRECTIONS[(DIRECTIONS.indexOf(facing) + Math.round(this.angle / QUARTER) + 4) % 4]!;
  }

  mapFacing(facing: Facing): Facing {
    return DIRECTIONS[(DIRECTIONS.indexOf(facing) - Math.round(this.angle / QUARTER) + 4) % 4]!;
  }

  pan(dx: number, dy: number): void {
    // A circular limit keeps the focused tile reachable through a full
    // rotation, even when spinning around a close-up of the outer coast.
    const x = this.dx + dx - (1 - this.zoom) * CENTER.x;
    const y = this.dy + dy - (1 - this.zoom) * CENTER.y;
    const scale = Math.min(1, 1800 * this.zoom / Math.max(1, Math.hypot(x, y)));
    this.dx = (1 - this.zoom) * CENTER.x + x * scale;
    this.dy = (1 - this.zoom) * CENTER.y + y * scale;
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

  // Include the actual coastline when opening an expanded save. Older
  // gardens can occupy only one quadrant of the new, larger ocean.
  fit(land: ScreenPoint[]): void {
    if (!land.length) return;
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const point of land) {
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x);
      bottom = Math.max(bottom, point.y);
    }
    const zoom = Math.max(MIN_ZOOM, Math.min(HOME_ZOOM, 526 / (right - left + 22), 518 / (bottom - top + 22)));
    this.centerOn({ x: (left + right) / 2, y: (top + bottom) / 2 }, zoom);
  }

  home(): void {
    this.angle = this.pending = this.sin = 0;
    this.cos = 1;
    this.centerOn(CENTER, HOME_ZOOM);
  }

  // A drag can stop anywhere. Each button press adds a 45° turn, eased
  // over several frames without moving the tile at the center of the view.
  turn(direction: number): void {
    this.pending += direction * QUARTER / 2;
  }

  spin(delta: number): void {
    this.pending = 0;
    const focus = this.toMap(CENTER);
    this.angle = (this.angle + delta) % (Math.PI * 2);
    this.cos = Math.cos(this.angle);
    this.sin = Math.sin(this.angle);
    this.centerOn(focus);
  }

  update(dt: number): void {
    if (!this.pending) return;
    const left = this.pending * Math.exp(-15 * dt);
    const next = Math.abs(left) < 0.001 ? 0 : left;
    this.spin(this.pending - next);
    this.pending = next;
  }

  reveal(p: ScreenPoint): void {
    const screen = this.toScreen(p);
    const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));
    this.pan(clamp(screen.x, 78, 710) - screen.x, clamp(screen.y, 155, 465) - screen.y);
  }
}
