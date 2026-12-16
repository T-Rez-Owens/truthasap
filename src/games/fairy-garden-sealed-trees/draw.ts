// Drawing helpers. Everything is drawn in code with simple shapes so the
// game needs no image files. Animal friends have a glossy "resin figurine"
// look, and the dwarfs are cast pewter figures with a dab of paint.

import { GRASS } from "./cargo";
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

// A cast pewter fill: soft gray metal with a bright band where light hits it.
export function pewterFill(ctx: Ctx, color: string, x: number, y: number, r: number): void {
  const gradient = ctx.createLinearGradient(x - r, y - r, x + r * 0.8, y + r);
  gradient.addColorStop(0, shade(color, 0.45));
  gradient.addColorStop(0.3, shade(color, 0.15));
  gradient.addColorStop(0.45, shade(color, 0.6));
  gradient.addColorStop(0.6, color);
  gradient.addColorStop(1, shade(color, -0.35));
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = shade(color, -0.45);
  ctx.lineWidth = 1;
  ctx.stroke();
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
  // All spies share the same blue frames, including the trail guide.
  shades?: boolean;
}

export function drawSpyShades(ctx: Ctx, x: number, y: number, radius: number, spread: number): void {
  const w = radius * .62, h = radius * .43;
  const glass = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
  glass.addColorStop(0, "#75faff");
  glass.addColorStop(.38, "#168cff");
  glass.addColorStop(1, "#1432c0");
  ctx.save();
  ctx.strokeStyle = "#092b88";
  ctx.lineWidth = Math.max(.8, radius * .09);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - spread - w * .59, y - h * .27);
  ctx.lineTo(x + spread + w * .59, y - h * .27);
  ctx.stroke();
  for (const side of [-1, 1]) {
    const center = x + side * spread;
    roundRect(ctx, center - w / 2, y - h / 2, w, h, h * .38);
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, center - w * .17, y - h * .12, w * .15, h * .1, -.72);
    ctx.fillStyle = "#dfffff";
    ctx.fill();
  }
  ctx.restore();
}

