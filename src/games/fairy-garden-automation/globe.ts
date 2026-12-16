// An elliptical square-to-disc projection keeps every grid tile reachable.
// Heights affect the painted terrain, never the footprint or the pick target.
import { circle, ellipse, star } from "./draw";
import type { ScreenPoint } from "./iso";
import { COLS, ROWS, MIN_TILE, tileAtIndex, type Pos } from "./world";

type Ctx = CanvasRenderingContext2D;
const CX = 390;
const CY = 300;
// Retain the same tile pitch when adding deep sea around the original garden.
export const GLOBE_RADIUS = (525 / 48) * COLS;
const R = GLOBE_RADIUS;

export function globePoint(x: number, y: number, _height = 0): ScreenPoint {
  const u = (2 * (x - MIN_TILE) + 1) / COLS - 1;
  const v = (2 * (y - MIN_TILE) + 1) / ROWS - 1;
  return {
    x: CX + R * u * Math.sqrt(Math.max(0, 1 - v * v / 2)),
    y: CY + R * v * Math.sqrt(Math.max(0, 1 - u * u / 2)),
  };
}

// Tile centers are stable even when the camera moves. Reuse them for
// viewport culling and both layers on each frame.
export const GLOBE_TILES = Array.from({ length: COLS * ROWS }, (_, i) => {
  const { x, y } = tileAtIndex(i);
  return { x, y, point: globePoint(x, y) };
});

export function globePick(x: number, y: number): Pos | null {
  const a = (x - CX) / R;
  const b = (y - CY) / R;
  const remaining = 1 - a * a - b * b;
  if (!Number.isFinite(remaining) || remaining < -1e-12) return null;
  // a²-b² = u²-v². Rationalize the smaller root to retain accuracy at the axes.
  const d = a * a - b * b;
  const root = Math.sqrt(Math.max(0, 4 * remaining + d * d));
  const u = 2 * a / Math.sqrt(2 + d + root);
  const v = 2 * b / Math.sqrt(2 - d + root);
  const cell = (value: number, size: number) =>
    MIN_TILE + Math.min(size - 1, Math.max(0, Math.floor((value + 1) * size / 2 + 1e-10)));
  return { x: cell(u, COLS), y: cell(v, ROWS) };
}

// Compute the corners and curved-edge controls once. Neighboring tiles use
// the exact same arc in reverse, including along the silhouette of the globe.
const corners = Array.from({ length: ROWS + 1 }, (_, y) =>
  Array.from({ length: COLS + 1 }, (_, x) => globePoint(x + MIN_TILE - 0.5, y + MIN_TILE - 0.5)));

function control(a: ScreenPoint, mid: ScreenPoint, b: ScreenPoint) {
  return { x: 2 * mid.x - (a.x + b.x) / 2, y: 2 * mid.y - (a.y + b.y) / 2 };
}
const across = corners.map((row, y) => row.slice(1).map((b, x) =>
  control(row[x]!, globePoint(x + MIN_TILE, y + MIN_TILE - 0.5), b)));
const down = corners.slice(1).map((row, y) => row.map((b, x) =>
  control(corners[y]![x]!, globePoint(x + MIN_TILE - 0.5, y + MIN_TILE), b)));

function edge(ctx: Ctx, c: ScreenPoint, end: ScreenPoint): void {
  ctx.quadraticCurveTo(c.x, c.y, end.x, end.y);
}

export function globePath(ctx: Ctx, x: number, y: number): void {
  x -= MIN_TILE;
  y -= MIN_TILE;
  const top = corners[y]!;
  const bottom = corners[y + 1]!;
  ctx.beginPath();
  ctx.moveTo(top[x]!.x, top[x]!.y);
  edge(ctx, across[y]![x]!, top[x + 1]!);
  edge(ctx, down[y]![x + 1]!, bottom[x + 1]!);
  edge(ctx, across[y + 1]![x]!, bottom[x]!);
  edge(ctx, down[y]![x]!, top[x]!);
  ctx.closePath();
}

