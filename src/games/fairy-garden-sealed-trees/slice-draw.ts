// Pictures for the first slice: Peka, the digging robot, blueprint ghosts on
// the map, the boat slip, and the boat with its real and silly parts.

import { circle, ellipse, roundRect, star } from "./draw";
import type { Dir } from "./dig";
import { TILE_H, TILE_W, type ScreenPoint } from "./iso";
import { BOAT_SECTIONS } from "./slice";

type Ctx = CanvasRenderingContext2D;

// ---------- Peka ----------

// Peka: a grey electric mouse with big round ears, an orange hard hat, a tool
// belt and little blue sparks at her whiskers. size is about her head's radius.
export function drawPeka(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  t: number,
  facing: 1 | -1,
  options: { load?: "dirt" | "metal" | null; bubble?: string | null } = {},
): void {
  const s = size;
  const bob = Math.sin(t * 6) * s * 0.05;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(facing, 1);
  // Shadow.
  ctx.fillStyle = "rgba(40, 20, 60, 0.18)";
  ellipse(ctx, 0, s * 1.5, s * 0.9, s * 0.25);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = "#9b93a8";
  ctx.lineWidth = s * 0.12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-s * 0.6, s * 1.1);
  ctx.quadraticCurveTo(-s * 1.4, s * 1.2, -s * 1.2, s * 0.5);
  ctx.stroke();
  // Body.
  ctx.fillStyle = "#b7b0c4";
  ellipse(ctx, 0, s * 0.95, s * 0.7, s * 0.62);
  ctx.fill();
  // Tool belt.
  ctx.fillStyle = "#3f6fb5";
  ctx.fillRect(-s * 0.68, s * 0.98, s * 1.36, s * 0.18);
  ctx.fillStyle = "#ffd25a";
  ctx.fillRect(-s * 0.1, s * 0.97, s * 0.2, s * 0.2);
  // Ears.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#b7b0c4";
    circle(ctx, side * s * 0.62, -s * 0.55, s * 0.42);
    ctx.fill();
    ctx.fillStyle = "#f4b6c8";
    circle(ctx, side * s * 0.62, -s * 0.55, s * 0.26);
    ctx.fill();
  }
  // Head.
  ctx.fillStyle = "#c8c2d4";
  circle(ctx, 0, 0, s * 0.72);
  ctx.fill();
  // Hard hat.
  ctx.fillStyle = "#f28c28";
  ctx.beginPath();
  ctx.arc(0, -s * 0.28, s * 0.58, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-s * 0.72, -s * 0.32, s * 1.44, s * 0.12);
  ctx.fillStyle = "#ffd25a";
  ctx.fillRect(-s * 0.06, -s * 0.84, s * 0.12, s * 0.5);
  // Eyes, nose, smile.
  ctx.fillStyle = "#2d2238";
  circle(ctx, s * 0.12, s * 0.02, s * 0.09);
  ctx.fill();
  circle(ctx, s * 0.42, s * 0.02, s * 0.09);
  ctx.fill();
  ctx.fillStyle = "#ff8fb1";
  circle(ctx, s * 0.62, s * 0.2, s * 0.09);
  ctx.fill();
  ctx.strokeStyle = "#2d2238";
  ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath();
  ctx.arc(s * 0.32, s * 0.24, s * 0.13, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // Blue sparks at her whiskers.
  ctx.fillStyle = "#6fd3ff";
  const spark = 0.8 + Math.sin(t * 9) * 0.3;
  star(ctx, s * 0.95, s * 0.12, s * 0.16 * spark, 4, 0.35);
  ctx.fill();
  star(ctx, s * 0.88, s * 0.42, s * 0.11 * spark, 4, 0.35);
  ctx.fill();
  // Feet.
  ctx.fillStyle = "#9b93a8";
  ellipse(ctx, -s * 0.3, s * 1.5, s * 0.22, s * 0.1);
  ctx.fill();
  ellipse(ctx, s * 0.3, s * 1.5, s * 0.22, s * 0.1);
  ctx.fill();
  ctx.restore();

  // What she carries, held up in front.
  if (options.load) {
    ctx.save();
    if (options.load === "dirt") {
      ctx.fillStyle = "#9a6a3e";
      ellipse(ctx, x + facing * s * 0.75, y + s * 0.55 + bob, s * 0.38, s * 0.26);
      ctx.fill();
      ctx.fillStyle = "#b98552";
      circle(ctx, x + facing * s * 0.7, y + s * 0.44 + bob, s * 0.14);
      ctx.fill();
    } else {
      ctx.fillStyle = "#a9a3b8";
      roundRect(ctx, x + facing * s * 0.75 - s * 0.3, y + s * 0.4 + bob, s * 0.6, s * 0.3, s * 0.08);
      ctx.fill();
      ctx.fillStyle = "#eceaf4";
      ctx.fillRect(x + facing * s * 0.75 - s * 0.2, y + s * 0.45 + bob, s * 0.25, s * 0.06);
    }
    ctx.restore();
  }
  if (options.bubble) {
    const bx = x;
    const by = y - s * 1.6 + Math.sin(t * 3) * 2;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#6a4d93";
    ctx.lineWidth = 1.5;
    circle(ctx, bx, by, s * 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6a4d93";
    ctx.font = `800 ${Math.round(s * 0.7)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.bubble, bx, by + 1);
    ctx.restore();
  }
}

// ---------- the digging robot ----------

// A pewter digging robot on treads, with a drill arm and a glass dome. The
// pilot is drawn inside the dome by drawPilot.
export function drawRobot(
  ctx: Ctx,
  x: number,
  y: number,
  cell: number,
  facing: Dir,
  t: number,
  drawPilot: (px: number, py: number, size: number) => void,
): void {
  const s = cell * 0.5;
  const side = facing === "left" ? -1 : 1;
  ctx.save();
  ctx.translate(x, y);
  // Treads.
  ctx.fillStyle = "#4b4458";
  roundRect(ctx, -s * 0.85, s * 0.45, s * 1.7, s * 0.42, s * 0.2);
  ctx.fill();
  ctx.fillStyle = "#7d7590";
  for (let i = 0; i < 4; i += 1) {
    const wx = -s * 0.6 + i * s * 0.4;
    circle(ctx, wx, s * 0.66, s * 0.12);
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = "#a9a3b8";
  roundRect(ctx, -s * 0.72, -s * 0.15, s * 1.44, s * 0.66, s * 0.16);
  ctx.fill();
  ctx.fillStyle = "#d9d5e3";
  ctx.fillRect(-s * 0.6, -s * 0.08, s * 1.2, s * 0.08);
  // Lights on the front.
  ctx.fillStyle = Math.sin(t * 6) > 0 ? "#7cf2a5" : "#3fa36a";
  circle(ctx, -s * 0.4, s * 0.22, s * 0.08);
  ctx.fill();
  ctx.fillStyle = "#ffd25a";
  circle(ctx, -s * 0.18, s * 0.22, s * 0.08);
  ctx.fill();
  // Drill arm, pointing the way it faces.
  const angle = facing === "up" ? -Math.PI / 2 : facing === "down" ? Math.PI / 2 : side < 0 ? Math.PI : 0;
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = "#8d8799";
  ctx.fillRect(s * 0.35, -s * 0.09, s * 0.35, s * 0.18);
  ctx.fillStyle = "#d4a84a";
  ctx.beginPath();
  ctx.moveTo(s * 0.68, -s * 0.2);
  ctx.lineTo(s * 1.05, 0);
  ctx.lineTo(s * 0.68, s * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#8a6a20";
  ctx.lineWidth = 1;
  const spin = (t * 20) % 1;
  for (let i = 0; i < 3; i += 1) {
    const dx = s * (0.72 + ((i / 3 + spin) % 1) * 0.3);
    ctx.beginPath();
    ctx.moveTo(dx, -s * 0.18 * (1 - (dx - s * 0.68) / (s * 0.37)));
    ctx.lineTo(dx + s * 0.05, s * 0.18 * (1 - (dx - s * 0.68) / (s * 0.37)));
    ctx.stroke();
  }
  ctx.restore();
  // Antenna.
  ctx.strokeStyle = "#7d7590";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 0.15);
  ctx.lineTo(s * 0.62, -s * 0.62);
  ctx.stroke();
  ctx.fillStyle = "#ff6f9c";
  circle(ctx, s * 0.62, -s * 0.65, s * 0.08);
  ctx.fill();
  ctx.restore();
  // The pilot, inside a glass dome.
  const dx = x;
  const dy = y - s * 0.42;
  ctx.save();
  circle(ctx, dx, dy, s * 0.5);
  ctx.clip();
  ctx.fillStyle = "#e6f6ff";
  ctx.fillRect(dx - s, dy - s, s * 2, s * 2);
  drawPilot(dx, dy + s * 0.12, s * 0.55);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "rgba(110, 160, 210, 0.9)";
  ctx.lineWidth = 1.5;
  circle(ctx, dx, dy, s * 0.5);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ellipse(ctx, dx - s * 0.18, dy - s * 0.22, s * 0.14, s * 0.08, -0.5);
  ctx.fill();
  ctx.restore();
}

// A helium bubble in the mine's dirt.
export function drawHeliumBubble(ctx: Ctx, x: number, y: number, r: number, t: number): void {
  const wobble = 1 + Math.sin(t * 4 + x) * 0.06;
  ctx.save();
  ctx.fillStyle = "rgba(196, 232, 255, 0.75)";
  ctx.strokeStyle = "#7fbde8";
  ctx.lineWidth = 1.2;
  circle(ctx, x, y, r * wobble);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  circle(ctx, x - r * 0.35, y - r * 0.35, r * 0.25);
  ctx.fill();
  ctx.fillStyle = "#4a86b8";
  ctx.font = `800 ${Math.round(r * 0.9)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("He", x + 0.5, y + r * 0.12);
  ctx.restore();
}

// ---------- blueprints on the map ----------

// A blueprint ghost: a dashed blue outline with a pair of little footprints
// (the spies' blueprints are their footprints), filling up as material comes.
// half is the shape's half width and height in tiles (1 for a tile, 2 for a 2x2).
export function drawBlueprintGhost(ctx: Ctx, p: ScreenPoint, fill: number, t: number, half = 1, bad = false): void {
  const hw = (TILE_W / 2) * half;
  const hh = (TILE_H / 2) * half;
  const diamond = (scale: number): void => {
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - hh * scale);
    ctx.lineTo(p.x + hw * scale, p.y);
    ctx.lineTo(p.x, p.y + hh * scale);
    ctx.lineTo(p.x - hw * scale, p.y);
    ctx.closePath();
  };
  ctx.save();
  diamond(1);
  ctx.fillStyle = bad ? "rgba(255, 120, 120, 0.25)" : "rgba(90, 150, 255, 0.22)";
  ctx.fill();
  if (fill > 0) {
    diamond(Math.max(0.15, Math.min(1, fill)));
    ctx.fillStyle = "rgba(120, 200, 140, 0.55)";
    ctx.fill();
  }
  diamond(1);
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -t * 8;
  ctx.strokeStyle = bad ? "#d64545" : "#2f6fe0";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  // Two little footprints.
  ctx.fillStyle = bad ? "rgba(160, 40, 40, 0.6)" : "rgba(30, 70, 170, 0.6)";
  ellipse(ctx, p.x - hw * 0.18, p.y + hh * 0.05, 2.4, 1.4, -0.4);
  ctx.fill();
  ellipse(ctx, p.x + hw * 0.12, p.y - hh * 0.2, 2.4, 1.4, -0.4);
  ctx.fill();
  ctx.restore();
}

// ---------- the boat slip on the map ----------

// A wooden slip on a 2x2 footprint, centered on p, with the boat on it as far
// as it is built.
export function drawSlip(ctx: Ctx, p: ScreenPoint, t: number, sections: number, done: boolean, ground = true): void {
  const hw = TILE_W;
  const hh = TILE_H;
  if (ground) {
    ctx.save();
    ctx.fillStyle = "#b98552";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - hh * 0.85);
    ctx.lineTo(p.x + hw * 0.85, p.y);
    ctx.lineTo(p.x, p.y + hh * 0.85);
    ctx.lineTo(p.x - hw * 0.85, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#7b5330";
    ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(p.x - hw * 0.85 + (i + 3) * hw * 0.12, p.y + (i + 3) * hh * 0.12 - hh * 0.0);
      ctx.lineTo(p.x + (i + 3) * hw * 0.12, p.y - hh * 0.85 + (i + 3) * hh * 0.12);
      ctx.stroke();
    }
    ctx.restore();
  }
  // The boat, small.
  ctx.save();
  ctx.translate(p.x - 30, p.y - 46 + (done ? Math.sin(t * 2) * 1.5 : 0));
  ctx.scale(0.16, 0.16);
  drawBoat(ctx, "good", t, { built: done ? BOAT_SECTIONS.length : sections });
  ctx.restore();
}

// ---------- the boat ----------

export type BoatMode = "plan" | "good" | "silly";

interface Paint {
  fill: string;
  line: string;
}

function paintFor(mode: BoatMode, good: Paint, silly: Paint): Paint {
  if (mode === "plan") return { fill: "rgba(255, 255, 255, 0.08)", line: "#ffffff" };
  return mode === "silly" ? silly : good;
}

function shapePath(ctx: Ctx, points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  points.forEach(([px, py], index) => (index === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
}

function fillAndLine(ctx: Ctx, paint: Paint, width = 2): void {
  ctx.fillStyle = paint.fill;
  ctx.fill();
  ctx.strokeStyle = paint.line;
  ctx.lineWidth = width;
  ctx.stroke();
}

function dots(ctx: Ctx, color: string, spots: readonly (readonly [number, number])[], r = 1.4): void {
  ctx.fillStyle = color;
  for (const [px, py] of spots) {
    circle(ctx, px, py, r);
    ctx.fill();
  }
}

// One part of the boat, in the 380 by 260 boat picture.
export function drawBoatPart(ctx: Ctx, id: string, mode: BoatMode, t: number): void {
  const plan = mode === "plan";
  const silly = mode === "silly";
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (id) {
    case "hull": {
      const hull = [[40, 152], [344, 152], [316, 200], [64, 200]] as const;
      shapePath(ctx, hull);
      fillAndLine(ctx, paintFor(mode, { fill: "#a86b3c", line: "#6b3f1d" }, { fill: "#e0a85a", line: "#b5772f" }), 2.5);
      if (plan) break;
      ctx.save();
      shapePath(ctx, hull);
      ctx.clip();
      if (silly) {
        // Baguette scores and a dusting of flour.
        ctx.strokeStyle = "#f6d79a";
        ctx.lineWidth = 4;
        for (const sx of [90, 150, 210, 270]) {
          ctx.beginPath();
          ctx.moveTo(sx, 192);
          ctx.lineTo(sx + 26, 160);
          ctx.stroke();
        }
        dots(ctx, "rgba(255, 250, 235, 0.8)", [[70, 170], [130, 188], [180, 166], [240, 190], [300, 172]], 1.6);
      } else {
        ctx.strokeStyle = "#8a5530";
        ctx.lineWidth = 1.5;
        for (const py of [170, 184]) {
          ctx.beginPath();
          ctx.moveTo(40, py);
          ctx.lineTo(344, py);
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }
    case "stripe": {
      shapePath(ctx, [[44, 155], [341, 155], [338, 163], [47, 163]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#d9434b", line: "#9c2730" }, { fill: "#8c1c2b", line: "#5e0f1b" }), 1.2);
      if (silly) {
        ctx.strokeStyle = "#c2475b";
        ctx.lineWidth = 1.5;
        for (let sx = 50; sx < 336; sx += 10) {
          ctx.beginPath();
          ctx.moveTo(sx, 162);
          ctx.lineTo(sx + 6, 156);
          ctx.stroke();
        }
      }
      break;
    }
    case "portLeft":
    case "portRight": {
      const cx = id === "portLeft" ? 120 : 262;
      const cy = 177;
      circle(ctx, cx, cy, 9);
      if (plan) {
        fillAndLine(ctx, paintFor(mode, { fill: "", line: "" }, { fill: "", line: "" }), 2);
        break;
      }
      if (!silly) {
        ctx.fillStyle = "#9fd8f0";
        ctx.fill();
        ctx.strokeStyle = "#d4a84a";
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
        circle(ctx, cx - 3, cy - 3, 2.2);
        ctx.fill();
      } else if (id === "portLeft") {
        // A cucumber slice.
        ctx.fillStyle = "#d7efb0";
        ctx.fill();
        ctx.strokeStyle = "#3f8f3a";
        ctx.lineWidth = 3.5;
        ctx.stroke();
        for (let k = 0; k < 6; k += 1) {
          const a = (k / 6) * Math.PI * 2;
          dots(ctx, "#f4fbe4", [[cx + Math.cos(a) * 4, cy + Math.sin(a) * 4]], 1.2);
        }
      } else {
        // A lemon slice.
        ctx.fillStyle = "#fff1a0";
        ctx.fill();
        ctx.strokeStyle = "#f2c230";
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = "#fffbe0";
        ctx.lineWidth = 1;
        for (let k = 0; k < 6; k += 1) {
          const a = (k / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7);
          ctx.stroke();
        }
      }
      break;
    }
    case "ring": {
      circle(ctx, 190, 176, 9);
      if (plan) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        circle(ctx, 190, 176, 4);
        ctx.stroke();
        break;
      }
      if (silly) {
        // A donut with pink frosting and sprinkles.
        ctx.strokeStyle = "#d9a066";
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = "#ff8fbf";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(190, 176, 9, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
        dots(ctx, "#fff36a", [[184, 169], [194, 168], [199, 172]], 0.9);
        dots(ctx, "#6fd3ff", [[189, 167], [182, 173]], 0.9);
      } else {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = "#e0565b";
        for (let k = 0; k < 4; k += 1) {
          ctx.beginPath();
          ctx.arc(190, 176, 9, (k * Math.PI) / 2, (k * Math.PI) / 2 + 0.6);
          ctx.stroke();
        }
      }
      break;
    }
    case "axle": {
      shapePath(ctx, [[96, 209], [286, 209], [286, 215], [96, 215]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#8d8799", line: "#5f596b" }, { fill: "#e2b56c", line: "#b98545" }), 1.2);
      if (silly) dots(ctx, "#fff7e0", [[120, 212], [150, 211], [182, 213], [214, 211], [246, 212], [270, 211]], 1);
      break;
    }
    case "wheelBack":
    case "wheelFront": {
      const cx = id === "wheelBack" ? 96 : 286;
      const cy = 212;
      circle(ctx, cx, cy, 24);
      if (plan) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        circle(ctx, cx, cy, 8);
        ctx.stroke();
        for (let k = 0; k < 5; k += 1) {
          const a = (k / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
          ctx.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
          ctx.stroke();
        }
        break;
      }
      if (silly) {
        // A stack of pancakes, seen from the side: round, with a pat of
        // butter in the middle and syrup on top.
        ctx.fillStyle = "#e7b36a";
        ctx.fill();
        ctx.strokeStyle = "#b97a35";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = "#f3cf8f";
        ctx.lineWidth = 1.5;
        for (const r of [18, 12]) {
          circle(ctx, cx, cy, r);
          ctx.stroke();
        }
        ctx.fillStyle = "#fff2a8";
        ctx.fillRect(cx - 5, cy - 5, 10, 10);
        ctx.fillStyle = "rgba(140, 70, 20, 0.85)";
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy - 18);
        ctx.quadraticCurveTo(cx, cy - 26, cx + 14, cy - 18);
        ctx.lineTo(cx + 10, cy - 10);
        ctx.quadraticCurveTo(cx + 8, cy - 4, cx + 6, cy - 12);
        ctx.quadraticCurveTo(cx, cy - 16, cx - 8, cy - 12);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = "#2f2a33";
        ctx.fill();
        ctx.fillStyle = "#b9b3c6";
        circle(ctx, cx, cy, 9);
        ctx.fill();
        ctx.strokeStyle = "#b9b3c6";
        ctx.lineWidth = 2.5;
        for (let k = 0; k < 5; k += 1) {
          const a = (k / 5) * Math.PI * 2 + t * 0.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
          ctx.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
          ctx.stroke();
        }
      }
      break;
    }
    case "fender": {
      ctx.beginPath();
      ctx.arc(96, 212, 30, Math.PI * 1.08, Math.PI * 1.92);
      if (plan) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
      ctx.strokeStyle = silly ? "#f2c94c" : "#4a90d9";
      ctx.lineWidth = silly ? 8 : 6;
      ctx.stroke();
      if (silly) {
        dots(ctx, "#5fbf4a", [[78, 190], [90, 186], [104, 186], [114, 190]], 2.2);
        dots(ctx, "#e0565b", [[84, 188], [110, 188]], 1.6);
      }
      break;
    }
    case "cabin": {
      shapePath(ctx, [[150, 104], [240, 104], [240, 152], [150, 152]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#f4efe6", line: "#8a7a6a" }, { fill: "#f7c6d9", line: "#c98aa3" }), 2);
      if (plan) {
        shapePath(ctx, [[144, 96], [246, 96], [246, 104], [144, 104]]);
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        break;
      }
      shapePath(ctx, [[144, 96], [246, 96], [246, 104], [144, 104]]);
      ctx.fillStyle = silly ? "#ffffff" : "#3b6ea5";
      ctx.fill();
      if (silly) {
        // Cake layers, frosting drips and a cherry.
        ctx.fillStyle = "#fff3e0";
        ctx.fillRect(150, 118, 90, 6);
        ctx.fillRect(150, 136, 90, 6);
        ctx.fillStyle = "#ffffff";
        for (const dx of [160, 184, 212, 232]) {
          ellipse(ctx, dx, 106, 4, 5);
          ctx.fill();
        }
        ctx.fillStyle = "#d62b4b";
        circle(ctx, 198, 92, 4);
        ctx.fill();
      }
      break;
    }
    case "window": {
      shapePath(ctx, [[157, 108], [181, 108], [181, 128], [157, 128]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#9fd8f0", line: "#ffffff" }, { fill: "#e9c07a", line: "#c99a50" }), 2.5);
      if (silly) dots(ctx, "#b98545", [[162, 113], [169, 113], [176, 113], [162, 123], [169, 123], [176, 123]], 1.1);
      else if (!plan) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(169, 108);
        ctx.lineTo(169, 128);
        ctx.stroke();
      }
      break;
    }
    case "door": {
      shapePath(ctx, [[216, 114], [236, 114], [236, 152], [216, 152]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#8a5a3b", line: "#5e3a22" }, { fill: "#5b3420", line: "#3a2012" }), 2);
      if (silly) {
        ctx.strokeStyle = "#7a4a2e";
        ctx.lineWidth = 1.5;
        for (const py of [124, 133, 142]) {
          ctx.beginPath();
          ctx.moveTo(216, py);
          ctx.lineTo(236, py);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(226, 114);
        ctx.lineTo(226, 152);
        ctx.stroke();
      } else if (!plan) {
        ctx.fillStyle = "#ffd25a";
        circle(ctx, 231, 134, 1.8);
        ctx.fill();
      }
      break;
    }
    case "chimney": {
      if (silly) {
        // A carrot, the same size as the chimney.
        shapePath(ctx, [[231, 62], [247, 62], [242, 98], [236, 98]]);
        fillAndLine(ctx, { fill: "#f28c28", line: "#c46a14" }, 2);
        ctx.strokeStyle = "#c46a14";
        ctx.lineWidth = 1;
        for (const py of [72, 82, 90]) {
          ctx.beginPath();
          ctx.moveTo(234, py);
          ctx.lineTo(240, py);
          ctx.stroke();
        }
        ctx.fillStyle = "#5fbf4a";
        for (const dx of [-5, 0, 5]) {
          ellipse(ctx, 239 + dx, 57, 2.5, 6, dx * 0.08);
          ctx.fill();
        }
      } else {
        shapePath(ctx, [[232, 62], [246, 62], [246, 98], [232, 98]]);
        fillAndLine(ctx, paintFor(mode, { fill: "#c0504d", line: "#8a2f2c" }, { fill: "", line: "" }), 2);
        if (!plan) {
          ctx.fillStyle = "#2f2a33";
          ctx.fillRect(230, 58, 18, 6);
          ctx.fillStyle = "rgba(220, 220, 230, 0.6)";
          circle(ctx, 240 + Math.sin(t * 2) * 3, 48 - ((t * 8) % 10), 4);
          ctx.fill();
        }
      }
      break;
    }
    case "mast": {
      shapePath(ctx, [[190, 14], [196, 14], [196, 98], [190, 98]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#8a5a3b", line: "#5e3a22" }, { fill: "#a0612e", line: "#6e3e18" }), 1.5);
      if (silly) dots(ctx, "#ffffff", [[193, 24], [192, 40], [194, 56], [192, 72], [194, 88]], 1);
      break;
    }
    case "sail": {
      shapePath(ctx, [[199, 24], [199, 92], [256, 92]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#fbfbff", line: "#b9b3c6" }, { fill: "#f0b541", line: "#c98a20" }), 2);
      if (silly) dots(ctx, "#b5772f", [[208, 60], [222, 80], [212, 84], [236, 86], [205, 40]], 2);
      else if (!plan) {
        ctx.strokeStyle = "#dcd7e6";
        ctx.lineWidth = 1;
        for (const py of [50, 70]) {
          ctx.beginPath();
          ctx.moveTo(199, py);
          ctx.lineTo(199 + (py - 24) * (57 / 68), py);
          ctx.stroke();
        }
      }
      break;
    }
    case "flag": {
      const wave = plan ? 0 : Math.sin(t * 4) * 2;
      ctx.beginPath();
      ctx.moveTo(196, 14);
      ctx.quadraticCurveTo(206, 10 + wave, 224, 16);
      ctx.lineTo(224, 26);
      ctx.quadraticCurveTo(206, 20 + wave, 196, 24);
      ctx.closePath();
      fillAndLine(ctx, paintFor(mode, { fill: "#e0565b", line: "#a33338" }, { fill: "#e88a8a", line: "#b04a4a" }), 1.5);
      if (silly) {
        // Bacon stripes.
        ctx.strokeStyle = "#fbe0d0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(198, 19);
        ctx.quadraticCurveTo(208, 15 + wave, 222, 21);
        ctx.stroke();
      }
      break;
    }
    case "nest": {
      shapePath(ctx, [[185, 34], [201, 34], [199, 44], [187, 44]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#b98552", line: "#7b5330" }, { fill: "#f0a6c0", line: "#c06a8a" }), 1.5);
      if (silly) {
        ctx.fillStyle = "#d9a066";
        ellipse(ctx, 193, 33, 9, 5);
        ctx.fill();
        dots(ctx, "#4a4aa8", [[189, 32], [196, 31], [193, 35]], 1.3);
      }
      break;
    }
    case "rudder": {
      shapePath(ctx, [[24, 166], [44, 166], [44, 200], [30, 204]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#6b3f1d", line: "#45270f" }, { fill: "#e3a857", line: "#b5772f" }), 2);
      if (silly) {
        ctx.strokeStyle = "#b5772f";
        ctx.lineWidth = 1.2;
        for (const py of [174, 182, 190, 198]) {
          ctx.beginPath();
          ctx.moveTo(25, py);
          ctx.lineTo(44, py);
          ctx.stroke();
        }
        for (const px of [30, 37]) {
          ctx.beginPath();
          ctx.moveTo(px, 166);
          ctx.lineTo(px, 202);
          ctx.stroke();
        }
      }
      break;
    }
    case "anchor": {
      const color = plan ? "#ffffff" : silly ? "#a0612e" : "#6f6a7d";
      ctx.strokeStyle = color;
      ctx.lineWidth = plan ? 2 : silly ? 4 : 3;
      if (silly) {
        // A pretzel knot with salt.
        ctx.beginPath();
        ctx.moveTo(336, 166);
        ctx.bezierCurveTo(350, 170, 348, 196, 336, 194);
        ctx.bezierCurveTo(324, 196, 322, 170, 336, 166);
        ctx.moveTo(330, 180);
        ctx.lineTo(342, 180);
        ctx.stroke();
        dots(ctx, "#ffffff", [[343, 176], [329, 186], [338, 192]], 1);
      } else {
        ctx.beginPath();
        circle(ctx, 336, 166, 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(336, 169);
        ctx.lineTo(336, 196);
        ctx.moveTo(330, 175);
        ctx.lineTo(342, 175);
        ctx.moveTo(326, 188);
        ctx.quadraticCurveTo(336, 200, 346, 188);
        ctx.stroke();
      }
      break;
    }
    case "horn": {
      shapePath(ctx, [[148, 94], [166, 80], [170, 88], [152, 98]]);
      fillAndLine(ctx, paintFor(mode, { fill: "#d4a84a", line: "#8a6a20" }, { fill: "#e3b36a", line: "#a87a35" }), 1.5);
      if (silly) {
        // A waffle cone with a scoop of strawberry ice cream.
        ctx.fillStyle = "#ff9fc2";
        circle(ctx, 168, 83, 6);
        ctx.fill();
        ctx.strokeStyle = "#a87a35";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(153, 92);
        ctx.lineTo(164, 84);
        ctx.moveTo(156, 96);
        ctx.lineTo(166, 87);
        ctx.stroke();
      } else if (!plan) {
        ctx.fillStyle = "#3a2a10";
        ellipse(ctx, 168, 84, 2.5, 4.5, -0.5);
        ctx.fill();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

// The order parts are drawn in, back to front.
const DRAW_ORDER: readonly string[][] = [
  ["hull", "stripe", "portLeft", "portRight"],
  ["axle", "wheelBack", "wheelFront", "fender"],
  ["cabin", "window", "door", "chimney"],
  ["mast", "sail", "flag", "nest"],
  ["rudder", "anchor", "ring", "horn"],
];

export interface BoatLook {
  // Whole sections built, drawn with real parts.
  built: number;
  // The section in hand: how far it is built (faded in), and which parts are silly.
  current?: { progress: number; silly: readonly string[] };
  // Ring the parts already spotted.
  found?: readonly string[];
}

// The whole boat as far as it goes. In "plan" mode every section is drawn as
// white lines on blueprint blue.
export function drawBoat(ctx: Ctx, mode: "plan" | "good", t: number, look: BoatLook = { built: BOAT_SECTIONS.length }): void {
  DRAW_ORDER.forEach((ids, section) => {
    if (mode === "plan") {
      for (const id of ids) drawBoatPart(ctx, id, "plan", t);
      return;
    }
    if (section < look.built) {
      for (const id of ids) drawBoatPart(ctx, id, "good", t);
      return;
    }
    if (section === look.built && look.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, Math.min(1, look.current.progress));
      for (const id of ids) drawBoatPart(ctx, id, look.current.silly.includes(id) ? "silly" : "good", t);
      ctx.restore();
    }
  });
}
