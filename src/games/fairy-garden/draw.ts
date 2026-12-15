// Drawing helpers. Everything is drawn in code with simple shapes so the
// game needs no image files. Friends have a glossy "resin figurine" look.

import type { CreatureKind } from "./creatures";
import { RAINBOW_STOPS, TOP_GEM, gemColor, shade } from "./palette";

type Ctx = CanvasRenderingContext2D;

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, rotation = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rotation, 0, Math.PI * 2);
}

export function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ellipse(ctx, x, y, r, r);
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// A glossy resin fill: lighter at the top left, deeper at the bottom right.
function resinFill(ctx: Ctx, color: string, x: number, y: number, r: number): void {
  const gradient = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.2);
  gradient.addColorStop(0, shade(color, 0.55));
  gradient.addColorStop(0.55, color);
  gradient.addColorStop(1, shade(color, -0.18));
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = shade(color, -0.28);
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function gloss(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, x, y, rx, ry, -0.5);
  ctx.fill();
  ctx.restore();
}

export function star(ctx: Ctx, x: number, y: number, r: number, points = 5, inner = 0.45): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? r : r * inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function heart(ctx: Ctx, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.35);
  ctx.bezierCurveTo(x - size, y - size * 0.4, x - size * 0.4, y - size, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.4, y - size, x + size, y - size * 0.4, x, y + size * 0.35);
  ctx.closePath();
}

export interface CreaturePose {
  hop: number; // 0..1, how high the friend is bouncing
  facing: 1 | -1;
  happy: boolean;
  silhouette?: boolean;
}

