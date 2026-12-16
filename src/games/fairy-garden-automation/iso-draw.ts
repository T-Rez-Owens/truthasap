// Drawing the isometric map: tiles, buildings, crops, dig spots and the
// machines. Everything is drawn in code with simple shapes, like the rest
// of the game. Machines are built from little boxes so they can face any
// of the four grid directions.

import { circle, ellipse, roundRect, star } from "./draw";
import { drawGemStack } from "./freight-draw";
import { excavatorPose } from "./excavator";
import { STEP, TILE_H, TILE_W, LIFT, type Facing, type ScreenPoint } from "./iso";
import { GEM_LADDER, gemColor, shade } from "./palette";
import { findDesign, type MachineKind, type Terrain } from "./world";

type Ctx = CanvasRenderingContext2D;

const HALF_W = TILE_W / 2;
const HALF_H = TILE_H / 2;

// ---------- tiles ----------

const TERRAIN_COLORS: Record<Terrain, string> = {
  grass: "#a6e38f",
  mud: "#bf9468",
  water: "#8fd3ff",
  rock: "#b9b1cf",
  peak: "#d3cdea",
  road: "#d9b47a",
  field: "#9ed486",
  boulder: "#a6e38f",
  bramble: "#a6e38f",
  tree: "#a6e38f",
};

export const ROAD_COLORS: readonly string[] = ["#d9b47a", "#cbc3b4", "#bba894", "#aeb0bf", "#ffd65c"];

export function terrainColor(terrain: Terrain, x: number, y: number): string {
  const base = TERRAIN_COLORS[terrain];
  // A soft checker, so the grid is easy to read like a tactics board.
  return (x + y) % 2 === 0 ? base : shade(base, terrain === "water" ? 0.05 : -0.05);
}

function diamond(ctx: Ctx, p: ScreenPoint): void {
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - HALF_H);
  ctx.lineTo(p.x + HALF_W, p.y);
  ctx.lineTo(p.x, p.y + HALF_H);
  ctx.lineTo(p.x - HALF_W, p.y);
  ctx.closePath();
}