function sprout(ctx: Ctx, x: number, y: number, size: number, angle: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-.49, -.47, 0, -.97, .18, -1.05);
  ctx.quadraticCurveTo(.64, -.25, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = shade(color, -.3);
  ctx.lineWidth = .06;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(.12, -.72);
  ctx.stroke();
  ctx.restore();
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
  if (kind.dwarf) {
    drawPewterDwarf(ctx, kind, x, y, size, t, pose);
    return;
  }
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
  if (kind.id === "leafy") {
    ctx.translate(0, s * (-.13 + .08 * Math.sin(4 * t)));
    ctx.save();
    ctx.rotate(-.13 + Math.sin(t * 3) * .08);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(-1.56, .08);
    ctx.bezierCurveTo(-.84, -.31, .8, .07, 1.57, -.24);
    ctx.bezierCurveTo(1.29, .29, .07, .65, -1.56, .08);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = shade(accent, -.32);
    ctx.lineWidth = .07;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.62, .06);
    ctx.quadraticCurveTo(.28, .32, 1.4, -.1);
    ctx.strokeStyle = shade(body, .46);
    ctx.stroke();
    ctx.restore();
  } else if (kind.id === "danger" && !pose.silhouette) {
    ctx.save();
    ctx.translate(-.38 * s, -1.19 * s);
    ctx.rotate(.26);
    ellipse(ctx, 0, 0, 1.21 * s, 1.44 * s);
    ctx.fillStyle = "#413471";
    ctx.fill();
    ctx.strokeStyle = "#f2acfa";
    ctx.lineWidth = s * .17;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = t + i * Math.PI / 3;
      circle(ctx, 1.21 * s * Math.sin(a), 1.44 * s * Math.cos(a), .115 * s);
      ctx.fillStyle = "#fff7bc";
      ctx.fill();
    }
    ctx.restore();
  }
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
  if (kind.id === "odney" && !pose.silhouette) {
    ctx.save();
    ctx.globalAlpha *= .74;
    resinFill(ctx, body, 0, by, s);
    ctx.restore();
    ctx.save();
    ctx.clip();
    RAINBOW_STOPS.forEach((color, i) => {
      ctx.beginPath();
      ctx.arc(-.12 * s, by + .43 * s, (.85 - i * .108) * s, Math.PI, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = s * .12;
      ctx.stroke();
    });
    gloss(ctx, -.74 * s, by - .28 * s, .08 * s, .19 * s);
    ctx.restore();
  } else {
    resinFill(ctx, body, 0, by, s);
  }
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

  if (!kind.santaHat && !kind.starCrown) {
    if (kind.id === "leafy") {
      for (let i = 0; i < 3; i++) {
        sprout(ctx, hx + (i - 1) * .22 * s, hy - .56 * s, (.57 + i * .09) * s,
          -1.44 + i * .43 + .08 * Math.sin(t * 3), i === 1 ? body : accent);
      }
      ctx.fillStyle = pose.silhouette ? body : "#ff895b";
      ellipse(ctx, hx, hy - .42 * s, .63 * s, .106 * s, -.1);
      ctx.fill();
    } else if (kind.id === "odney") {
      sprout(ctx, hx, hy - .63 * s, .76 * s, -1.06, accent);
      sprout(ctx, hx, hy - .63 * s, .87 * s, .64 + .08 * Math.sin(t * 3), pose.silhouette ? accent : "#85d965");
    }
  }
  if (kind.id === "danger") {
    ctx.fillStyle = pose.silhouette ? body : "#fff8de";
    for (const dx of [-.58, .35]) {
      ctx.beginPath();
      ctx.moveTo(hx + dx * hr, hy + .56 * hr);
      ctx.lineTo(hx + (dx + .13) * hr, hy + .98 * hr);
      ctx.lineTo(hx + (dx + .28) * hr, hy + .55 * hr);
      ctx.fill();
    }
  }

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

  if (kind.id === "hippo") {
    const nose = hx + hr * .1;
    for (const side of [-1, 1]) {
      roundRect(ctx, nose + hr * (.31 * side - .12), hy + hr * .6, hr * .24, hr * .39, hr * .07);
      ctx.fillStyle = "#fffdf3";
      ctx.fill();
      ctx.strokeStyle = shade(body, -.3);
      ctx.lineWidth = .7;
      ctx.stroke();
    }
    ellipse(ctx, nose, hy + hr * .46, hr * .85, hr * .37);
    resinFill(ctx, accent, nose, hy + hr * .46, hr * .8);
    ctx.fillStyle = shade(accent, -.47);
    for (const side of [-1, 1]) {
      ellipse(ctx, nose + side * hr * .4, hy + hr * .4, hr * .085, hr * .11, side * .32);
      ctx.fill();
    }
  } else if (has("snout")) {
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

  if (pose.shades && !pose.silhouette) drawSpyShades(ctx, hx + hr * .1, eyeY, hr, eyeSpread);

  gloss(ctx, hx - hr * 0.35, hy - hr * 0.45, hr * 0.22, hr * 0.12);
  gloss(ctx, -s * 0.45, by - s * 0.4, s * 0.25, s * 0.12);
  if (!pose.silhouette) {
    if (kind.santaHat) drawSantaHat(ctx, hx, hy - hr * 0.5, hr * 1.6, t);
    if (kind.starCrown) drawStarCrown(ctx, hx, hy - hr * 0.57, hr * 1.52, t);
    if (kind.candyCane) drawCandyCane(ctx, s * 1.1, by + s * 0.6, s * 1.3);
    if (kind.bloomWand) drawBloomWand(ctx, s * 0.88, by + s * 0.6, s * 1.42, t);
  }
  ctx.restore();
}

function drawStarCrown(ctx: Ctx, x: number, y: number, w: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-0.42 * w, 0);
  ctx.lineTo(-0.54 * w, -0.48 * w);
  ctx.lineTo(-0.21 * w, -0.24 * w);
  ctx.lineTo(0, -0.59 * w);
  ctx.lineTo(0.21 * w, -0.24 * w);
  ctx.lineTo(0.54 * w, -0.48 * w);
  ctx.lineTo(0.42 * w, 0);
  ctx.closePath();
  pewterFill(ctx, "#ffb82e", 0, -0.27 * w, 0.5 * w);
  roundRect(ctx, -0.47 * w, -0.12 * w, 0.94 * w, 0.17 * w, 0.07 * w);
  resinFill(ctx, "#ffe56a", 0, 0, 0.43 * w);
  star(ctx, 0, -0.16 * w, w * (0.21 + 0.025 * Math.sin(t * 3)), 5, 0.58);
  resinFill(ctx, "#ec58ab", 0, -0.16 * w, 0.18 * w);
  ctx.restore();
}