// Draw a resin friend standing on (x, y). size is roughly the body radius.
export function drawCreature(
  ctx: Ctx,
  kind: CreatureKind,
  x: number,
  y: number,
  size: number,
  t: number,
  pose: CreaturePose,
): void {
  const s = size;
  const bounce = Math.sin(Math.min(1, pose.hop) * Math.PI) * s * 0.9;
  const breathe = Math.sin(t * 2.4 + x * 0.05) * s * 0.03;
  const has = (feature: CreatureKind["features"][number]): boolean => kind.features.includes(feature);
  const body = pose.silhouette ? "#cfc6dd" : kind.body;
  const accent = pose.silhouette ? "#b4aac6" : kind.accent;

  // Shadow stays on the ground.
  ctx.save();
  ctx.globalAlpha = 0.18 * (1 - bounce / (s * 2));
  ctx.fillStyle = "#3b2b4f";
  ellipse(ctx, x, y + s * 0.05, s * 1.05, s * 0.28);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y - bounce);
  ctx.scale(pose.facing, 1);
  const by = -s * 0.75 + breathe;
  const hx = s * 0.25;
  const hy = -s * 1.65;
  const hr = s * 0.72;

  // Things behind the body.
  if (has("spikes")) {
    ctx.fillStyle = shade(accent, -0.1);
    for (let i = 0; i < 5; i += 1) {
      const angle = -2.6 + i * 0.45;
      const px = Math.cos(angle) * s * 0.95 - s * 0.1;
      const py = by + Math.sin(angle) * s * 0.8;
      star(ctx, px, py, s * 0.35, 3, 0.4);
      ctx.fill();
    }
  }
  if (has("ringTail")) {
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? accent : shade(body, 0.3);
      circle(ctx, -s * (1.0 + i * 0.22), by + s * 0.1 - i * s * 0.12, s * 0.3);
      ctx.fill();
    }
  }
  if (has("wings")) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const flap = Math.sin(t * 8) * 0.25;
    ellipse(ctx, -s * 0.75, by - s * 0.3, s * 0.55, s * 0.3, -0.7 + flap);
    resinFill(ctx, shade(accent, 0.2), -s * 0.75, by - s * 0.3, s * 0.5);
    ctx.restore();
  }

  // Body.
  ellipse(ctx, 0, by, s, s * 0.82);
  resinFill(ctx, body, 0, by, s);
  if (has("spots")) {
    ctx.fillStyle = shade(body, 0.55);
    for (const [sx, sy] of [[-0.4, -0.2], [0.1, -0.35], [-0.1, 0.1], [0.4, 0]] as const) {
      circle(ctx, sx * s, by + sy * s, s * 0.11);
      ctx.fill();
    }
  }
  if (has("shell")) {
    ellipse(ctx, -s * 0.05, by - s * 0.2, s * 0.95, s * 0.68);
    resinFill(ctx, accent, -s * 0.05, by - s * 0.2, s * 0.9);
    ctx.strokeStyle = shade(accent, 0.35);
    ctx.lineWidth = 1.5;
    for (const [sx, sy] of [[-0.35, -0.35], [0.25, -0.35], [-0.05, 0.05]] as const) {
      ctx.beginPath();
      ctx.arc(sx * s, by + sy * s, s * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Little feet.
  ctx.fillStyle = shade(body, -0.12);
  ellipse(ctx, -s * 0.45, -s * 0.05, s * 0.28, s * 0.16);
  ctx.fill();
  ellipse(ctx, s * 0.45, -s * 0.05, s * 0.28, s * 0.16);
  ctx.fill();

  // Ears behind the head.
  ctx.save();
  switch (kind.ears) {
    case "long": {
      const wiggle = Math.sin(t * 3) * 0.08;
      for (const side of [-1, 1]) {
        ellipse(ctx, hx + side * hr * 0.42, hy - hr * 1.05, hr * 0.26, hr * 0.75, side * 0.18 + wiggle);
        resinFill(ctx, body, hx + side * hr * 0.42, hy - hr * 1.05, hr * 0.5);
        ctx.fillStyle = shade(accent, 0.35);
        ellipse(ctx, hx + side * hr * 0.42, hy - hr * 1.0, hr * 0.12, hr * 0.5, side * 0.18 + wiggle);
        ctx.fill();
      }
      break;
    }
    case "round": {
      for (const side of [-1, 1]) {
        circle(ctx, hx + side * hr * 0.72, hy - hr * 0.62, hr * 0.32);
        resinFill(ctx, body, hx + side * hr * 0.72, hy - hr * 0.62, hr * 0.32);
        ctx.fillStyle = shade(accent, 0.3);
        circle(ctx, hx + side * hr * 0.72, hy - hr * 0.62, hr * 0.15);
        ctx.fill();
      }
      break;
    }
    case "pointy": {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(hx + side * hr * 0.2, hy - hr * 0.7);
        ctx.lineTo(hx + side * hr * 0.75, hy - hr * 1.35);
        ctx.lineTo(hx + side * hr * 0.85, hy - hr * 0.4);
        ctx.closePath();
        resinFill(ctx, body, hx + side * hr * 0.6, hy - hr * 0.9, hr * 0.5);
      }
      break;
    }
    case "floppy": {
      for (const side of [-1, 1]) {
        ellipse(ctx, hx + side * hr * 0.85, hy - hr * 0.15, hr * 0.22, hr * 0.48, side * -0.5);
        resinFill(ctx, accent, hx + side * hr * 0.85, hy - hr * 0.15, hr * 0.4);
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();

  if (has("antlers")) {
    ctx.strokeStyle = "#a8784a";
    ctx.lineWidth = s * 0.12;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + side * hr * 0.3, hy - hr * 0.8);
      ctx.lineTo(hx + side * hr * 0.45, hy - hr * 1.4);
      ctx.moveTo(hx + side * hr * 0.4, hy - hr * 1.15);
      ctx.lineTo(hx + side * hr * 0.75, hy - hr * 1.3);
      ctx.stroke();
    }
  }

  // Head.
  circle(ctx, hx, hy, hr);
  resinFill(ctx, body, hx, hy, hr);

  if (has("mane")) {
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = RAINBOW_STOPS[i] ?? accent;
      circle(ctx, hx - hr * 0.75 + i * hr * 0.12, hy - hr * 0.75 + i * hr * 0.32, hr * 0.26);
      ctx.fill();
    }
  }
  if (has("horn")) {
    ctx.beginPath();
    ctx.moveTo(hx + hr * 0.05 - hr * 0.16, hy - hr * 0.85);
    ctx.lineTo(hx + hr * 0.15, hy - hr * 1.6);
    ctx.lineTo(hx + hr * 0.05 + hr * 0.16, hy - hr * 0.85);
    ctx.closePath();
    resinFill(ctx, kind.id === "goatling" ? "#d8c9a8" : "#ffe07a", hx, hy - hr * 1.2, hr * 0.4);
  }
  if (has("frogEyes")) {
    for (const side of [-1, 1]) {
      circle(ctx, hx + side * hr * 0.45, hy - hr * 0.8, hr * 0.36);
      resinFill(ctx, body, hx + side * hr * 0.45, hy - hr * 0.8, hr * 0.36);
    }
  }

  // Face.
  const eyeY = has("frogEyes") ? hy - hr * 0.8 : hy - hr * 0.05;
  const eyeSpread = has("frogEyes") ? hr * 0.45 : hr * 0.33;
  const blink = Math.sin(t * 0.9 + x) > 0.985;
  ctx.fillStyle = "#2b2140";
  for (const side of [-1, 1]) {
    const ex = hx + side * eyeSpread + hr * 0.1;
    if (pose.happy || blink) {
      ctx.strokeStyle = "#2b2140";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 1, hr * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      ellipse(ctx, ex, eyeY, hr * 0.12, hr * 0.16);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      circle(ctx, ex - hr * 0.04, eyeY - hr * 0.06, hr * 0.05);
      ctx.fill();
      ctx.fillStyle = "#2b2140";
    }
  }
  if (!pose.silhouette) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#ff7fa8";
    circle(ctx, hx - hr * 0.45, hy + hr * 0.28, hr * 0.14);
    ctx.fill();
    circle(ctx, hx + hr * 0.62, hy + hr * 0.28, hr * 0.14);
    ctx.fill();
    ctx.restore();
  }

  if (has("snout")) {
    ellipse(ctx, hx + hr * 0.12, hy + hr * 0.32, hr * 0.3, hr * 0.2);
    resinFill(ctx, accent, hx + hr * 0.12, hy + hr * 0.32, hr * 0.3);
    ctx.fillStyle = shade(accent, -0.4);
    circle(ctx, hx + hr * 0.04, hy + hr * 0.32, hr * 0.05);
    ctx.fill();
    circle(ctx, hx + hr * 0.2, hy + hr * 0.32, hr * 0.05);
    ctx.fill();
  } else if (has("beak")) {
    ctx.beginPath();
    ctx.moveTo(hx + hr * 0.0, hy + hr * 0.18);
    ctx.lineTo(hx + hr * 0.5, hy + hr * 0.3);
    ctx.lineTo(hx + hr * 0.0, hy + hr * 0.45);
    ctx.closePath();
    resinFill(ctx, "#ffb43d", hx + hr * 0.2, hy + hr * 0.3, hr * 0.3);
  } else {
    ctx.strokeStyle = "#2b2140";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(hx + hr * 0.1, hy + hr * 0.22, hr * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  if (has("whiskers")) {
    ctx.strokeStyle = shade(accent, -0.3);
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      for (const tilt of [-0.12, 0.12]) {
        ctx.beginPath();
        ctx.moveTo(hx + hr * 0.1 + side * hr * 0.3, hy + hr * 0.3);
        ctx.lineTo(hx + hr * 0.1 + side * hr * 0.95, hy + hr * (0.3 + tilt));
        ctx.stroke();
      }
    }
  }

  gloss(ctx, hx - hr * 0.35, hy - hr * 0.45, hr * 0.22, hr * 0.12);
  gloss(ctx, -s * 0.45, by - s * 0.4, s * 0.25, s * 0.12);
  ctx.restore();
}

// A sparkle gem, drawn as a round faceted bead.
export function drawGem(ctx: Ctx, level: number, x: number, y: number, r: number, t: number): void {
  const color = gemColor(level);
  if (level >= TOP_GEM) {
    for (let i = 0; i < RAINBOW_STOPS.length; i += 1) {
      const start = (i / RAINBOW_STOPS.length) * Math.PI * 2 + t * 0.8;
      const end = ((i + 1) / RAINBOW_STOPS.length) * Math.PI * 2 + t * 0.8 + 0.02;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, start, end);
      ctx.closePath();
      ctx.fillStyle = RAINBOW_STOPS[i] ?? "#ffffff";
      ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha = 0.35;
    circle(ctx, x, y, r * 0.65);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  } else {
    circle(ctx, x, y, r);
    const gradient = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    gradient.addColorStop(0, color.light);
    gradient.addColorStop(0.6, color.fill);
    gradient.addColorStop(1, shade(color.fill, -0.25));
    ctx.fillStyle = gradient;
    ctx.fill();
  }
  // Facets.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const px = x + Math.cos(angle) * r * 0.55;
    const py = y + Math.sin(angle) * r * 0.55;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  circle(ctx, x, y, r);
  ctx.strokeStyle = level >= TOP_GEM ? "#ffffff" : shade(color.fill, -0.35);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  gloss(ctx, x - r * 0.35, y - r * 0.4, r * 0.32, r * 0.16);
  const twinkle = (Math.sin(t * 3 + x * 0.3 + y * 0.2) + 1) / 2;
  if (twinkle > 0.7) {
    ctx.save();
    ctx.globalAlpha = (twinkle - 0.7) / 0.3;
    ctx.fillStyle = "#ffffff";
    star(ctx, x + r * 0.45, y - r * 0.45, r * 0.35, 4, 0.3);
    ctx.fill();
    ctx.restore();
  }
}

// A balloon with a little face and a string. (x, y) is the middle of the balloon.
export function drawBalloon(
  ctx: Ctx,
  color: string,
  x: number,
  y: number,
  r: number,
  t: number,
  stringLength = r * 1.6,
): void {
  const sway = Math.sin(t * 1.7 + x * 0.1) * r * 0.15;
  ctx.strokeStyle = "rgba(80, 60, 90, 0.7)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 1.1);
  ctx.quadraticCurveTo(x + sway, y + r * 1.1 + stringLength / 2, x - sway * 0.5, y + r * 1.1 + stringLength);
  ctx.stroke();
  ellipse(ctx, x, y, r * 0.9, r * 1.05);
  resinFill(ctx, color, x, y, r);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.15, y + r * 1.15);
  ctx.lineTo(x + r * 0.15, y + r * 1.15);
  ctx.lineTo(x, y + r * 1.0);
  ctx.closePath();
  ctx.fillStyle = shade(color, -0.2);
  ctx.fill();
  // Happy little face from the Grumpling that became this balloon.
  ctx.strokeStyle = "#3a2a46";
  ctx.lineWidth = Math.max(1, r * 0.08);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * r * 0.3, y - r * 0.05, r * 0.1, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y + r * 0.2, r * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  gloss(ctx, x - r * 0.35, y - r * 0.45, r * 0.22, r * 0.14);
}

