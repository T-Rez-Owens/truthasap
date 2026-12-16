// Pictures for Sealed Trees' story friends: Roku the fire salamander, Sesseo's
// three heads, the shadow monkeys and Danger with a portal. Each is drawn
// around (x, y) like Peka: size is about the head's radius, feet near y + 1.5 size.

import { circle, ellipse } from "./draw";
import type { PalId } from "./story-friends";

type Ctx = CanvasRenderingContext2D;

export interface PalPose {
  bubble?: string | null;
  // The shadow monkeys only peek out while they hide.
  hiding?: boolean;
}

function shadow(ctx: Ctx, s: number, wide = 0.9): void {
  ctx.fillStyle = "rgba(40, 20, 60, 0.18)";
  ellipse(ctx, 0, s * 1.5, s * wide, s * 0.25);
  ctx.fill();
}

function eye(ctx: Ctx, x: number, y: number, r: number, glow?: string): void {
  if (glow) {
    ctx.fillStyle = glow;
    circle(ctx, x, y, r);
    ctx.fill();
    ctx.fillStyle = "#2a1a3a";
    circle(ctx, x, y + r * 0.1, r * 0.42);
    ctx.fill();
    return;
  }
  ctx.fillStyle = "#ffffff";
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.fillStyle = "#2a1a3a";
  circle(ctx, x + r * 0.15, y + r * 0.1, r * 0.55);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  circle(ctx, x + r * 0.3, y - r * 0.2, r * 0.18);
  ctx.fill();
}

function flame(ctx: Ctx, x: number, y: number, r: number, t: number): void {
  const flick = 1 + Math.sin(t * 11) * 0.12;
  ctx.fillStyle = "#ff8a3d";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.6, y);
  ctx.quadraticCurveTo(x - r * 0.7, y - r * 1.2 * flick, x, y - r * 1.9 * flick);
  ctx.quadraticCurveTo(x + r * 0.7, y - r * 1.2 * flick, x + r * 0.6, y);
  ctx.quadraticCurveTo(x, y + r * 0.5, x - r * 0.6, y);
  ctx.fill();
  ctx.fillStyle = "#ffe066";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.3, y);
  ctx.quadraticCurveTo(x - r * 0.3, y - r * 0.8 * flick, x, y - r * 1.15 * flick);
  ctx.quadraticCurveTo(x + r * 0.3, y - r * 0.8 * flick, x + r * 0.3, y);
  ctx.fill();
}