function drawBloomWand(ctx: Ctx, x: number, y: number, h: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.29 + Math.sin(t * 2.4) * 0.06);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -h);
  ctx.lineWidth = Math.max(2, h * 0.13);
  ctx.strokeStyle = "#207566";
  ctx.stroke();
  ellipse(ctx, -0.11 * h, -0.56 * h, 0.16 * h, 0.08 * h, 0.8);
  resinFill(ctx, "#96eb74", -0.12 * h, -0.58 * h, 0.15 * h);
  ctx.translate(0, -h);
  ctx.rotate(Math.sin(t * 2.2) * 0.22);
  for (let i = 0; i < 5; i++) {
    ctx.rotate(Math.PI * 2 / 5);
    circle(ctx, 0, -0.18 * h, 0.13 * h);
    resinFill(ctx, "#ff79c4", 0, -0.18 * h, 0.13 * h);
  }
  circle(ctx, 0, 0, h * 0.13);
  resinFill(ctx, "#fff365", 0, 0, h * 0.13);
  star(ctx, h * 0.28, -h * 0.31, h * (0.09 + 0.05 * Math.sin(t * 5)), 4);
  ctx.fillStyle = "#fff69f";
  ctx.fill();
  ctx.restore();
}

// A floppy red Santa hat with a white trim and bobble, sitting on a head whose top is at (x, y).
export function drawSantaHat(ctx: Ctx, x: number, y: number, width: number, t: number): void {
  const w = width;
  const sway = Math.sin(t * 2.2) * w * 0.04;
  const tipX = x + w * 0.62 + sway;
  const tipY = y - w * 0.3;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.46, y + w * 0.08);
  ctx.quadraticCurveTo(x - w * 0.25, y - w * 0.85, x + w * 0.15, y - w * 0.8);
  ctx.quadraticCurveTo(x + w * 0.5, y - w * 0.7, tipX, tipY);
  ctx.quadraticCurveTo(x + w * 0.3, y - w * 0.35, x + w * 0.46, y + w * 0.08);
  ctx.closePath();
  resinFill(ctx, "#e8364b", x, y - w * 0.3, w * 0.5);
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x - w * 0.52, y - w * 0.06, w * 1.04, w * 0.2, w * 0.1);
  ctx.fill();
  circle(ctx, tipX, tipY, w * 0.11);
  ctx.fill();
}

// A little red and white striped candy cane, standing with its foot at (x, y).
export function drawCandyCane(ctx: Ctx, x: number, y: number, height: number): void {
  const h = height;
  const r = h * 0.18;
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - h + r);
    ctx.arc(x + r, y - h + r, r, Math.PI, 0);
  };
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(2, h * 0.14);
  ctx.strokeStyle = "#ffffff";
  path();
  ctx.stroke();
  ctx.strokeStyle = "#e8364b";
  ctx.setLineDash([Math.max(1.5, h * 0.1), Math.max(1.5, h * 0.1)]);
  path();
  ctx.stroke();
  ctx.setLineDash([]);
}

// Food shares the freight drawing path. A tied sheaf stays legible even at
// the four-pixel radius used for each cargo item on a belt or in a truck.
function grassBundle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 10, r / 10);
  ctx.rotate(.28);
  ctx.beginPath();
  ctx.moveTo(-6, 9);
  ctx.lineTo(-4, 3);
  ctx.lineTo(-10, -7);
  ctx.lineTo(-4, -5);
  ctx.lineTo(0, -11);
  ctx.lineTo(4, -5);
  ctx.lineTo(10, -7);
  ctx.lineTo(4, 3);
  ctx.lineTo(6, 9);
  ctx.closePath();
  ctx.fillStyle = "#80dc50";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#17503f";
  ctx.stroke();
  for (const side of [-1, 0, 1]) {
    ellipse(ctx, side * 5.5, side ? -5.5 : -8, 2.3, 3.6, side * .62);
    ctx.fillStyle = "#ffe976";
    ctx.fill();
  }
  roundRect(ctx, -6, 1, 12, 4, 2);
  ctx.fillStyle = "#b13d3d";
  ctx.fill();
  ctx.fillStyle = "#ffac6c";
  ctx.fillRect(-4, 1, 8, 1);
  ctx.restore();
}

