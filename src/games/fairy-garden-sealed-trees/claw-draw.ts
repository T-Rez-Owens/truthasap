import { capsuleX, CLAW_X, getClawTarget, GRIP, type ClawPrize, type ClawState } from "./claw";
import { findCreatureKind } from "./creatures";
import { circle, drawCreature, ellipse, roundRect, star } from "./draw";
import { findClothingItem, wearClothingItem } from "./clothes";

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const INK = "#47365c";
const GOLD = "#ffbf45";
const PAPER = "#fff8db";
const BELT_Y = 384;
const BASKET_X = 338;

function paint(ctx: Ctx, color: Paint, edge = "", width = 3): void {
  ctx.fillStyle = color;
  ctx.fill();
  if (edge) {
    ctx.lineWidth = width;
    ctx.strokeStyle = edge;
    ctx.stroke();
  }
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, color: Paint, edge = ""): void {
  roundRect(ctx, x, y, w, h, radius);
  paint(ctx, color, edge);
}

function dot(ctx: Ctx, x: number, y: number, r: number, color: Paint, edge = ""): void {
  circle(ctx, x, y, r);
  paint(ctx, color, edge);
}

function line(ctx: Ctx, x: number, y: number, u: number, v: number, width: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function label(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, max = 1000): void {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px ui-rounded, "Nunito", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y, max);
}

function meadow(ctx: Ctx, t: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 348);
  sky.addColorStop(0, "#70d4ed");
  sky.addColorStop(1, "#fff6cc");
  box(ctx, 0, 0, 1000, 600, 0, sky);
  dot(ctx, 820, 160, 75, "#fff6b977");
  dot(ctx, 820, 160, 61, "#fff6b9");
  for (const x of [82, 325, 498, 902]) {
    const y = x === 498 ? 94 : 170;
    const drift = Math.sin(x + t * 0.3) * 16;
    for (const i of [-1, 0, 1]) {
      ellipse(ctx, x + i * 44 + drift, y + 14 * Math.abs(i), 42, i ? 22 : 37);
      paint(ctx, "#fffcef");
    }
  }
  for (let i = 0; i < 6; i++) {
    ellipse(ctx, i * 210, 357, 233, 120 - 42 * (i % 2));
    paint(ctx, i % 2 ? "#8ecfa7" : "#81c4ae");
  }
  for (let i = 0; i < 22; i++) {
    const x = 49 * i;
    const y = 312 + Math.sin(i * 0.8) * 26;
    dot(ctx, x, y, 41, "#60ae78");
    dot(ctx, x + 15, y + 5, 37, "#8acb69");
    dot(ctx, x - 3, y - 13, 5, i % 2 ? "#fff8c9" : "#ffb0ba");
  }
  box(ctx, 0, 350, 1000, 176, 0, "#c69a72");
  for (let i = 0; i < 21; i++) {
    const x = i * 53;
    const y = 354 + Math.sin(i) * 7;
    ellipse(ctx, x, y, 67, 19);
    paint(ctx, "#add874");
    ellipse(ctx, x, y + 89 + Math.cos(i * 3) * 46, 44, 8);
    paint(ctx, "#a87462");
    line(ctx, x - 24, y + 87 + Math.cos(i * 3) * 46, x - 9, y + 87 + Math.cos(i * 3) * 46, 3, "#d6aa7f");
  }
}

function capsule(ctx: Ctx, prize: ClawPrize | null, x: number, y: number, t: number, lit = false): void {
  const gleam = ctx.createRadialGradient(x - 14, y - 17, 4, x, y, 40);
  gleam.addColorStop(0, "#fffef8");
  gleam.addColorStop(0.85, lit ? "#b0fff1" : "#e4d9ff");
  gleam.addColorStop(1, lit ? "#4fffbf" : "#96cfff");
  dot(ctx, x, y, 40, gleam, lit ? "#136558" : INK);
  if (prize) {
    const kind = wearClothingItem(findCreatureKind(prize.kindId), prize.itemId);
    drawCreature(ctx, kind, x - 3, y + 25, kind.ears === "long" ? 17 : 21, t,
      { facing: 1, happy: lit, hop: 0 });
  } else {
    star(ctx, x, y, 26, 5, 0.56);
    paint(ctx, "#ffe270", "#d88b34");
  }
  ellipse(ctx, x - 23, y - 21, 10, 4, -0.7);
  paint(ctx, "#ffffffcf");
  dot(ctx, x - 31, y - 10, 3, "white");
}