function galaxy(ctx: Ctx, time: number): void {
  const sky = ctx.createLinearGradient(-200, -400, 620, 1120);
  sky.addColorStop(0, "#191d54");
  sky.addColorStop(0.4, "#543682");
  sky.addColorStop(0.65, "#2f326c");
  sky.addColorStop(1, "#171934");
  ctx.fillStyle = sky;
  // Preserve the sky beyond the planet on ultrawide and portrait screens.
  // The canvas clips this fill to the visible part of the map.
  ctx.fillRect(-16000, -16000, 32000, 32000);
  ctx.fillStyle = "#be8df81f";
  ctx.beginPath();
  ctx.moveTo(-1800, 830);
  ctx.bezierCurveTo(-740, -80, 495, 364, 2540, -1115);
  ctx.bezierCurveTo(1471, 130, -344, -220, -1800, 1189);
  ctx.fill();
  const span = 2 * R + 1901;
  for (let i = 1; i <= 800; i++) {
    const x = CX - span / 2 + (i * 719 + i * i * 29) % span;
    const y = CY - span / 2 + (i * 997 + i * i * 17) % span;
    if ((x - CX) ** 2 + (y - CY) ** 2 < R ** 2) continue;
    const pulse = Math.sin(i * 49 + 1.9 * time);
    ctx.fillStyle = i % 5 ? "#fff7ffbf" : "#ffc5eb";
    if (i % 12) {
      const size = 1.6 + (i % 3) + pulse;
      ctx.fillRect(x, y, size, size);
    } else {
      star(ctx, x, y, 7 + 3 * pulse, 4, 0.25);
      ctx.fill();
    }
  }
}

export function drawGlobe(ctx: Ctx, time: number): void {
  ctx.save();
  galaxy(ctx, time);
  ctx.translate(CX, CY);
  const air = ctx.createRadialGradient(0, 0, R, 0, 0, R + 88);
  air.addColorStop(0, "#beffff");
  air.addColorStop(0.09, "#81eaffd9");
  air.addColorStop(0.29, "#50abfa6b");
  air.addColorStop(1, "#64abff00");
  ctx.fillStyle = air;
  circle(ctx, 0, 0, R + 88);
  ctx.fill();

  // The lit side is near the starting garden. The outer limb is darker
  // than the sea at the equator, even when no land has been reclaimed.
  const ocean = ctx.createRadialGradient(-242, -248, 70, 0, 0, R);
  ocean.addColorStop(0, "#a2f0f2");
  ocean.addColorStop(0.55, "#59cee6");
  ocean.addColorStop(0.84, "#428cd2");
  ocean.addColorStop(0.97, "#3256a4");
  ocean.addColorStop(1, "#7dd6fc");
  ctx.fillStyle = ocean;
  circle(ctx, 0, 0, R);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = "#c8ffff21";
  ctx.beginPath();
  ctx.moveTo(-575, -87);
  ctx.bezierCurveTo(-163, 103, 87, -258, 552, -120);
  ctx.bezierCurveTo(48, -233, -96, 237, -575, -32);
  ctx.fill();
  ctx.lineCap = "round";
  ctx.lineWidth = 2;
  const width = 2 * R + 1;
  for (let i = 1; i <= 288; i++) {
    const x = (i * 331 + i * i * 17) % width - R + 3 * Math.cos(i + time);
    const y = (i * 293 + i * i * 71) % width - R;
    const pulse = Math.sin(i * 1.7 + time * 2);
    if (i % 7 === 0) {
      star(ctx, x, y, 4 + 3 * pulse, 4, 0.26);
      ctx.fillStyle = "#eaffffa6";
      ctx.fill();
    } else {
      ellipse(ctx, x, y, 5 + i % 12 + pulse * 2, 1.4, x * y * 0.000003);
      ctx.fillStyle = i % 4 === 0 ? "#0a62a93b" : "#b6faff52";
      ctx.fill();
    }
  }
  ctx.restore();
}