// A sparkle gem, drawn as a glass marble with a colored swirl inside.
export function drawGem(ctx: Ctx, level: number, x: number, y: number, r: number, t: number): void {
  if (level === GRASS) return grassBundle(ctx, x, y, r);
  const color = gemColor(level);
  const rainbow = level >= TOP_GEM;
  ctx.save();
  // Glass body.
  circle(ctx, x, y, r);
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
  if (rainbow) {
    body.addColorStop(0, "#ffffff");
    body.addColorStop(0.6, "#f4ecff");
    body.addColorStop(1, "#cdbdf0");
  } else {
    body.addColorStop(0, color.light);
    body.addColorStop(0.55, color.fill);
    body.addColorStop(1, shade(color.fill, -0.32));
  }
  ctx.fillStyle = body;
  ctx.fill();

  // Swirl ribbons inside the glass, turning slowly.
  ctx.save();
  circle(ctx, x, y, r * 0.96);
  ctx.clip();
  ctx.lineCap = "round";
  const turn = level * 1.7 + t * 0.35;
  const ribbons = rainbow ? RAINBOW_STOPS.length : 3;
  for (let i = 0; i < ribbons; i += 1) {
    const angle = turn + (i / ribbons) * Math.PI * 2;
    const ax = x + Math.cos(angle) * r * 0.95;
    const ay = y + Math.sin(angle) * r * 0.95;
    const bx = x + Math.cos(angle + Math.PI * 0.9) * r * 0.95;
    const by = y + Math.sin(angle + Math.PI * 0.9) * r * 0.95;
    const c1x = x + Math.cos(angle + Math.PI * 0.45) * r * 0.1;
    const c1y = y + Math.sin(angle + Math.PI * 0.45) * r * 0.1;
    const c2x = x + Math.cos(angle + Math.PI * 1.4) * r * 0.55;
    const c2y = y + Math.sin(angle + Math.PI * 1.4) * r * 0.55;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, bx, by);
    if (rainbow) {
      ctx.strokeStyle = RAINBOW_STOPS[i] ?? "#ffffff";
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = r * 0.2;
    } else {
      ctx.strokeStyle = i === 1 ? "#ffffff" : shade(color.fill, -0.38);
      ctx.globalAlpha = i === 1 ? 0.6 : 0.7;
      ctx.lineWidth = r * (i === 1 ? 0.16 : 0.26);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Rim, glow along the bottom edge, and a shine on top like real glass.
  circle(ctx, x, y, r);
  ctx.strokeStyle = rainbow ? "#ffffff" : shade(color.fill, -0.42);
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = r * 0.12;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, Math.PI * 0.15, Math.PI * 0.65);
  ctx.stroke();
  ctx.globalAlpha = 0.75;
  ellipse(ctx, x - r * 0.33, y - r * 0.4, r * 0.34, r * 0.18, -0.6);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.globalAlpha = 1;
  circle(ctx, x - r * 0.12, y - r * 0.55, r * 0.07);
  ctx.fill();
  ctx.restore();

  const twinkle = (Math.sin(t * 3 + x * 0.3 + y * 0.2) + 1) / 2;
  if (twinkle > 0.75) {
    ctx.save();
    ctx.globalAlpha = (twinkle - 0.75) / 0.25;
    ctx.fillStyle = "#ffffff";
    star(ctx, x + r * 0.45, y - r * 0.45, r * 0.32, 4, 0.3);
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

// The pewter dwarf miner from Dwarf Metal Mountain. size is about one tunnel cell.
export function drawDwarf(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  facing: "up" | "down" | "left" | "right",
  t: number,
  blink: boolean,
  hasPump = true,
): void {
  const s = size / 32;
  const flip = facing === "left" ? -1 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  if (blink && Math.floor(t * 10) % 2 === 0) ctx.globalAlpha = 0.4;
  // Body.
  ellipse(ctx, 0, 6, 10, 9);
  pewterFill(ctx, "#a7adb6", 0, 6, 10);
  // Beard.
  ctx.beginPath();
  ctx.moveTo(-8, -2);
  ctx.quadraticCurveTo(0, 16, 8, -2);
  ctx.closePath();
  pewterFill(ctx, "#bfc4cc", 0, 4, 8);
  // Face.
  circle(ctx, 0, -5, 7);
  pewterFill(ctx, "#c8ccd3", 0, -5, 7);
  ctx.fillStyle = "#2b2140";
  circle(ctx, -2.5, -6, 1.2);
  ctx.fill();
  circle(ctx, 2.5, -6, 1.2);
  ctx.fill();
  ctx.fillStyle = "#9aa0a8";
  circle(ctx, 0, -3.5, 1.8);
  ctx.fill();
  // Helmet with a lamp.
  ctx.beginPath();
  ctx.arc(0, -8, 8.5, Math.PI, 0);
  ctx.closePath();
  pewterFill(ctx, "#a7adb6", 0, -11, 8);
  circle(ctx, 0, -13, 2.6);
  ctx.fillStyle = "#fffbe0";
  ctx.fill();
  // Pump nozzle in hand, pointing the way the dwarf faces.
  if (!hasPump) {
    ctx.restore();
    return;
  }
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

// A critter from the mine. Each kind has its own little feature on top of
// the round fuzzy body and mining goggles.
export function drawCritter(ctx: Ctx, kindId: string, color: string, x: number, y: number, r: number, t: number, walking: boolean): void {
  if (kindId === "crabby") {
    drawCrab(ctx, x, y, r * 1.3, t, walking);
    return;
  }
  if (kindId === "flutterquartz" || kindId === "mossback") {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 100, r / 100);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (kindId === "flutterquartz") drawFlutterquartz(ctx, color, t, walking);
    else drawMossback(ctx, color, t, walking);
    ctx.restore();
    return;
  }
  if (kindId === "glumbug") {
    ctx.strokeStyle = shade(color, -0.35);
    ctx.lineWidth = Math.max(1, r * 0.1);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.25, y - r * 0.8);
      ctx.quadraticCurveTo(x + side * r * 0.5, y - r * 1.4, x + side * r * 0.75, y - r * 1.3);
      ctx.stroke();
      ctx.fillStyle = "#fff3a0";
      circle(ctx, x + side * r * 0.75, y - r * 1.3, r * 0.14);
      ctx.fill();
    }
  } else if (kindId === "mossbun") {
    for (const side of [-1, 1]) {
      ellipse(ctx, x + side * r * 0.45, y - r * 1.0, r * 0.2, r * 0.42, side * 0.4);
      ctx.fillStyle = "#4fbf6a";
      ctx.fill();
    }
  }
  drawGrumpling(ctx, color, x, y, r, 0, walking ? t : 0);
  if (kindId === "snorble") {
    ellipse(ctx, x, y + r * 0.35, r * 0.32, r * 0.22);
    ctx.fillStyle = shade(color, -0.15);
    ctx.fill();
    ctx.fillStyle = shade(color, -0.5);
    circle(ctx, x - r * 0.1, y + r * 0.35, r * 0.06);
    ctx.fill();
    circle(ctx, x + r * 0.1, y + r * 0.35, r * 0.06);
    ctx.fill();
  } else if (kindId === "clinker") {
    ctx.beginPath();
    ctx.arc(x, y - r * 0.55, r * 0.75, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fillStyle = "#b9b4c8";
    ctx.fill();
    ctx.fillStyle = "#fff3a0";
    circle(ctx, x, y - r * 1.05, r * 0.14);
    ctx.fill();
  }
}

// Both bosses are drawn in local coordinates, including in miniature inside balloons.
function drawBossFace(ctx: Ctx, color: string, y: number): void {
  ellipse(ctx, 0, y, 63, 48);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#332351";
  ctx.lineWidth = 7;
  ctx.stroke();
  for (const x of [-26, 26]) {
    ellipse(ctx, x, y - 5, 11, 17);
    ctx.fillStyle = "#30213e";
    ctx.fill();
    circle(ctx, x - 3, y - 11, 5);
    ctx.fillStyle = "#fff";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, y + 9, 12, 0.32, Math.PI - 0.32);
  ctx.stroke();
}

function drawFlutterquartz(ctx: Ctx, color: string, t: number, walking: boolean): void {
  ctx.translate(0, Math.sin(t * 4) * 9);
  const spread = 0.84 + 0.16 * Math.cos(t * (walking ? 15 : 6));
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * spread, 1);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#562378";
    ctx.beginPath();
    ctx.moveTo(12, 5);
    ctx.bezierCurveTo(44, -90, 130, -125, 168, -109);
    ctx.quadraticCurveTo(183, -40, 114, 8);
    ctx.bezierCurveTo(169, 71, 72, 126, 12, 32);
    ctx.closePath();
    const wing = ctx.createLinearGradient(75, -108, 75, 80);
    wing.addColorStop(0, "#8ffbff");
    wing.addColorStop(0.48, color);
    wing.addColorStop(1, "#fc84b4");
    ctx.fillStyle = wing;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(74, -15);
    ctx.lineTo(97, -68);
    ctx.lineTo(138, -80);
    ctx.lineTo(115, -29);
    ctx.closePath();
    ctx.fillStyle = "#fffbd1";
    ctx.fill();
    ctx.stroke();
    circle(ctx, 92, 36, 13);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, -10);
    ctx.quadraticCurveTo(13, -85, 56, -99);
    ctx.stroke();
    circle(ctx, 56, -99, 12);
    ctx.fillStyle = "#ffdc58";
    ctx.fill();
    ctx.restore();
  }
  ellipse(ctx, 0, 51, 30, 53);
  ctx.fillStyle = "#733788";
  ctx.fill();
  drawBossFace(ctx, "#ffebfd", 0);
}