// Roku: a round-headed orange salamander with yellow spots and a flame on his tail.
export function drawRoku(ctx: Ctx, s: number, t: number): void {
  shadow(ctx, s, 1.4);
  const sway = Math.sin(t * 3) * s * 0.1;
  // Tail, curling up behind him, with its flame.
  ctx.strokeStyle = "#e8633a";
  ctx.lineCap = "round";
  ctx.lineWidth = s * 0.38;
  ctx.beginPath();
  ctx.moveTo(-s * 0.6, s * 1.05);
  ctx.quadraticCurveTo(-s * 1.6, s * 1.2, -s * 1.5 + sway, s * 0.25);
  ctx.stroke();
  flame(ctx, -s * 1.5 + sway, s * 0.2, s * 0.32, t);
  // Legs.
  ctx.fillStyle = "#d9552f";
  for (const lx of [-0.55, -0.2, 0.25, 0.6]) {
    ellipse(ctx, s * lx, s * 1.38, s * 0.16, s * 0.12);
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = "#f07a45";
  ellipse(ctx, 0, s * 1.05, s * 0.95, s * 0.48);
  ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ellipse(ctx, s * 0.1, s * 1.2, s * 0.62, s * 0.22);
  ctx.fill();
  // Head.
  ctx.fillStyle = "#f58a52";
  ellipse(ctx, s * 0.25, 0, s * 0.95, s * 0.78);
  ctx.fill();
  // Spots.
  ctx.fillStyle = "#ffd34d";
  for (const [sx, sy, r] of [[-0.35, -0.35, 0.13], [0.05, -0.55, 0.1], [-0.55, 0.85, 0.12], [0.35, 0.8, 0.1], [-0.1, 0.95, 0.08]] as const) {
    circle(ctx, s * sx, s * sy, s * r);
    ctx.fill();
  }
  eye(ctx, s * 0.05, -s * 0.1, s * 0.22);
  eye(ctx, s * 0.62, -s * 0.1, s * 0.22);
  // Smile and cheeks.
  ctx.strokeStyle = "#7a2f1d";
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.arc(s * 0.35, s * 0.25, s * 0.25, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 120, 140, 0.55)";
  circle(ctx, -s * 0.2, s * 0.25, s * 0.12);
  ctx.fill();
  circle(ctx, s * 0.92, s * 0.25, s * 0.12);
  ctx.fill();
}

// Sesseo: three snake heads on one coiled body, with a warm ember on the chest.
export function drawSesseo(ctx: Ctx, s: number, t: number): void {
  shadow(ctx, s, 1.2);
  // The coil.
  ctx.fillStyle = "#3fae8f";
  ellipse(ctx, 0, s * 1.15, s * 1.05, s * 0.4);
  ctx.fill();
  ctx.fillStyle = "#5cc9a6";
  ellipse(ctx, 0, s * 0.95, s * 0.8, s * 0.32);
  ctx.fill();
  // An ember where the three necks meet.
  ctx.fillStyle = "#ffb347";
  circle(ctx, 0, s * 0.85, s * 0.14 + Math.sin(t * 4) * s * 0.02);
  ctx.fill();
  const heads = [
    { x: -0.75, y: -0.35, tilt: -0.3, phase: 0 },
    { x: 0, y: -0.85, tilt: 0, phase: 1.3 },
    { x: 0.75, y: -0.35, tilt: 0.3, phase: 2.6 },
  ];
  for (const head of heads) {
    const hx = s * head.x + Math.sin(t * 2 + head.phase) * s * 0.06;
    const hy = s * head.y + Math.cos(t * 2.4 + head.phase) * s * 0.05;
    ctx.strokeStyle = "#4dbb98";
    ctx.lineCap = "round";
    ctx.lineWidth = s * 0.3;
    ctx.beginPath();
    ctx.moveTo(s * head.x * 0.3, s * 0.85);
    ctx.quadraticCurveTo(s * head.x * 0.8, s * 0.3, hx, hy + s * 0.25);
    ctx.stroke();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(head.tilt);
    ctx.fillStyle = "#6fd6b2";
    ellipse(ctx, 0, 0, s * 0.42, s * 0.32);
    ctx.fill();
    eye(ctx, -s * 0.15, -s * 0.06, s * 0.11);
    eye(ctx, s * 0.15, -s * 0.06, s * 0.11);
    // A tiny forked tongue, now and then.
    if (Math.sin(t * 3 + head.phase * 2) > 0.7) {
      ctx.strokeStyle = "#ff6f9c";
      ctx.lineWidth = s * 0.04;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.2);
      ctx.lineTo(0, s * 0.36);
      ctx.lineTo(-s * 0.06, s * 0.44);
      ctx.moveTo(0, s * 0.36);
      ctx.lineTo(s * 0.06, s * 0.44);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// One shadow monkey: dusky purple with a pale face, glowing eyes and a curly tail.
function monkey(ctx: Ctx, x: number, s: number, t: number, phase: number): void {
  const hop = Math.abs(Math.sin(t * 3 + phase)) * s * 0.08;
  ctx.save();
  ctx.translate(x, -hop);
  ctx.strokeStyle = "#3e2d5c";
  ctx.lineWidth = s * 0.12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(s * 0.4, s * 1.1);
  ctx.bezierCurveTo(s * 1.2, s * 1.1, s * 1.1, s * 0.2, s * 0.75, s * 0.4);
  ctx.stroke();
  ctx.fillStyle = "#4a3670";
  ellipse(ctx, 0, s * 1.0, s * 0.5, s * 0.48);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#4a3670";
    circle(ctx, side * s * 0.55, -s * 0.05, s * 0.25);
    ctx.fill();
    ctx.fillStyle = "#b9a4d8";
    circle(ctx, side * s * 0.55, -s * 0.05, s * 0.13);
    ctx.fill();
  }
  ctx.fillStyle = "#4a3670";
  circle(ctx, 0, 0, s * 0.52);
  ctx.fill();
  ctx.fillStyle = "#c9b6e8";
  ellipse(ctx, 0, s * 0.1, s * 0.38, s * 0.32);
  ctx.fill();
  eye(ctx, -s * 0.15, 0, s * 0.12, "#ffe36e");
  eye(ctx, s * 0.15, 0, s * 0.12, "#ffe36e");
  ctx.strokeStyle = "#3e2d5c";
  ctx.lineWidth = s * 0.05;
  ctx.beginPath();
  ctx.arc(0, s * 0.18, s * 0.1, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.restore();
}

export function drawMonkeys(ctx: Ctx, s: number, t: number, hiding: boolean): void {
  if (hiding) {
    // Two pairs of glowing eyes and a curly tail, peeking out of a dark bush.
    ctx.fillStyle = "rgba(40, 20, 60, 0.2)";
    ellipse(ctx, 0, s * 1.4, s * 1.2, s * 0.3);
    ctx.fill();
    ctx.fillStyle = "#2f5a3e";
    for (const [bx, by, r] of [[-0.6, 0.8, 0.65], [0.5, 0.75, 0.7], [0, 0.4, 0.8]] as const) {
      circle(ctx, s * bx, s * by, s * r);
      ctx.fill();
    }
    const blink = Math.sin(t * 1.7) > 0.93 ? 0.2 : 1;
    for (const [ex, ey] of [[-0.35, 0.35], [0.3, 0.55]] as const) {
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#ffe36e";
        ellipse(ctx, s * ex + side * s * 0.13, s * ey, s * 0.09, s * 0.09 * blink);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "#4a3670";
    ctx.lineWidth = s * 0.12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s * 0.95, s * 0.9);
    ctx.bezierCurveTo(s * 1.4, s * 0.8, s * 1.4, s * 0.2, s * 1.1, s * 0.25 + Math.sin(t * 4) * s * 0.05);
    ctx.stroke();
    return;
  }
  shadow(ctx, s, 1.2);
  monkey(ctx, -s * 0.55, s * 0.85, t, 0);
  monkey(ctx, s * 0.6, s * 0.75, t, 1.7);
}

// Danger: a small round lilac creature with big ears, beside a swirling portal.
export function drawDanger(ctx: Ctx, s: number, t: number): void {
  shadow(ctx, s, 1.3);
  // The portal, spinning.
  ctx.save();
  ctx.translate(-s * 1.05, s * 0.55);
  ctx.rotate(t * 2);
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = ["#ff7ad9", "#7cc8ff", "#c7a8ff"][i] ?? "#ffffff";
    ctx.lineWidth = s * 0.11;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * (0.62 - i * 0.16), s * (0.82 - i * 0.2), 0, i * 2.1, i * 2.1 + Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
  // Feet and body.
  ctx.fillStyle = "#8c6fc2";
  ellipse(ctx, -s * 0.25, s * 1.42, s * 0.2, s * 0.12);
  ctx.fill();
  ellipse(ctx, s * 0.3, s * 1.42, s * 0.2, s * 0.12);
  ctx.fill();
  ctx.fillStyle = "#a893ec";
  ellipse(ctx, 0, s * 0.95, s * 0.62, s * 0.55);
  ctx.fill();
  // Ears.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#a893ec";
    ellipse(ctx, side * s * 0.62, -s * 0.5, s * 0.22, s * 0.45, side * 0.5);
    ctx.fill();
    ctx.fillStyle = "#ffc4dc";
    ellipse(ctx, side * s * 0.62, -s * 0.5, s * 0.1, s * 0.28, side * 0.5);
    ctx.fill();
  }
  ctx.fillStyle = "#c8b0f0";
  circle(ctx, 0, 0, s * 0.68);
  ctx.fill();
  eye(ctx, -s * 0.24, -s * 0.05, s * 0.2);
  eye(ctx, s * 0.24, -s * 0.05, s * 0.2);
  // A happy open mouth, always ready for lunch.
  ctx.fillStyle = "#6a3a5c";
  ellipse(ctx, 0, s * 0.3, s * 0.14, s * 0.1);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 120, 160, 0.5)";
  circle(ctx, -s * 0.45, s * 0.2, s * 0.1);
  ctx.fill();
  circle(ctx, s * 0.45, s * 0.2, s * 0.1);
  ctx.fill();
}

export function drawPal(ctx: Ctx, id: PalId, x: number, y: number, size: number, t: number, facing: 1 | -1, pose: PalPose = {}): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 5) * size * 0.03);
  ctx.scale(facing, 1);
  switch (id) {
    case "roku": drawRoku(ctx, size, t); break;
    case "sesseo": drawSesseo(ctx, size, t); break;
    case "monkeys": drawMonkeys(ctx, size, t, pose.hiding === true); break;
    case "danger": drawDanger(ctx, size, t); break;
  }
  ctx.restore();
  if (pose.bubble) {
    const by = y - size * 1.9 + Math.sin(t * 3) * 2;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#6a4d93";
    ctx.lineWidth = 1.5;
    circle(ctx, x, by, size * 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6a4d93";
    ctx.font = `800 ${Math.round(size * 0.7)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pose.bubble, x, by + 1);
    ctx.restore();
  }
}