function conveyor(ctx: Ctx, state: ClawState, t: number): void {
  const target = getClawTarget(state);
  box(ctx, 410, 425, 570, 72, 29, "#735f82", INK);
  box(ctx, 415, 432, 560, 58, 27, INK);
  ctx.save();
  ctx.beginPath();
  ctx.rect(413, 320, 563, 178);
  ctx.clip();
  const lit = target !== null;
  if (state.grab === null && state.phase !== "lost") {
    const color = lit ? "#85ffd8" : "#fff8cd";
    box(ctx, CLAW_X - GRIP, 320, GRIP * 2, 108, 6, color + "8c");
    for (const dir of [-1, 1]) {
      const edge = CLAW_X + dir * GRIP;
      line(ctx, edge, 321, edge, 422, 3, color);
    }
  }
  for (let i = 0; i < 12; i++) {
    line(ctx, 414 + i * 55, 493, 421 + i * 55, 493, 4, "#a58eab");
  }
  state.prizes.forEach((prize, index) => {
    let x = capsuleX(state, index);
    const clock = state.grab ?? 0;
    if (state.caught === index && clock >= 0.46) return;
    // A near miss nudges the capsule aside as the fingers descend.
    if (state.caught === null && clock > 0) {
      const nudge = ease(clock, 0.21, 0.46) - ease(clock, 0.77, 1.09);
      x += Math.sign(x - CLAW_X) * Math.max(0, 110 - Math.abs(x - CLAW_X)) * nudge;
    }
    // The belt turns away at either end. Keep the entire nameplate visible.
    const scale = Math.min(1, (x - 418) / 75, (972 - x) / 75);
    if (scale <= 0) return;
    ctx.save();
    ctx.translate(x, 425);
    ctx.scale(scale, scale);
    ctx.translate(-x, -425);
    const selected = target === index;
    if (selected) dot(ctx, x, BELT_Y, 47 + Math.sin(t * 12) * 2, "#6ffac2", "white");
    capsule(ctx, prize, x, BELT_Y, t, selected);
    box(ctx, x - 75, 432, 150, 51, 13, selected ? "#8cffe0" : PAPER);
    label(ctx, prize ? findClothingItem(prize.itemId).name : "Wish star", x, 446, 17, INK, 140);
    label(ctx, prize ? findCreatureKind(prize.kindId).name : "Bonus prize", x, 468, 15, "#745085", 140);
    ctx.restore();
  });
  ctx.restore();
}

function cab(ctx: Ctx, t: number): void {
  ellipse(ctx, 154, 453, 132, 16);
  paint(ctx, "#7e4a4c82");
  box(ctx, 44, 387, 217, 65, 34, "#615978", INK);
  for (let i = 0; i < 5; i++) {
    const x = 74 + 39 * i;
    dot(ctx, x, 420, 18, "#ad9cb2", INK);
    dot(ctx, x, 420, 8, GOLD, INK);
    line(ctx, x - 9, 394, x + 9, 394, 5, "#a58eab");
    line(ctx, x - 9, 445, x + 9, 445, 5, "#40324b");
  }
  box(ctx, 59, 303, 162, 87, 18, "#e17c3d", INK);
  box(ctx, 95, 211, 120, 148, 27, GOLD, INK);
  box(ctx, 104, 226, 102, 109, 20, "#73c2d9", INK);
  box(ctx, 92, 205, 127, 20, 10, "#ffe06b", INK);
  box(ctx, 110, 189, 18, 16, 6, Math.sin(t * 5) > 0 ? "#fff59a" : "#ff826a", INK);
  line(ctx, 118, 245, 136, 235, 5, "#dff9fa");
  drawCreature(ctx, findCreatureKind("piglet"), 151, 323, 32, t,
    { facing: 1, happy: true, hop: 0 });
  line(ctx, 174, 331, 191, 307, 6, INK);
  dot(ctx, 191, 307, 7, "#f16872", INK);
  box(ctx, 40, 330, 223, 51, 16, GOLD, INK);
  for (let i = 0; i < 4; i++) line(ctx, 60 + i * 13, 348, 60 + i * 13, 364, 6, INK);
  star(ctx, 158, 355, 20, 5, 0.58);
  paint(ctx, PAPER, "#d07b35");
}