// A tile: its top face at height, and its two front sides down to the ground,
// plus a little earth under the map's front edges.
export function drawTileBlock(ctx: Ctx, p: ScreenPoint, height: number, top: string, edge: { right: boolean; left: boolean }): void {
  const drop = height * LIFT + (edge.left || edge.right ? 10 : 0);
  if (drop > 0) {
    const side = top === TERRAIN_COLORS.water ? "#8a6a4a" : height > 0 ? shade(top, -0.2) : "#b98d62";
    // Right front side.
    ctx.beginPath();
    ctx.moveTo(p.x + HALF_W, p.y);
    ctx.lineTo(p.x, p.y + HALF_H);
    ctx.lineTo(p.x, p.y + HALF_H + drop);
    ctx.lineTo(p.x + HALF_W, p.y + drop);
    ctx.closePath();
    ctx.fillStyle = shade(side, -0.08);
    ctx.fill();
    // Left front side.
    ctx.beginPath();
    ctx.moveTo(p.x - HALF_W, p.y);
    ctx.lineTo(p.x, p.y + HALF_H);
    ctx.lineTo(p.x, p.y + HALF_H + drop);
    ctx.lineTo(p.x - HALF_W, p.y + drop);
    ctx.closePath();
    ctx.fillStyle = shade(side, -0.22);
    ctx.fill();
  }
  diamond(ctx, p);
  ctx.fillStyle = top;
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 60, 110, 0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Little details painted on a tile's top face.
export function drawTileDetail(ctx: Ctx, terrain: Terrain, p: ScreenPoint, x: number, y: number, t: number, roadLevel: number): void {
  const seed = (x * 7 + y * 13) % 5;
  switch (terrain) {
    case "grass":
    case "boulder":
    case "bramble":
    case "tree":
      if (seed < 2) {
        ctx.fillStyle = ["#ff9ecf", "#ffd84a", "#ffffff", "#b79cff", "#7cc8ff"][(x + y) % 5] ?? "#ffffff";
        circle(ctx, p.x - 8 + seed * 9, p.y + 2 - seed * 2, 1.8);
        ctx.fill();
      }
      break;
    case "mud":
      ctx.fillStyle = "rgba(120, 80, 45, 0.35)";
      ellipse(ctx, p.x - 5 + seed * 3, p.y + 1, 7, 3);
      ctx.fill();
      break;
    case "water": {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
      ctx.lineWidth = 1.2;
      const wave = Math.sin(t * 2 + x + y) * 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 10 + wave, p.y);
      ctx.quadraticCurveTo(p.x - 5 + wave, p.y - 3, p.x + wave, p.y);
      ctx.stroke();
      break;
    }
    case "peak":
      ctx.fillStyle = "#ffffff";
      ellipse(ctx, p.x, p.y - 1, 12, 5);
      ctx.fill();
      break;
    case "rock":
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ellipse(ctx, p.x + 6 - seed * 2, p.y - 2, 5, 2);
      ctx.fill();
      break;
    case "road": {
      const color = ROAD_COLORS[roadLevel] ?? ROAD_COLORS[0] ?? "#d9b47a";
      ctx.save();
      diamond(ctx, p);
      ctx.clip();
      ctx.fillStyle = color;
      ctx.fillRect(p.x - HALF_W, p.y - HALF_H, TILE_W, TILE_H);
      if (roadLevel >= 2) {
        // Cobbles and stones: a little brick pattern.
        ctx.strokeStyle = shade(color, -0.18);
        ctx.lineWidth = 1;
        for (let i = -3; i <= 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(p.x + i * 8 - 12, p.y - 6);
          ctx.lineTo(p.x + i * 8 + 12, p.y + 6);
          ctx.stroke();
        }
      } else if (roadLevel === 1) {
        ctx.fillStyle = shade(color, -0.2);
        for (let i = 0; i < 6; i += 1) {
          circle(ctx, p.x - 12 + ((i * 11) % 24), p.y - 4 + ((i * 7) % 9), 1.2);
          ctx.fill();
        }
      }
      if (roadLevel >= 4) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + Math.sin(t * 3 + x) * 0.2})`;
        star(ctx, p.x + 6, p.y - 2, 3, 4, 0.4);
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    default:
      break;
  }
}

// The tile cursor: a bright, bouncing diamond outline, like in tactics games.
export function drawCursor(ctx: Ctx, p: ScreenPoint, t: number, color = "#ffffff"): void {
  const grow = 1 + Math.sin(t * 6) * 0.06;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(grow, grow);
  diamond(ctx, { x: 0, y: 0 });
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Corner brackets.
  ctx.strokeStyle = "#5b3b78";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

// A colored overlay on a tile: blue where a machine can drive, red where it can work.
export function drawTileTint(ctx: Ctx, p: ScreenPoint, fill: string, stroke: string): void {
  diamond(ctx, p);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ---------- nature ----------

export function drawTree(ctx: Ctx, p: ScreenPoint, t: number, seed: number, growth = 1): void {
  if (growth < 1) {
    // A new planting starts in a mound of earth. Keep the roots in one spot
    // while the canopy fills out and the grass grows over the mound.
    ctx.save();
    ctx.translate(p.x, p.y);
    const age = Math.max(0, growth);
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = "#9e6038";
    ellipse(ctx, 0, 0, 9, 4);
    ctx.fill();
    ctx.fillStyle = "#dc9e66";
    ellipse(ctx, 0, -1.2, 7, 2.6);
    ctx.fill();
    ctx.fillStyle = "#438b49";
    for (const sign of [-1, 1]) {
      ellipse(ctx, sign * 3, -3, 3.5, 1.5, -sign * 0.6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.scale(0.24 + 0.76 * age, 0.3 + 0.7 * age);
    ctx.translate(-p.x, -p.y);
  }
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#3b2b4f";
  ellipse(ctx, p.x + 3, p.y + 2, 14, 6);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#a8714a";
  ctx.fillRect(p.x - 3, p.y - 16, 6, 16);
  const sway = Math.sin(t * 1.5 + seed) * 1.2;
  const greens = ["#5fc77e", "#7fd98f", "#4fb86e"];
  [[0, -30, 13], [-8, -22, 10], [8, -23, 10], [0, -40, 9]].forEach(([ox, oy, r], index) => {
    ctx.fillStyle = greens[index % greens.length] ?? "#5fc77e";
    circle(ctx, p.x + (ox ?? 0) + sway, p.y + (oy ?? 0), r ?? 10);
    ctx.fill();
  });
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  circle(ctx, p.x - 4 + sway, p.y - 36, 4);
  ctx.fill();
  if (growth < 1) ctx.restore();
}

export function drawBoulder(ctx: Ctx, p: ScreenPoint): void {
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#3b2b4f";
  ellipse(ctx, p.x + 2, p.y + 2, 15, 6);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y + 2);
  ctx.quadraticCurveTo(p.x - 16, p.y - 14, p.x - 4, p.y - 18);
  ctx.quadraticCurveTo(p.x + 10, p.y - 22, p.x + 14, p.y - 6);
  ctx.quadraticCurveTo(p.x + 16, p.y + 3, p.x, p.y + 5);
  ctx.closePath();
  const fill = ctx.createLinearGradient(p.x - 14, p.y - 20, p.x + 14, p.y + 5);
  fill.addColorStop(0, "#d6d0e2");
  fill.addColorStop(1, "#8f879f");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "#6f6782";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
  ctx.beginPath();
  ctx.moveTo(p.x - 8, p.y - 12);
  ctx.lineTo(p.x - 2, p.y - 15);
  ctx.stroke();
}

export function drawBramble(ctx: Ctx, p: ScreenPoint, t: number): void {
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#3b2b4f";
  ellipse(ctx, p.x, p.y + 2, 14, 5);
  ctx.fill();
  ctx.restore();
  const wiggle = Math.sin(t * 2 + p.x) * 0.8;
  ctx.strokeStyle = "#6b4a7a";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI * (0.1 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + Math.cos(angle) * 8 + wiggle, p.y + Math.sin(angle) * 14, p.x + Math.cos(angle) * 14, p.y + Math.sin(angle) * 12);
    ctx.stroke();
  }
  ctx.fillStyle = "#7c9a52";
  circle(ctx, p.x - 5, p.y - 7, 5);
  ctx.fill();
  circle(ctx, p.x + 5, p.y - 9, 5);
  ctx.fill();
  ctx.fillStyle = "#c14d8f";
  for (const [ox, oy] of [[-7, -10], [3, -13], [8, -6], [-2, -5]] as const) {
    circle(ctx, p.x + ox, p.y + oy, 1.8);
    ctx.fill();
  }
}

// ---------- gem crops and dig spots ----------

export function drawFieldPlot(ctx: Ctx, p: ScreenPoint, stage: "wild" | "tilled" | "growing" | "ripe", grow: number, fed: boolean, t: number): void {
  if (stage === "wild") {
    ctx.strokeStyle = "#6fb85a";
    ctx.lineWidth = 1.4;
    for (const [ox, oy] of [[-9, 1], [-2, -3], [6, 2], [1, 4], [10, -1]] as const) {
      ctx.beginPath();
      ctx.moveTo(p.x + ox, p.y + oy);
      ctx.lineTo(p.x + ox - 1.5, p.y + oy - 5);
      ctx.moveTo(p.x + ox, p.y + oy);
      ctx.lineTo(p.x + ox + 1.5, p.y + oy - 4);
      ctx.stroke();
    }
    return;
  }
  // Tilled soil with furrows along the grid.
  ctx.save();
  diamond(ctx, p);
  ctx.clip();
  ctx.fillStyle = fed ? "#8f6440" : "#a5754b";
  ctx.fillRect(p.x - HALF_W, p.y - HALF_H, TILE_W, TILE_H);
  ctx.strokeStyle = fed ? "#6f4a2e" : "#8a5f3a";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(p.x - HALF_W + i * 10, p.y - HALF_H - 2);
    ctx.lineTo(p.x + i * 10 + 4, p.y + HALF_H + 2);
    ctx.stroke();
  }
  if (fed) {
    // Plant food: little blue drops.
    ctx.fillStyle = "#7cc8ff";
    for (const [ox, oy] of [[-10, -2], [8, 3], [-1, 5], [12, -3]] as const) {
      ellipse(ctx, p.x + ox, p.y + oy, 1.4, 2);
      ctx.fill();
    }
  }
  ctx.restore();
  if (stage === "tilled") return;
  // Little gem plants: green stems with a marble gem bud that swells as it grows.
  const level = fed ? 1 : 0;
  const color = gemColor(level);
  const spots: [number, number][] = [[-9, -1], [0, -4], [9, -1], [0, 3]];
  for (const [ox, oy] of spots) {
    const x = p.x + ox;
    const y = p.y + oy;
    const height = 4 + grow * 9;
    ctx.strokeStyle = "#3fa35c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - height);
    ctx.stroke();
    ctx.fillStyle = "#5fc77e";
    ellipse(ctx, x - 3, y - height * 0.45, 3, 1.5, -0.5);
    ctx.fill();
    ellipse(ctx, x + 3, y - height * 0.6, 3, 1.5, 0.5);
    ctx.fill();
    const r = stage === "ripe" ? 3.4 + Math.sin(t * 4 + ox) * 0.3 : 1 + grow * 2;
    const gem = ctx.createRadialGradient(x - r * 0.3, y - height - r * 0.3, r * 0.2, x, y - height, r);
    gem.addColorStop(0, color.light);
    gem.addColorStop(1, color.fill);
    ctx.fillStyle = gem;
    circle(ctx, x, y - height, r);
    ctx.fill();
    if (stage === "ripe") {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.6 + Math.sin(t * 5 + oy) * 0.3})`;
      star(ctx, x + r, y - height - r, 2.2, 4, 0.4);
      ctx.fill();
    }
  }
}