function drawMossback(ctx: Ctx, color: string, t: number, walking: boolean): void {
  const stride = walking ? Math.sin(t * 6) * 13 : 0;
  ctx.strokeStyle = "#153d43";
  ctx.lineWidth = 8;
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 96, 65 + side * stride, 40, 31, -side * 0.5);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
  ctx.translate(0, Math.sin(t * 3) * 4);
  ellipse(ctx, 0, -5, 136, 94);
  ctx.fillStyle = "#136658";
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 0, 1]) {
    ellipse(ctx, side * 77, side ? -9 : -40, 37, 47, side * 0.6);
    ctx.fillStyle = color;
    ctx.fill();
    circle(ctx, side * 77, side ? -19 : -52, 13 + Math.sin(t * 4) * 4);
    ctx.fillStyle = "#ecff90";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-44, -82);
  ctx.lineTo(-58, -129);
  ctx.lineTo(-24, -109);
  ctx.lineTo(0, -147);
  ctx.lineTo(24, -109);
  ctx.lineTo(58, -129);
  ctx.lineTo(44, -82);
  ctx.closePath();
  ctx.fillStyle = "#ffdc58";
  ctx.fill();
  ctx.stroke();
  drawBossFace(ctx, "#b6ef83", 58);
}

// Crabby Red Belly, the first boss of the mine: a red crab with six legs and two big claws.
export function drawCrab(ctx: Ctx, x: number, y: number, r: number, t: number, walking: boolean): void {
  const scuttle = walking ? Math.sin(t * 12) : 0;
  ctx.strokeStyle = "#b52b25";
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 3; leg += 1) {
      const lift = (leg % 2 === 0 ? scuttle : -scuttle) * r * 0.12;
      const ax = x + side * r * (0.45 + leg * 0.12);
      const ay = y + r * (0.05 + leg * 0.18);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + side * r * 0.45, ay - r * 0.15 + lift);
      ctx.lineTo(ax + side * r * 0.6, ay + r * 0.35 + lift);
      ctx.stroke();
    }
  }
  ctx.lineCap = "butt";
  // Claws.
  for (const side of [-1, 1]) {
    const cx = x + side * r * 0.95;
    const cy = y - r * 0.65 + scuttle * r * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.45, y - r * 0.2);
    ctx.lineTo(cx, cy + r * 0.2);
    ctx.stroke();
    ctx.beginPath();
    const mouth = side > 0 ? -Math.PI / 4 : (-3 * Math.PI) / 4;
    const snap = 0.35 + Math.abs(scuttle) * 0.2;
    ctx.arc(cx, cy, r * 0.32, mouth + snap, mouth - snap + Math.PI * 2);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    resinFill(ctx, "#e8453c", cx, cy, r * 0.32);
  }
  // Shell and red belly.
  ellipse(ctx, x, y, r * 0.75, r * 0.55);
  resinFill(ctx, "#e8453c", x, y, r * 0.75);
  ellipse(ctx, x, y + r * 0.18, r * 0.45, r * 0.25);
  ctx.fillStyle = "#ff8a7a";
  ctx.fill();
  // Eyes on stalks, with a grumpy brow.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#b52b25";
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.2, y - r * 0.45);
    ctx.lineTo(x + side * r * 0.25, y - r * 0.75);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    circle(ctx, x + side * r * 0.25, y - r * 0.8, r * 0.14);
    ctx.fill();
    ctx.fillStyle = "#2b2140";
    circle(ctx, x + side * r * 0.25, y - r * 0.78, r * 0.07);
    ctx.fill();
    ctx.strokeStyle = "#2b2140";
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.12, y - r * 0.98);
    ctx.lineTo(x + side * r * 0.38, y - r * 0.9);
    ctx.stroke();
  }
  gloss(ctx, x - r * 0.35, y - r * 0.25, r * 0.2, r * 0.1);
}