function ease(t: number, start: number, end: number): number {
  const k = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return k * k * (3 - 2 * k);
}

function boom(ctx: Ctx, x: number, y: number, u: number, v: number): void {
  const len = Math.hypot(u - x, v - y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(v - y, u - x));
  line(ctx, 0, 0, len, 0, 38, INK);
  line(ctx, 0, 0, len, 0, 32, "#e78b36");
  line(ctx, 0, -4, len, -4, 24, GOLD);
  line(ctx, 18, -10, len - 18, -10, 5, "#ffe583");
  line(ctx, 28, 0, 40, 24, 7, INK);
  line(ctx, len - 32, 0, len - 24, 24, 7, INK);
  line(ctx, 40, 24, len - 24, 24, 12, INK);
  line(ctx, 40, 24, len - 24, 24, 7, "#d3efff");
  line(ctx, 40, 24, len * 0.52, 24, 17, INK);
  line(ctx, 40, 24, len * 0.52, 24, 10, "#fb8354");
  ctx.restore();
}

function excavator(ctx: Ctx, state: ClawState, t: number): void {
  const clock = state.grab ?? 0;
  const success = state.caught !== null;
  const descend = ease(clock, 0, 0.46) - ease(clock, 0.69, 1.2);
  const grip = ease(clock, 0.46, 0.69) - ease(clock, success ? 2.05 : 1.1, success ? 2.28 : 1.4);
  const swing = success ? ease(clock, 1.2, 2.05) : 0;
  const offset = state.caught === null ? 0 : capsuleX(state, state.caught) - CLAW_X;
  const x = CLAW_X + offset * descend + (BASKET_X - CLAW_X) * swing;
  const y = 201 + (BELT_Y - 74 - 201) * descend + 26 * swing - 12 * Math.sin(Math.PI * swing);

  // Intersect two fixed-length boom arcs at the upper of the two elbows.
  const dx = x - 240;
  const dy = y - 344;
  const distance = Math.hypot(dx, dy);
  const reach = (234 ** 2 - 220 ** 2 + distance ** 2) / (2 * distance);
  const lift = Math.sqrt(Math.max(0, 234 ** 2 - reach ** 2));
  const jointX = 240 + (dx * reach + dy * lift) / distance;
  const jointY = 344 + (dy * reach - dx * lift) / distance;
  boom(ctx, 240, 344, jointX, jointY);
  boom(ctx, jointX, jointY, x, y);
  cab(ctx, t);
  for (const [a, b] of [[240, 344], [jointX, jointY], [x, y]] as const) {
    dot(ctx, a, b, 19, "#ffab42", INK);
    dot(ctx, a, b, 10, "#c0dbe9", INK);
    dot(ctx, a - 2, b - 3, 4, "white");
  }
  if (state.caught !== null && clock >= 0.46) {
    // The open claw releases its cargo into the basket.
    const fall = Math.min(1, Math.max(0, (clock - 2.22) / 0.4));
    capsule(ctx, state.prizes[state.caught] ?? null, x, y + 74 + fall * fall * 104, t, true);
  }
  for (const side of [-1, 1]) {
    const elbow = x + side * (65 - (success ? 16 : 36) * grip);
    const tip = x + side * (59 - (success ? 37 : 57) * grip);
    for (const [color, width] of [[INK, 16], ["#c5e0ed", 10]] as const) {
      ctx.beginPath();
      ctx.moveTo(x + side * 15, y + 17);
      ctx.lineTo(elbow, y + 53);
      ctx.quadraticCurveTo(elbow + side * 7, y + 92, tip, y + 112);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    dot(ctx, elbow, y + 53, 9, GOLD, INK);
  }
  box(ctx, x - 29, y + 11, 58, 24, 10, "#f68747", INK);
  const lock = getClawTarget(state) !== null || success;
  dot(ctx, x, y + 23, 7, lock ? "#51ffd1" : "#fff5b3", INK);

  box(ctx, BASKET_X - 53, 415, 106, 62, 10, "#ac5a42", INK);
  box(ctx, BASKET_X - 59, 409, 118, 20, 7, "#ffb463", INK);
  for (const side of [-1, 1]) {
    line(ctx, BASKET_X + side * 19, 465, BASKET_X + side * 40, 441, 8, "#ec954c");
  }
  star(ctx, BASKET_X, 445, 23, 5, 0.55);
  paint(ctx, "#ffdf65", INK);
}

function instructions(ctx: Ctx, state: ClawState, t: number): void {
  box(ctx, 18, 14, 381, 59, 30, INK);
  label(ctx, "Costume Claw", 147, 43, 29, PAPER);
  label(ctx, "Muddy Meadows", 323, 44, 14, "#ffd59a");
  box(ctx, 783, 14, 199, 59, 30, INK);
  label(ctx, state.triesLeft === 1 ? "1 try" : state.triesLeft + " tries", 840, 44, 20, PAPER);
  for (let i = 0; i < 3; i++) {
    star(ctx, 892 + 30 * i, 44, 13, 5, 0.55);
    paint(ctx, i < state.triesLeft ? "#ffdb59" : "#806f91");
  }

  box(ctx, 0, 512, 1000, 88, 0, INK);
  if (state.phase === "won" || state.phase === "lost") {
    const won = state.phase === "won";
    const reward = state.prize
      ? findClothingItem(state.prize.itemId).name + " for " + findCreatureKind(state.prize.kindId).name
      : "One wish star";
    box(ctx, 224, 103, 552, 141, 36, PAPER, INK);
    if (won) {
      capsule(ctx, state.prize, 301, 174, t, true);
      for (let i = 0; i < 12; i++) {
        const x = i % 2 ? 809 + 14 * i : 191 - 14 * i;
        const y = 102 + (i * 53) % 138 + Math.sin(t * 3 + i) * 9;
        star(ctx, x, y, 9 + Math.cos(t * 4 + i) * 4, 4, 0.4);
        paint(ctx, GOLD, PAPER, 2);
      }
    } else {
      star(ctx, 301, 174, 41, 5, 0.55);
      paint(ctx, GOLD, INK);
    }
    label(ctx, won ? "Prize delivered!" : "Out of tries", 547, 151, 34, INK);
    label(ctx, won ? reward : "Try again when the ring lights up.", 547, 199, 22, INK, 394);
    label(ctx, won ? (state.prize ? "Wear your new costume in the Friend book!" : "A wish star for your collection!")
      : "Wait until a capsule glows green before you grab.",
      500, 555, 25, PAPER);
    return;
  }

  const ready = state.phase === "ready";
  const holding = state.grab !== null;
  const lit = getClawTarget(state) !== null;
  const caught = state.caught !== null;
  const headline = ready ? "Catch a capsule to win its prize!"
    : holding ? (caught ? "Got it! Taking it to the basket…" : "So close! The claw is coming back…")
    : lit ? "Grab now!" : "Wait for the green glow…";
  const helper = ready ? "Tap or press Space to start. Grab when a capsule glows green."
    : holding ? (caught ? "Watch the claw lift your prize." : "Aim for the bright band under the claw.")
    : "Tap anywhere or press Space to drop the claw.";
  label(ctx, headline, 367, 540, 25, lit ? "#86ffdb" : PAPER, 690);
  label(ctx, helper, 367, 574, 18, "#f0dfff", 690);
  if (!holding) {
    box(ctx, 740, 528, 235, 56, 27, lit ? "#86ffdb" : "#ffdb72");
    label(ctx, ready ? "Tap to start" : "Grab!", 857, 556, 25, INK);
  }
}

export function drawClaw(ctx: Ctx, state: ClawState, time: number): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  meadow(ctx, time);
  conveyor(ctx, state, time);
  excavator(ctx, state, time);
  instructions(ctx, state, time);
  ctx.restore();
}