// A Grumpling: a fuzzy round tunnel critter. inflate goes from 0 to 4.
export function drawGrumpling(
  ctx: Ctx,
  color: string,
  x: number,
  y: number,
  r: number,
  inflate: number,
  t: number,
): void {
  const puff = 1 + inflate * 0.22 + (inflate > 0 ? Math.sin(t * 20) * 0.02 : 0);
  const radius = r * puff;
  // Fuzzy edge.
  ctx.beginPath();
  const bumps = 12;
  for (let i = 0; i <= bumps * 2; i += 1) {
    const angle = (i / (bumps * 2)) * Math.PI * 2;
    const rr = radius * (i % 2 === 0 ? 1 : 0.88 + inflate * 0.03);
    const px = x + Math.cos(angle) * rr;
    const py = y + Math.sin(angle) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  resinFill(ctx, color, x, y, radius);
  // Feet (they waddle).
  if (inflate === 0) {
    const step = Math.sin(t * 10) * r * 0.15;
    ctx.fillStyle = shade(color, -0.3);
    ellipse(ctx, x - r * 0.4, y + r * 0.9 + step, r * 0.25, r * 0.15);
    ctx.fill();
    ellipse(ctx, x + r * 0.4, y + r * 0.9 - step, r * 0.25, r * 0.15);
    ctx.fill();
  }
  // Big round mining goggles.
  for (const side of [-1, 1]) {
    circle(ctx, x + side * radius * 0.32, y - radius * 0.12, radius * 0.27);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#8a7a9a";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#2b2140";
    circle(ctx, x + side * radius * 0.3, y - radius * 0.1, radius * (0.1 + inflate * 0.02));
    ctx.fill();
  }
  ctx.strokeStyle = "#2b2140";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (inflate > 0) {
    circle(ctx, x, y + radius * 0.35, radius * 0.1);
  } else {
    ctx.arc(x, y + radius * 0.45, radius * 0.18, 1.15 * Math.PI, 1.85 * Math.PI);
  }
  ctx.stroke();
  gloss(ctx, x - radius * 0.4, y - radius * 0.55, radius * 0.2, radius * 0.1);
}

// The little fairy you explore with.
export function drawFairy(ctx: Ctx, x: number, y: number, t: number, facing: 1 | -1): void {
  const hover = Math.sin(t * 4) * 3;
  ctx.save();
  ctx.translate(x, y + hover);
  ctx.scale(facing, 1);
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = "#3b2b4f";
  ellipse(ctx, 0, 18 - hover, 10, 3);
  ctx.fill();
  ctx.restore();
  // Wings.
  const flap = Math.sin(t * 18) * 0.35;
  ctx.save();
  ctx.globalAlpha = 0.7;
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 9, -10, 9, 13, side * (0.6 + flap));
    ctx.fillStyle = "#cdeeff";
    ctx.fill();
    ctx.strokeStyle = "#8fc9ef";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
  // Dress.
  ctx.beginPath();
  ctx.moveTo(-9, 10);
  ctx.lineTo(9, 10);
  ctx.lineTo(3, -8);
  ctx.lineTo(-3, -8);
  ctx.closePath();
  resinFill(ctx, "#ff9fd2", 0, 2, 10);
  // Head and hair.
  circle(ctx, 0, -15, 8);
  resinFill(ctx, "#ffe2c9", 0, -15, 8);
  ctx.fillStyle = "#c98bff";
  ellipse(ctx, -1, -20, 9, 5);
  ctx.fill();
  circle(ctx, -8, -14, 3.5);
  ctx.fill();
  ctx.fillStyle = "#2b2140";
  circle(ctx, 2, -15, 1.3);
  ctx.fill();
  circle(ctx, 6, -15, 1.3);
  ctx.fill();
  // Wand.
  ctx.strokeStyle = "#b08a5a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(14, -10);
  ctx.stroke();
  ctx.fillStyle = "#ffe25a";
  star(ctx, 15, -12, 4.5);
  ctx.fill();
  ctx.restore();
}