export function drawDigSpot(ctx: Ctx, p: ScreenPoint, size: 1 | 2, dug: number, t: number, digging: boolean): void {
  ctx.fillStyle = "#8a6038";
  ellipse(ctx, p.x, p.y + 1, 13, 5.5);
  ctx.fill();
  ctx.fillStyle = "#6f4a2a";
  ellipse(ctx, p.x, p.y + 1, 9, 3.5);
  ctx.fill();
  // Blueprint scrolls poking out of the mud.
  for (let i = 0; i < size; i += 1) {
    const sx = p.x - 4 + i * 8;
    const sy = p.y - 3 - i * 2 + Math.sin(t * 3 + i) * 0.6;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.5 + i * 0.4);
    ctx.fillStyle = "#4c8de0";
    roundRect(ctx, -3, -8, 6, 11, 1.5);
    ctx.fill();
    ctx.strokeStyle = "#d9ecff";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-1.5, -5);
    ctx.lineTo(1.5, -5);
    ctx.moveTo(-1.5, -2.5);
    ctx.lineTo(1.5, -2.5);
    ctx.stroke();
    ctx.restore();
  }
  // A little red X marks the spot.
  ctx.strokeStyle = "#e8453c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + 7, p.y - 1);
  ctx.lineTo(p.x + 12, p.y + 2);
  ctx.moveTo(p.x + 12, p.y - 1);
  ctx.lineTo(p.x + 7, p.y + 2);
  ctx.stroke();
  if (dug > 0) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 20, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, dug));
    ctx.stroke();
  }
  if (digging) {
    ctx.fillStyle = "#9a7048";
    for (let i = 0; i < 3; i += 1) {
      const k = (t * 2 + i / 3) % 1;
      circle(ctx, p.x - 6 + i * 6, p.y - 4 - Math.sin(k * Math.PI) * 10, 1.6);
      ctx.fill();
    }
  }
}

// ---------- boxes, for buildings and machines ----------