// A see-through latex balloon around a critter. fill goes from 0 (just
// starting) to 1 (full, floating away). With a string when it is tied.
export function drawLatexBalloon(
  ctx: Ctx,
  kindId: string,
  color: string,
  x: number,
  y: number,
  r: number,
  fill: number,
  t: number,
  stringLength = 0,
): void {
  const size = r * (0.75 + 0.5 * Math.max(0, Math.min(1, fill)));
  const wobble = 1 + Math.sin(t * 7 + x) * 0.02;
  if (stringLength > 0) {
    const sway = Math.sin(t * 1.7 + x * 0.1) * size * 0.15;
    ctx.strokeStyle = "rgba(80, 60, 90, 0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 1.1);
    ctx.quadraticCurveTo(x + sway, y + size * 1.1 + stringLength / 2, x - sway * 0.5, y + size * 1.1 + stringLength);
    ctx.stroke();
  }
  // The critter floats inside, a little smaller.
  drawCritter(ctx, kindId, color, x, y + size * 0.05, size * 0.42, t, false);
  ctx.save();
  ellipse(ctx, x, y, size * 0.95 * wobble, size * 1.08);
  ctx.globalAlpha = 0.38;
  const latex = ctx.createRadialGradient(x - size * 0.3, y - size * 0.4, size * 0.1, x, y, size * 1.1);
  latex.addColorStop(0, "#ffffff");
  latex.addColorStop(0.5, color);
  latex.addColorStop(1, shade(color, -0.25));
  ctx.fillStyle = latex;
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = shade(color, -0.2);
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.stroke();
  ctx.restore();
  // Knot.
  ctx.beginPath();
  ctx.moveTo(x - size * 0.13, y + size * 1.16);
  ctx.lineTo(x + size * 0.13, y + size * 1.16);
  ctx.lineTo(x, y + size * 1.03);
  ctx.closePath();
  ctx.fillStyle = shade(color, -0.25);
  ctx.fill();
  gloss(ctx, x - size * 0.4, y - size * 0.5, size * 0.2, size * 0.13);
}