// The dwarf miner from Dwarf Metal Mountain. size is about one tunnel cell.
export function drawDwarf(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  facing: "up" | "down" | "left" | "right",
  t: number,
  blink: boolean,
): void {
  const s = size / 32;
  const flip = facing === "left" ? -1 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  if (blink && Math.floor(t * 10) % 2 === 0) ctx.globalAlpha = 0.4;
  // Body.
  ellipse(ctx, 0, 6, 10, 9);
  resinFill(ctx, "#6f8fd6", 0, 6, 10);
  // Beard.
  ctx.beginPath();
  ctx.moveTo(-8, -2);
  ctx.quadraticCurveTo(0, 16, 8, -2);
  ctx.closePath();
  resinFill(ctx, "#f2b46b", 0, 4, 8);
  // Face.
  circle(ctx, 0, -5, 7);
  resinFill(ctx, "#ffd9bd", 0, -5, 7);
  ctx.fillStyle = "#2b2140";
  circle(ctx, -2.5, -6, 1.2);
  ctx.fill();
  circle(ctx, 2.5, -6, 1.2);
  ctx.fill();
  ctx.fillStyle = "#ff9f9f";
  circle(ctx, 0, -3.5, 1.8);
  ctx.fill();
  // Helmet with a lamp.
  ctx.beginPath();
  ctx.arc(0, -8, 8.5, Math.PI, 0);
  ctx.closePath();
  resinFill(ctx, "#ffd25c", 0, -11, 8);
  circle(ctx, 0, -13, 2.6);
  ctx.fillStyle = "#fffbe0";
  ctx.fill();
  // Pump nozzle in hand, pointing the way the dwarf faces.
  ctx.strokeStyle = "#7a6a8a";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (facing === "up") {
    ctx.moveTo(7, 4);
    ctx.lineTo(7, -10);
  } else if (facing === "down") {
    ctx.moveTo(7, 4);
    ctx.lineTo(7, 16);
  } else {
    ctx.moveTo(6, 6);
    ctx.lineTo(15, 6);
  }
  ctx.stroke();
  ctx.restore();
}