// A box on the map, measured in tiles from a ground spot. ox and oy move it
// along the grid, ax and ay are half its size, z0 and h are in pixels.
export function worldBox(
  ctx: Ctx,
  base: ScreenPoint,
  ox: number,
  oy: number,
  ax: number,
  ay: number,
  z0: number,
  h: number,
  color: string,
  scale = 1,
): void {
  const at = (wx: number, wy: number, z: number): [number, number] => [
    base.x + (wx - wy) * HALF_W * scale,
    base.y + (wx + wy) * HALF_H * scale - z * scale,
  ];
  const x0 = ox - ax;
  const x1 = ox + ax;
  const y0 = oy - ay;
  const y1 = oy + ay;
  const top = z0 + h;
  const face = (points: [number, number][], fill: string): void => {
    ctx.beginPath();
    points.forEach(([px, py], index) => {
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = shade(color, -0.45);
    ctx.lineWidth = 0.7;
    ctx.stroke();
  };
  if (h > 0) {
    face([at(x1, y0, z0), at(x1, y1, z0), at(x1, y1, top), at(x1, y0, top)], shade(color, -0.15));
    face([at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, top), at(x0, y1, top)], shade(color, -0.32));
  }
  face([at(x0, y0, top), at(x1, y0, top), at(x1, y1, top), at(x0, y1, top)], color);
}

interface Part {
  // Along the machine's forward direction and to its right, in tiles.
  u: number;
  v: number;
  hu: number;
  hv: number;
  z: number;
  h: number;
  color: string;
}

function partsInWorld(parts: Part[], facing: Facing): { ox: number; oy: number; ax: number; ay: number; z: number; h: number; color: string }[] {
  const f = STEP[facing];
  const fx = f.dx;
  const fy = f.dy;
  const rx = -fy;
  const ry = fx;
  return parts
    .map((part) => ({
      ox: part.u * fx + part.v * rx,
      oy: part.u * fy + part.v * ry,
      ax: Math.abs(fx) * part.hu + Math.abs(rx) * part.hv,
      ay: Math.abs(fy) * part.hu + Math.abs(ry) * part.hv,
      z: part.z,
      h: part.h,
      color: part.color,
    }))
    .sort((a, b) => a.ox + a.oy - (b.ox + b.oy) || a.z - b.z);
}

function toScreen(base: ScreenPoint, wx: number, wy: number, z: number, scale: number): ScreenPoint {
  return { x: base.x + (wx - wy) * HALF_W * scale, y: base.y + (wx + wy) * HALF_H * scale - z * scale };
}

// ---------- buildings ----------

export function drawWorkshop(ctx: Ctx, p: ScreenPoint, t: number, printing: { color: string; t: number } | null): void {
  worldBox(ctx, p, 0, 0, 0.42, 0.42, 0, 4, "#9fa6b2");
  worldBox(ctx, p, -0.12, -0.12, 0.3, 0.3, 4, 22, "#d8d2ea");
  // Pewter roof.
  worldBox(ctx, p, -0.12, -0.12, 0.34, 0.34, 26, 3, "#a7adb6");
  // The 3D printer: a frame with a moving nozzle over the print bed.
  worldBox(ctx, p, 0.22, 0.22, 0.2, 0.2, 4, 3, "#5b6170");
  const corners: [number, number][] = [[0.04, 0.04], [0.4, 0.04], [0.04, 0.4], [0.4, 0.4]];
  ctx.strokeStyle = "#6f7584";
  ctx.lineWidth = 2;
  for (const [cx, cy] of corners) {
    const a = toScreen(p, cx, cy, 7, 1);
    const b = toScreen(p, cx, cy, 30, 1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const slide = printing ? Math.sin(t * 6) * 0.12 : 0;
  const nozzle = toScreen(p, 0.22 + slide, 0.22 - slide, 26, 1);
  ctx.fillStyle = "#ff8fb8";
  roundRect(ctx, nozzle.x - 4, nozzle.y - 4, 8, 6, 2);
  ctx.fill();
  if (printing) {
    // The machine grows layer by layer in its own color.
    const bed = toScreen(p, 0.22, 0.22, 7, 1);
    const height = 4 + printing.t * 14;
    ctx.fillStyle = printing.color;
    ctx.globalAlpha = 0.85;
    roundRect(ctx, bed.x - 8, bed.y - height, 16, height, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.lineWidth = 1;
    for (let line = bed.y - 2; line > bed.y - height; line -= 3) {
      ctx.beginPath();
      ctx.moveTo(bed.x - 8, line);
      ctx.lineTo(bed.x + 8, line);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255, 220, 120, ${0.6 + Math.sin(t * 20) * 0.4})`;
    circle(ctx, nozzle.x, nozzle.y + 4, 2);
    ctx.fill();
  }
  // A gear sign.
  const sign = toScreen(p, -0.12, 0.2, 18, 1);
  ctx.fillStyle = "#ffd25c";
  star(ctx, sign.x, sign.y, 5, 8, 0.7);
  ctx.fill();
  ctx.fillStyle = "#c9932a";
  circle(ctx, sign.x, sign.y, 1.8);
  ctx.fill();
}

export function drawMineDoor(ctx: Ctx, p: ScreenPoint, t: number): void {
  // A rocky hill with a wooden doorway.
  ctx.beginPath();
  ctx.moveTo(p.x - 22, p.y + 4);
  ctx.quadraticCurveTo(p.x - 20, p.y - 34, p.x, p.y - 38);
  ctx.quadraticCurveTo(p.x + 20, p.y - 34, p.x + 22, p.y + 4);
  ctx.closePath();
  const rock = ctx.createLinearGradient(p.x, p.y - 38, p.x, p.y + 4);
  rock.addColorStop(0, "#c9c1e0");
  rock.addColorStop(1, "#8f86a8");
  ctx.fillStyle = rock;
  ctx.fill();
  ctx.fillStyle = "#3d2f4d";
  ctx.beginPath();
  ctx.moveTo(p.x - 9, p.y + 4);
  ctx.lineTo(p.x - 9, p.y - 12);
  ctx.quadraticCurveTo(p.x, p.y - 22, p.x + 9, p.y - 12);
  ctx.lineTo(p.x + 9, p.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#a8714a";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = "#7a6a60";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y + 4);
  ctx.lineTo(p.x - 3, p.y + 12);
  ctx.moveTo(p.x + 5, p.y + 4);
  ctx.lineTo(p.x + 7, p.y + 12);
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 220, 120, ${0.7 + Math.sin(t * 3) * 0.2})`;
  circle(ctx, p.x + 13, p.y - 16, 3);
  ctx.fill();
  ctx.fillStyle = "#a9a3b8";
  for (const [ox, oy] of [[-15, -6], [14, -2], [-6, -28]] as const) {
    circle(ctx, p.x + ox, p.y + oy, 2.2);
    ctx.fill();
  }
}

export function drawShed(ctx: Ctx, p: ScreenPoint, waiting: number): void {
  worldBox(ctx, p, 0, 0, 0.3, 0.3, 0, 18, "#c98b5a");
  // Roof.
  const a = toScreen(p, -0.36, -0.36, 18, 1);
  const b = toScreen(p, 0.36, -0.36, 18, 1);
  const c = toScreen(p, 0.36, 0.36, 18, 1);
  const d = toScreen(p, -0.36, 0.36, 18, 1);
  const peak = toScreen(p, 0, 0, 32, 1);
  ctx.fillStyle = "#8f5a38";
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(peak.x, peak.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a86f44";
  ctx.beginPath();
  ctx.moveTo(d.x, d.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(peak.x, peak.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#6f4a2a";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(peak.x, peak.y);
  ctx.stroke();
  // A blueprint pinned on the door.
  const door = toScreen(p, 0, 0.3, 9, 1);
  ctx.fillStyle = "#4c8de0";
  roundRect(ctx, door.x - 5, door.y - 6, 10, 9, 1.5);
  ctx.fill();
  ctx.strokeStyle = "#d9ecff";
  ctx.lineWidth = 0.8;
  ctx.strokeRect(door.x - 3, door.y - 4, 6, 5);
  for (let i = 0; i < Math.min(4, waiting); i += 1) {
    const s = toScreen(p, 0.34, -0.2 + i * 0.13, 2, 1);
    ctx.fillStyle = "#4c8de0";
    roundRect(ctx, s.x - 2.5, s.y - 7, 5, 8, 1.2);
    ctx.fill();
  }
}

export function drawGarage(ctx: Ctx, p: ScreenPoint): void {
  worldBox(ctx, p, 0, 0, 0.42, 0.4, 0, 22, "#f1e6ff");
  worldBox(ctx, p, 0, 0, 0.46, 0.44, 22, 3, "#b79cff");
  // Striped roll-up door on the front-right side.
  for (let i = 0; i < 5; i += 1) {
    const a = toScreen(p, 0.43, -0.25, 2 + i * 3.4, 1);
    const b = toScreen(p, 0.43, 0.25, 2 + i * 3.4, 1);
    ctx.strokeStyle = i % 2 === 0 ? "#ffd23f" : "#5b3b78";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const sign = toScreen(p, 0, 0.42, 16, 1);
  ctx.fillStyle = "#ffd23f";
  roundRect(ctx, sign.x - 7, sign.y - 4, 14, 7, 2);
  ctx.fill();
}

export function drawPitFountain(ctx: Ctx, p: ScreenPoint, t: number): void {
  ctx.fillStyle = "#e7c7f5";
  ellipse(ctx, p.x, p.y, 21, 10);
  ctx.fill();
  ctx.fillStyle = "#bfe6ff";
  ellipse(ctx, p.x, p.y - 1, 16, 7);
  ctx.fill();
  for (let i = 0; i < 6; i += 1) {
    const angle = t * 0.6 + i;
    const x = p.x + Math.cos(angle) * 9;
    const y = p.y - 1 + Math.sin(angle) * 3.5;
    const color = GEM_LADDER[i % GEM_LADDER.length]?.fill ?? "#ff8cc6";
    ctx.fillStyle = color;
    circle(ctx, x, y, 2.6);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.6 + Math.sin(t * 4) * 0.3})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 2);
  ctx.quadraticCurveTo(p.x - 3, p.y - 16, p.x - 8, p.y - 6);
  ctx.moveTo(p.x, p.y - 2);
  ctx.quadraticCurveTo(p.x + 3, p.y - 16, p.x + 8, p.y - 6);
  ctx.stroke();
}

export function drawShopStall(ctx: Ctx, p: ScreenPoint): void {
  worldBox(ctx, p, 0, 0, 0.36, 0.3, 0, 10, "#fff6e9");
  // Posts.
  ctx.strokeStyle = "#c98b5a";
  ctx.lineWidth = 2;
  for (const [cx, cy] of [[-0.34, 0.28], [0.34, 0.28], [0.34, -0.28]] as const) {
    const a = toScreen(p, cx, cy, 10, 1);
    const b = toScreen(p, cx, cy, 26, 1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Striped awning.
  for (let i = 0; i < 6; i += 1) {
    const u0 = -0.4 + i * (0.8 / 6);
    const u1 = u0 + 0.8 / 6;
    const a = toScreen(p, u0, -0.34, 28, 1);
    const b = toScreen(p, u1, -0.34, 28, 1);
    const c = toScreen(p, u1, 0.38, 22, 1);
    const d = toScreen(p, u0, 0.38, 22, 1);
    ctx.fillStyle = i % 2 === 0 ? "#ff9ecf" : "#ffffff";
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }
  const gem = toScreen(p, 0.1, 0.1, 12, 1);
  ctx.fillStyle = "#ffd84a";
  star(ctx, gem.x, gem.y - 3, 4, 5, 0.5);
  ctx.fill();
}

// ---------- the blueprint cart ----------

export function drawCart(ctx: Ctx, p: ScreenPoint, t: number, load: number): void {
  const bump = Math.abs(Math.sin(t * 10)) * 1.2;
  ctx.save();
  ctx.translate(0, -bump);
  worldBox(ctx, p, 0, 0, 0.2, 0.15, 4, 7, "#c98b5a");
  for (let i = 0; i < Math.min(4, load); i += 1) {
    const s = toScreen(p, -0.1 + i * 0.07, 0, 12, 1);
    ctx.fillStyle = "#4c8de0";
    roundRect(ctx, s.x - 2, s.y - 6, 4, 7, 1);
    ctx.fill();
  }
  ctx.restore();
  for (const [wx, wy] of [[-0.12, 0.17], [0.12, 0.17]] as const) {
    const s = toScreen(p, wx, wy, 3, 1);
    ctx.fillStyle = "#5b3b38";
    circle(ctx, s.x, s.y, 3);
    ctx.fill();
  }
}

// ---------- machines ----------

const DARK = "#4a4458";
const TIRE = "#3a3346";

function wheel(ctx: Ctx, base: ScreenPoint, facing: Facing, u: number, v: number, r: number, scale: number): void {
  const f = STEP[facing];
  const wx = u * f.dx - v * f.dy;
  const wy = u * f.dy + v * f.dx;
  const s = toScreen(base, wx, wy, r, scale);
  ctx.fillStyle = TIRE;
  ellipse(ctx, s.x, s.y, r * scale * 1.05, r * scale);
  ctx.fill();
  ctx.fillStyle = "#cfc8e0";
  circle(ctx, s.x, s.y, r * scale * 0.35);
  ctx.fill();
}

function drawLoggingBed(ctx: Ctx, base: ScreenPoint, facing: Facing, t: number, look: MachineLook): void {
  const { dx, dy } = STEP[facing];
  const s = look.scale;
  const at = (u: number, v: number, z: number) => toScreen(base, u * dx - v * dy, u * dy + v * dx, z, s);
  const near = dx - dy;
  const rearVisible = dx + dy < 0;
  const posts = (v: number) => {
    for (const u of [-0.39, 0]) {
      const p = at(u, v, 7);
      ctx.fillStyle = DARK;
      ctx.fillRect(p.x - 1.2 * s, p.y - 11 * s, 2.4 * s, 11 * s);
      ctx.fillStyle = "#ffbe49";
      ctx.fillRect(p.x - 1.2 * s, p.y - 11 * s, 2.4 * s, 3 * s);
    }
  };
  ctx.save();
  worldBox(ctx, base, -0.19 * dx, -0.19 * dy, dx ? 0.3 : 0.22, dy ? 0.3 : 0.22, 5, 4, "#705566", s);
  posts(-near * 0.21);
  ctx.lineCap = "round";
  // Two trunks on the flatbed, one nestled on top. Face the cut ends toward
  // the viewer so the rings stay visible from either end of the truck.
  for (let i = 0; i < Math.min(3, look.cargo); i += 1) {
    const v = i === 2 ? 0 : near * (i === 0 ? -0.12 : 0.12);
    const z = i === 2 ? 17.5 : 12;
    const rear = at(-0.59, v, z);
    const front = at(0.04, v, z);
    const end = rearVisible ? rear : front;
    const bark = (width: number, color: string, lift = 0) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * s;
      ctx.beginPath();
      ctx.moveTo(rear.x, rear.y - lift * s);
      ctx.lineTo(front.x, front.y - lift * s);
      ctx.stroke();
    };
    bark(6.6, "#6b3826");
    bark(5.2, "#b66539");
    bark(1.2, "#eda160", 1.4);
    ctx.fillStyle = "#ffdb8d";
    ellipse(ctx, end.x, end.y, 2.3 * s, 2.8 * s);
    ctx.fill();
    ctx.fillStyle = "#b66539";
    circle(ctx, end.x, end.y, 1.1 * s);
    ctx.fill();
  }
  posts(near * 0.21);
  if (look.working) {
    for (let i = 0; i < 5; i += 1) {
      const k = (t * 1.3 + i / 5) % 1;
      const p = at(-0.2 + Math.sin(i * 4) * 0.31, 0, 16 + 18 * k);
      ctx.globalAlpha = 1 - k;
      if (look.cargo) {
        ctx.fillStyle = "#fff1a2";
        star(ctx, p.x, p.y, 3 * s, 4, 0.4);
      } else {
        ctx.fillStyle = i % 2 ? "#82dc4e" : "#389d56";
        ellipse(ctx, p.x, p.y, 3 * s, 1.6 * s, k * 6 + i);
      }
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBucket(ctx: Ctx, color: string, soil: number): void {
  if (soil > 0) {
    ctx.fillStyle = "#895334";
    ellipse(ctx, -4, 4.8, 3.4 * soil, 3.2 * soil);
    ctx.fill();
    ctx.fillStyle = "#bd8052";
    circle(ctx, -5.4, 4 - soil, 1.6 * soil);
    ctx.fill();
  }
  // A curved steel shell with a cutting lip and a polished outside edge.
  ctx.fillStyle = color;
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1.5, -1);
  ctx.quadraticCurveTo(5, -1, 5, 4);
  ctx.quadraticCurveTo(5, 9, -1, 8);
  ctx.lineTo(-6, 6.5);
  ctx.lineTo(-7, 5);
  ctx.lineTo(-2, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = shade(color, 0.65);
  ctx.beginPath();
  ctx.moveTo(2, 1.5);
  ctx.quadraticCurveTo(5, 5.8, 1, 6.6);
  ctx.stroke();
}

// Soil bursts from the cut, then drops from the tipped bucket. Keep the arcs
// anchored to the ground even as the bucket swings away.
function drawSoil(ctx: Ctx, phase: number, mane?: string[]): void {
  const spill = phase >= 0.75;
  const start = spill ? 0.75 : 0.3;
  if (phase <= start || phase >= start + 0.25) return;
  ctx.save();
  for (let i = 0; i < 7; i += 1) {
    const t = (phase - start - (i % 3) * 0.015) / 0.22;
    if (t <= 0 || t >= 1) continue;
    const x = spill ? 4.5 + (i - 3) * 2 * t : (i - 3) * 4 * t;
    const y = spill ? -15 * (1 - t * t) : -(26 + (i % 3) * 12) * t * (1 - t);
    ctx.globalAlpha = Math.min(1, (1 - t) * 4);
    if (mane && i % 2 === 0) {
      ctx.fillStyle = mane[i % mane.length] ?? "#ffffff";
      star(ctx, x, y, 2.6, 4, 0.4);
    } else {
      ctx.fillStyle = i % 2 === 0 ? "#c08051" : "#794129";
      circle(ctx, x, y, 1.1 + (i % 3) * 0.4);
    }
    ctx.fill();
  }
  ctx.restore();
}

function drawArm(ctx: Ctx, base: ScreenPoint, facing: Facing, look: MachineLook, color: string, scoopColor: string, mane?: string[]) {
  const s = look.scale;
  const { shoulder, elbow, pin, ground, side, angle, soil } = excavatorPose(base, facing, s, look.digPhase, look.digTarget);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const link = (a: ScreenPoint, b: ScreenPoint, width: number, fill: string) => {
    ctx.strokeStyle = fill;
    ctx.lineWidth = width * s;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  link(shoulder, elbow, 6, DARK);
  link(shoulder, elbow, 4.4, color);
  link(elbow, pin, 3.4, DARK);
  link(elbow, pin, 2, "#cfe2f2");
  const sleeve = { x: elbow.x + (pin.x - elbow.x) * 0.58, y: elbow.y + (pin.y - elbow.y) * 0.58 };
  link(elbow, sleeve, 5, DARK);
  link(elbow, sleeve, 3.5, color);
  ctx.save();
  ctx.translate(pin.x, pin.y);
  ctx.scale(side * s, s);
  ctx.rotate(angle);
  drawBucket(ctx, scoopColor, soil);
  ctx.restore();
  for (const joint of [shoulder, elbow, pin]) {
    ctx.fillStyle = DARK;
    circle(ctx, joint.x, joint.y, 2.3 * s);
    ctx.fill();
    ctx.fillStyle = "#f5edff";
    circle(ctx, joint.x, joint.y, 1.1 * s);
    ctx.fill();
  }
  if (look.digPhase !== undefined) {
    ctx.translate(ground.x, ground.y);
    ctx.scale(side * s, s);
    drawSoil(ctx, look.digPhase, mane);
  }
  ctx.restore();
  return { shoulder, elbow, side };
}

export interface MachineLook {
  working: boolean;
  // One dig cycle in [0, 1]. Omit for parked machines and collection icons.
  digPhase?: number;
  digTarget?: ScreenPoint;
  // How full a truck is, to show blueprint pieces in its bed.
  cargo: number;
  gems?: number[];
  // A friend drawn sitting at the wheel.
  driver: ((x: number, y: number, size: number) => void) | null;
  selected: boolean;
  scale: number;
}

// Draw a machine standing on ground spot p, facing one of the four grid directions.
export function drawMachine(ctx: Ctx, kind: MachineKind, p: ScreenPoint, facing: Facing, t: number, look: MachineLook): void {
  const s = look.scale;
  const color = findDesign(kind).color;
  const shake = look.working && kind !== "digger" && kind !== "unicorn" ? Math.sin(t * 40) * 0.6 * s : 0;
  const base = { x: p.x, y: p.y + shake };

  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#3b2b4f";
  ellipse(ctx, p.x, p.y + 2 * s, 18 * s, 8 * s);
  ctx.fill();
  ctx.restore();
  if (look.selected) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ellipse(ctx, p.x, p.y + 1 * s, 20 * s, 9 * s);
    ctx.stroke();
  }

  const parts: Part[] = [];
  let seat: { u: number; v: number; z: number } = { u: -0.05, v: 0, z: 16 };
  const tracks = kind === "dozer" || kind === "digger" || kind === "unicorn";
  const back: (() => void)[] = [];
  const front: (() => void)[] = [];
  const armLayer = facing === "nw" || facing === "ne" ? back : front;

  if (!tracks) {
    // Wheels on the far side are drawn first.
    back.push(() => {
      const f = STEP[facing];
      const order: [number, number][] = [[0.22, -0.2], [-0.22, -0.2], [0.22, 0.2], [-0.22, 0.2]];
      order
        .map(([u, v]) => ({ u, v, depth: u * f.dx - v * f.dy + (u * f.dy + v * f.dx) }))
        .sort((a, b) => a.depth - b.depth)
        .slice(0, 2)
        .forEach((spot) => wheel(ctx, base, facing, spot.u, spot.v, kind === "truck" ? 4.5 : 4, s));
    });
    front.push(() => {
      const f = STEP[facing];
      const order: [number, number][] = [[0.22, -0.2], [-0.22, -0.2], [0.22, 0.2], [-0.22, 0.2]];
      order
        .map(([u, v]) => ({ u, v, depth: u * f.dx - v * f.dy + (u * f.dy + v * f.dx) }))
        .sort((a, b) => a.depth - b.depth)
        .slice(2)
        .forEach((spot) => wheel(ctx, base, facing, spot.u, spot.v, kind === "truck" ? 4.5 : 4, s));
    });
  }

  switch (kind) {
    case "tiller":
      parts.push({ u: -0.04, v: 0, hu: 0.2, hv: 0.16, z: 4, h: 8, color });
      parts.push({ u: -0.14, v: 0, hu: 0.07, hv: 0.1, z: 12, h: 3, color: DARK });
      // Spinning tines out front.
      for (let i = -2; i <= 2; i += 1) {
        const spin = look.working ? Math.sin(t * 30 + i) * 2 : 0;
        parts.push({ u: 0.32, v: i * 0.07, hu: 0.03, hv: 0.02, z: 1 + spin, h: 7, color: "#8f87a0" });
      }
      parts.push({ u: 0.3, v: 0, hu: 0.05, hv: 0.2, z: 7, h: 2, color: shade(color, -0.25) });
      seat = { u: -0.14, v: 0, z: 15 };
      break;
    case "spreader":
      parts.push({ u: 0.1, v: 0, hu: 0.16, hv: 0.16, z: 4, h: 8, color });
      parts.push({ u: -0.14, v: 0, hu: 0.14, hv: 0.18, z: 4, h: 18, color: shade(color, 0.35) });
      parts.push({ u: -0.14, v: 0, hu: 0.11, hv: 0.15, z: 22, h: 1, color: "#a5754b" });
      seat = { u: 0.12, v: 0, z: 13 };
      break;
    case "harvester":
      parts.push({ u: -0.06, v: 0, hu: 0.2, hv: 0.17, z: 4, h: 10, color });
      parts.push({ u: -0.18, v: 0, hu: 0.1, hv: 0.14, z: 14, h: 8, color: shade(color, 0.3) });
      // The reel out front, turning.
      parts.push({ u: 0.32, v: 0, hu: 0.07, hv: 0.26, z: 2, h: 9, color: "#ffd84a" });
      seat = { u: 0.04, v: 0, z: 15 };
      break;
    case "dozer":
      parts.push({ u: 0, v: -0.18, hu: 0.26, hv: 0.07, z: 0, h: 7, color: TIRE });
      parts.push({ u: 0, v: 0.18, hu: 0.26, hv: 0.07, z: 0, h: 7, color: TIRE });
      parts.push({ u: -0.04, v: 0, hu: 0.2, hv: 0.14, z: 6, h: 8, color });
      parts.push({ u: -0.1, v: 0, hu: 0.11, hv: 0.12, z: 14, h: 13, color: shade(color, 0.25) });
      parts.push({ u: -0.1, v: 0, hu: 0.13, hv: 0.14, z: 27, h: 2, color: shade(color, -0.2) });
      // The big blade.
      parts.push({ u: 0.36, v: 0, hu: 0.04, hv: 0.3, z: look.working ? 1 : 2, h: 12, color: "#b9b1cf" });
      seat = { u: -0.1, v: 0, z: 18 };
      break;
    case "digger":
      parts.push({ u: -0.04, v: -0.18, hu: 0.24, hv: 0.07, z: 0, h: 7, color: TIRE });
      parts.push({ u: -0.04, v: 0.18, hu: 0.24, hv: 0.07, z: 0, h: 7, color: TIRE });
      parts.push({ u: -0.06, v: 0, hu: 0.2, hv: 0.15, z: 6, h: 8, color });
      parts.push({ u: -0.12, v: -0.04, hu: 0.1, hv: 0.1, z: 14, h: 13, color: shade(color, 0.25) });
      parts.push({ u: -0.12, v: -0.04, hu: 0.12, hv: 0.12, z: 27, h: 2, color: shade(color, -0.2) });
      seat = { u: -0.12, v: -0.04, z: 18 };
      armLayer.push(() => drawArm(ctx, base, facing, look, color, "#8f87a0"));
      break;
    case "unicorn": {
      // A pearly excavator with a pink cab, a rainbow mane and a golden horn.
      parts.push({ u: -0.04, v: -0.18, hu: 0.24, hv: 0.07, z: 0, h: 7, color: "#8b6fb8" });
      parts.push({ u: -0.04, v: 0.18, hu: 0.24, hv: 0.07, z: 0, h: 7, color: "#8b6fb8" });
      parts.push({ u: -0.06, v: 0, hu: 0.2, hv: 0.15, z: 6, h: 8, color });
      parts.push({ u: -0.12, v: -0.04, hu: 0.1, hv: 0.1, z: 14, h: 13, color: "#ffb8dc" });
      parts.push({ u: -0.12, v: -0.04, hu: 0.12, hv: 0.12, z: 27, h: 2, color: "#ff8cc6" });
      const mane = ["#ff6b8a", "#ffb84d", "#ffe45c", "#6fdc8c", "#6fb8ff", "#b48cff"];
      mane.forEach((stripe, i) => {
        parts.push({ u: -0.24, v: -0.13 + i * 0.035, hu: 0.02, hv: 0.018, z: 15, h: 13 - Math.abs(i - 2.5) * 1.5, color: stripe });
      });
      seat = { u: -0.12, v: -0.04, z: 18 };
      armLayer.push(() => {
        const { shoulder, elbow, side } = drawArm(ctx, base, facing, look, "#fdf4ff", "#ffd44d", mane);
        // A rainbow mane down the boom, and a unicorn head at its bend.
        ctx.lineCap = "round";
        ctx.lineWidth = 1.6 * s;
        mane.forEach((stripe, i) => {
          const k = (i + 0.5) / mane.length;
          const px = shoulder.x + (elbow.x - shoulder.x) * k;
          const py = shoulder.y + (elbow.y - shoulder.y) * k;
          ctx.strokeStyle = stripe;
          ctx.beginPath();
          ctx.moveTo(px, py - 2 * s);
          ctx.lineTo(px - side * 2.5 * s, py - 5.5 * s);
          ctx.stroke();
        });
        const hx = elbow.x;
        const hy = elbow.y - 3 * s;
        ctx.fillStyle = "#fdf4ff";
        ctx.strokeStyle = "#b99ad6";
        ctx.lineWidth = 1;
        ellipse(ctx, hx, hy, 5.5 * s, 4.6 * s);
        ctx.fill();
        ctx.stroke();
        ellipse(ctx, hx + side * 4.6 * s, hy + 1.6 * s, 3.4 * s, 2.6 * s);
        ctx.fillStyle = "#ffc9e3";
        ctx.fill();
        ctx.stroke();
        // Ear.
        ctx.beginPath();
        ctx.moveTo(hx - side * 2.5 * s, hy - 3.5 * s);
        ctx.lineTo(hx - side * 1.2 * s, hy - 8 * s);
        ctx.lineTo(hx + side * 0.2 * s, hy - 4 * s);
        ctx.closePath();
        ctx.fillStyle = "#fdf4ff";
        ctx.fill();
        ctx.stroke();
        // Golden horn with its spiral.
        const hornX = hx + side * 1.8 * s;
        const hornY = hy - 3.8 * s;
        ctx.beginPath();
        ctx.moveTo(hornX - 1.8 * s, hornY);
        ctx.lineTo(hornX + 1.8 * s, hornY);
        ctx.lineTo(hornX + side * 2.5 * s, hornY - 10 * s);
        ctx.closePath();
        ctx.fillStyle = "#ffd44d";
        ctx.fill();
        ctx.strokeStyle = "#d99a1e";
        for (let i = 1; i <= 2; i += 1) {
          const k = i / 3;
          ctx.beginPath();
          ctx.moveTo(hornX - 1.8 * s * (1 - k) + side * 2.5 * s * k, hornY - 10 * s * k);
          ctx.lineTo(hornX + 1.8 * s * (1 - k) + side * 2.5 * s * k, hornY - 10 * s * k + 1.2 * s);
          ctx.stroke();
        }
        // Eye.
        ctx.fillStyle = "#3b2b4f";
        circle(ctx, hx + side * 1.6 * s, hy - 0.4 * s, 0.9 * s);
        ctx.fill();
      });
      break;
    }
    case "logger": {
      parts.push({ u: 0.24, v: 0, hu: 0.15, hv: 0.2, z: 5, h: 7, color });
      parts.push({ u: 0.24, v: 0, hu: 0.13, hv: 0.17, z: 12, h: 7, color: "#b6edff" });
      parts.push({ u: 0.24, v: 0, hu: 0.16, hv: 0.21, z: 19, h: 2, color: "#ffc35d" });
      parts.push({ u: 0.42, v: 0, hu: 0.04, hv: 0.2, z: 5, h: 3, color: "#e5d8b4" });
      seat = { u: 0.24, v: 0, z: 22 };
      const bed = () => drawLoggingBed(ctx, base, facing, t, look);
      if (facing === "se" || facing === "sw") back.push(bed);
      else front.unshift(bed);
      break;
    }
    case "truck":
      parts.push({ u: 0.24, v: 0, hu: 0.1, hv: 0.17, z: 5, h: 15, color });
      parts.push({ u: 0.24, v: 0, hu: 0.11, hv: 0.18, z: 20, h: 2, color: shade(color, -0.2) });
      parts.push({ u: -0.1, v: 0, hu: 0.22, hv: 0.19, z: 5, h: 4, color: DARK });
      parts.push({ u: -0.1, v: -0.17, hu: 0.22, hv: 0.02, z: 9, h: 8, color: shade(color, 0.3) });
      parts.push({ u: -0.1, v: 0.17, hu: 0.22, hv: 0.02, z: 9, h: 8, color: shade(color, 0.3) });
      parts.push({ u: -0.3, v: 0, hu: 0.02, hv: 0.17, z: 9, h: 8, color: shade(color, 0.3) });
      seat = { u: 0.24, v: 0, z: 22 };
      if (look.gems?.length) {
        const gems = look.gems;
        const f = STEP[facing];
        const bed = toScreen(base, -0.14 * f.dx, -0.14 * f.dy, 17, s);
        const drawLoad = () => drawGemStack(ctx, gems, bed.x, bed.y, t);
        front.push(drawLoad);
      }
      if (look.cargo > 0) {
        for (let i = 0; i < Math.min(5, look.cargo); i += 1) {
          parts.push({ u: -0.22 + (i % 3) * 0.12, v: -0.06 + Math.floor(i / 3) * 0.12, hu: 0.04, hv: 0.03, z: 9, h: 7, color: "#4c8de0" });
        }
      }
      break;
  }

  for (const draw of back) draw();
  for (const box of partsInWorld(parts, facing)) {
    worldBox(ctx, base, box.ox, box.oy, box.ax, box.ay, box.z, box.h, box.color, s);
  }
  if (look.driver) {
    const f = STEP[facing];
    const spot = toScreen(base, seat.u * f.dx - seat.v * f.dy, seat.u * f.dy + seat.v * f.dx, seat.z, s);
    look.driver(spot.x, spot.y + 4 * s, 5.5 * s);
  }
  for (const draw of front) draw();
  if (kind === "spreader" && look.working) {
    ctx.fillStyle = "#7cc8ff";
    const f = STEP[facing];
    for (let i = 0; i < 4; i += 1) {
      const k = (t * 3 + i / 4) % 1;
      const spot = toScreen(base, (-0.3 - k * 0.2) * f.dx, (-0.3 - k * 0.2) * f.dy, 10 - k * 10, s);
      circle(ctx, spot.x + (i - 1.5) * 3 * s, spot.y, 1.6 * s);
      ctx.fill();
    }
  }
}

// Height in tiles to draw a thing standing on a tile, for buildings on rock.
export function lift(height: number): number {
  return height * LIFT;
}