// A pewter dwarf figure from Dwarf Metal Mountain, standing on (x, y).
// The metal is the same for every dwarf; the hat and its paint tell them apart.
export function drawPewterDwarf(ctx: Ctx, kind: CreatureKind, x: number, y: number, size: number, t: number, pose: CreaturePose): void {
  const s = size;
  const bounce = Math.sin(Math.min(1, pose.hop) * Math.PI) * s * 0.7;
  const metal = pose.silhouette ? "#cfc6dd" : kind.body;
  const paint = pose.silhouette ? "#b4aac6" : kind.accent;
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#3b2b4f";
  ellipse(ctx, x, y + s * 0.05, s * 0.95, s * 0.26);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y - bounce);
  ctx.scale(pose.facing, 1);
  // A little round pewter base, like a tabletop figure.
  ellipse(ctx, 0, -s * 0.08, s * 0.85, s * 0.25);
  pewterFill(ctx, shade(metal, -0.1), 0, -s * 0.1, s * 0.8);
  // Boots and body.
  ellipse(ctx, 0, -s * 0.75, s * 0.78, s * 0.72);
  pewterFill(ctx, metal, 0, -s * 0.75, s * 0.8);
  // Belt with a painted buckle.
  ctx.fillStyle = shade(metal, -0.3);
  ctx.fillRect(-s * 0.72, -s * 0.72, s * 1.44, s * 0.16);
  if (!pose.silhouette) {
    ctx.fillStyle = paint;
    ctx.fillRect(-s * 0.12, -s * 0.75, s * 0.24, s * 0.22);
  }
  // Beard.
  ctx.beginPath();
  ctx.moveTo(-s * 0.48, -s * 1.42);
  ctx.quadraticCurveTo(-s * 0.4, -s * 0.55, 0, -s * 0.48);
  ctx.quadraticCurveTo(s * 0.4, -s * 0.55, s * 0.48, -s * 1.42);
  ctx.closePath();
  pewterFill(ctx, shade(metal, 0.1), 0, -s * 1, s * 0.5);
  ctx.strokeStyle = shade(metal, -0.25);
  ctx.lineWidth = 0.8;
  for (const offset of [-0.2, 0, 0.2]) {
    ctx.beginPath();
    ctx.moveTo(s * offset, -s * 1.25);
    ctx.lineTo(s * offset * 0.8, -s * 0.7);
    ctx.stroke();
  }
  // Face.
  circle(ctx, 0, -s * 1.55, s * 0.42);
  pewterFill(ctx, shade(metal, 0.2), 0, -s * 1.55, s * 0.42);
  ctx.fillStyle = shade(metal, -0.55);
  circle(ctx, -s * 0.15, -s * 1.6, s * 0.06);
  ctx.fill();
  circle(ctx, s * 0.15, -s * 1.6, s * 0.06);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -s * 1.46, s * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = shade(metal, 0.05);
  ctx.fill();
  // Hat.
  const hatY = -s * 1.85;
  ctx.beginPath();
  if (pose.silhouette || (!kind.santaHat && !kind.starCrown)) switch (kind.dwarf) {
    case "helmet":
      ctx.arc(0, hatY + s * 0.05, s * 0.48, Math.PI, 0);
      ctx.closePath();
      pewterFill(ctx, metal, 0, hatY, s * 0.48);
      ctx.fillStyle = paint;
      ctx.fillRect(-s * 0.5, hatY, s, s * 0.1);
      break;
    case "lamp":
      ctx.arc(0, hatY + s * 0.05, s * 0.46, Math.PI, 0);
      ctx.closePath();
      pewterFill(ctx, metal, 0, hatY, s * 0.46);
      circle(ctx, 0, hatY - s * 0.12, s * 0.14);
      ctx.fillStyle = pose.silhouette ? paint : `rgba(255, 236, 140, ${0.75 + Math.sin(t * 4) * 0.2})`;
      ctx.fill();
      break;
    case "goggles":
      ctx.arc(0, hatY + s * 0.05, s * 0.44, Math.PI, 0);
      ctx.closePath();
      pewterFill(ctx, metal, 0, hatY, s * 0.44);
      for (const side of [-1, 1]) {
        circle(ctx, side * s * 0.18, hatY - s * 0.02, s * 0.13);
        ctx.fillStyle = paint;
        ctx.fill();
        ctx.strokeStyle = shade(metal, -0.4);
        ctx.stroke();
      }
      break;
    case "crystal":
      ctx.moveTo(-s * 0.42, hatY + s * 0.08);
      ctx.lineTo(-s * 0.3, hatY - s * 0.35);
      ctx.lineTo(-s * 0.1, hatY - s * 0.1);
      ctx.lineTo(0, hatY - s * 0.55);
      ctx.lineTo(s * 0.1, hatY - s * 0.1);
      ctx.lineTo(s * 0.3, hatY - s * 0.35);
      ctx.lineTo(s * 0.42, hatY + s * 0.08);
      ctx.closePath();
      pewterFill(ctx, metal, 0, hatY - s * 0.2, s * 0.45);
      ctx.fillStyle = paint;
      star(ctx, 0, hatY - s * 0.5, s * 0.12, 4, 0.45);
      ctx.fill();
      break;
    default:
      ctx.moveTo(-s * 0.46, hatY + s * 0.08);
      ctx.quadraticCurveTo(-s * 0.1, hatY - s * 0.5, s * 0.25 + Math.sin(t * 2) * s * 0.04, hatY - s * 0.85);
      ctx.quadraticCurveTo(s * 0.15, hatY - s * 0.3, s * 0.46, hatY + s * 0.08);
      ctx.closePath();
      pewterFill(ctx, metal, 0, hatY - s * 0.3, s * 0.5);
      ctx.fillStyle = paint;
      circle(ctx, s * 0.25 + Math.sin(t * 2) * s * 0.04, hatY - s * 0.85, s * 0.09);
      ctx.fill();
      break;
  }
  if (!pose.silhouette) {
    if (kind.santaHat) drawSantaHat(ctx, 0, hatY + s * 0.05, s * 1.0, t);
    if (kind.starCrown) drawStarCrown(ctx, 0, hatY, s * 1.12, t);
    if (kind.candyCane) drawCandyCane(ctx, s * 0.85, -s * 0.3, s * 1.1);
    if (kind.bloomWand) drawBloomWand(ctx, s * 0.58, -s * 0.17, s * 1.23, t);
  }
  // A shine on the metal, so it reads as pewter and not paint.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, -s * 0.35, -s * 0.95, s * 0.08, s * 0.28, 0.3);
  ctx.fill();
  ctx.restore();
  if (pose.shades && !pose.silhouette) drawSpyShades(ctx, 0, -s * 1.6, s * .54, s * .18);
  ctx.restore();
}
